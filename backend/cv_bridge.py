"""
CV Bridge — wraps the existing YOLO + DeepSORT pipeline
to stream processed frames via MJPEG to the React dashboard.
Runs the detection/tracking pipeline in a background thread and
stores the latest processed frame in a thread-safe buffer.
"""
import sys
import os
import threading
import time
import datetime
import csv

import numpy as np
import cv2
import imutils
from math import ceil
from scipy.spatial.distance import euclidean

# Add parent dir to import the existing CV code
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from config import (
    YOLO_CONFIG, VIDEO_CONFIG, SHOW_PROCESSING_OUTPUT, DATA_RECORD_RATE,
    FRAME_SIZE, TRACK_MAX_AGE, SHOW_DETECT, DATA_RECORD, RE_CHECK,
    RE_START_TIME, RE_END_TIME, SD_CHECK, SHOW_VIOLATION_COUNT,
    SHOW_TRACKING_ID, SOCIAL_DISTANCE, ABNORMAL_CHECK, ABNORMAL_ENERGY,
    ABNORMAL_THRESH, ABNORMAL_MIN_PEOPLE, MIN_CONF, NMS_THRESH
)
from tracking import detect_human
from util import rect_distance, kinetic_energy
from colors import RGB_COLORS
from deep_sort import nn_matching
from deep_sort.detection import Detection
from deep_sort.tracker import Tracker
from deep_sort import generate_detections as gdet


class CVProcessor:
    """
    Runs the YOLO + DeepSORT pipeline in a background thread.
    Provides the latest processed frame for MJPEG streaming
    and live stats for the dashboard.
    """

    def __init__(self):
        self.frame_lock = threading.Lock()
        self.stats_lock = threading.Lock()
        self.latest_frame = None
        self.running = False
        self.thread = None

        # Live stats
        self._stats = {
            "crowd_count": 0,
            "energy_level": 0.0,
            "sd_violations": 0,
            "threat_level": "SAFE",
            "abnormal": False,
            "restricted_entry": False,
            "fps": 0.0,
            "inference_ms": 0.0,
        }

    def get_frame(self):
        """Get the latest processed frame as JPEG bytes."""
        with self.frame_lock:
            if self.latest_frame is None:
                return None
            _, buf = cv2.imencode(".jpg", self.latest_frame,
                                  [cv2.IMWRITE_JPEG_QUALITY, 80])
            return buf.tobytes()

    def get_stats(self):
        """Get the latest live stats dict."""
        with self.stats_lock:
            return dict(self._stats)

    def start(self):
        """Start the CV processing thread."""
        if self.running:
            return
        self.running = True
        self.thread = threading.Thread(target=self._run, daemon=True)
        self.thread.start()

    def stop(self):
        """Stop the CV processing thread."""
        self.running = False
        if self.thread:
            self.thread.join(timeout=5)

    def _run(self):
        """Main processing loop — mirrors video_process.py logic."""
        # Change working directory to project root so relative paths in config work
        PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
        os.chdir(PROJECT_ROOT)
        print(f"[CV Bridge] Working directory: {PROJECT_ROOT}")

        # ---- Load YOLO model ----
        weights_path = os.path.join(PROJECT_ROOT, YOLO_CONFIG["WEIGHTS_PATH"])
        config_path = os.path.join(PROJECT_ROOT, YOLO_CONFIG["CONFIG_PATH"])
        print(f"[CV Bridge] Loading YOLO from: {config_path}")

        net = cv2.dnn.readNetFromDarknet(config_path, weights_path)
        net.setPreferableBackend(cv2.dnn.DNN_BACKEND_OPENCV)
        net.setPreferableTarget(cv2.dnn.DNN_TARGET_CPU)

        ln = net.getLayerNames()
        ln = [ln[i - 1] for i in net.getUnconnectedOutLayers()]

        # ---- Open video capture ----
        video_src = VIDEO_CONFIG["VIDEO_CAP"]
        IS_CAM = VIDEO_CONFIG["IS_CAM"]
        HIGH_CAM = VIDEO_CONFIG.get("HIGH_CAM", False)

        # Support webcam index or file path
        try:
            video_src = int(video_src)
        except (ValueError, TypeError):
            pass

        cap = cv2.VideoCapture(video_src)
        if not cap.isOpened():
            print(f"[CV Bridge] ERROR: Could not open video source: {video_src}")
            self.running = False
            return

        # ---- Initialize DeepSORT ----
        max_cosine_distance = 0.7
        nn_budget = None

        if IS_CAM:
            max_age = VIDEO_CONFIG.get("CAM_APPROX_FPS", 30) * TRACK_MAX_AGE
        else:
            max_age = DATA_RECORD_RATE * TRACK_MAX_AGE
            if max_age > 30:
                max_age = 30

        model_filename = os.path.join(
            os.path.dirname(__file__), "..", "model_data", "mars-small128.pb"
        )
        encoder = gdet.create_box_encoder(model_filename, batch_size=1)
        metric = nn_matching.NearestNeighborDistanceMetric(
            "cosine", max_cosine_distance, nn_budget
        )
        tracker = Tracker(metric, max_age=max_age)

        # ---- FPS / timing ----
        if IS_CAM:
            VID_FPS = None
            DATA_RECORD_FRAME = 1
            TIME_STEP = 1
        else:
            VID_FPS = cap.get(cv2.CAP_PROP_FPS)
            DATA_RECORD_FRAME = max(1, int(VID_FPS / DATA_RECORD_RATE))
            TIME_STEP = DATA_RECORD_FRAME / VID_FPS if VID_FPS > 0 else 1

        frame_count = 0
        display_frame_count = 0
        re_warning_timeout = 0
        sd_warning_timeout = 0
        ab_warning_timeout = 0
        RE = False
        ABNORMAL = False
        t0 = time.time()

        print("[CV Bridge] Processing started...")

        while self.running:
            ret, frame = cap.read()
            if not ret:
                # Loop video if not webcam
                if not IS_CAM:
                    cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                    continue
                else:
                    time.sleep(0.01)
                    continue

            frame_count += 1
            if frame_count % DATA_RECORD_FRAME != 0:
                continue

            display_frame_count += 1
            t_start = time.time()

            # Resize
            frame = imutils.resize(frame, width=FRAME_SIZE)

            # Detect and track
            current_datetime = datetime.datetime.now()
            record_time = current_datetime if IS_CAM else frame_count

            humans_detected, expired = detect_human(
                net, ln, frame, encoder, tracker, record_time
            )

            inference_time = (time.time() - t_start) * 1000  # ms

            # ---- Process detections (same logic as video_process.py) ----
            violate_set = set()
            violate_count = np.zeros(len(humans_detected))
            abnormal_individual = []
            ABNORMAL = False

            for i, track in enumerate(humans_detected):
                [x, y, w, h] = list(map(int, track.to_tlbr().tolist()))
                [cx, cy] = list(map(int, track.positions[-1]))
                idx = track.track_id

                # Social distance check
                if SD_CHECK and len(humans_detected) >= 2:
                    for j, track_2 in enumerate(humans_detected[i+1:], start=i+1):
                        if HIGH_CAM:
                            [cx_2, cy_2] = list(map(int, track_2.positions[-1]))
                            distance = euclidean((cx, cy), (cx_2, cy_2))
                        else:
                            [x_2, y_2, w_2, h_2] = list(map(int, track_2.to_tlbr().tolist()))
                            distance = rect_distance((x, y, w, h), (x_2, y_2, w_2, h_2))
                        if distance < SOCIAL_DISTANCE:
                            violate_set.add(i)
                            violate_count[i] += 1
                            violate_set.add(j)
                            violate_count[j] += 1

                # Abnormal energy check
                if ABNORMAL_CHECK and len(track.positions) >= 2:
                    ke = kinetic_energy(track.positions[-1], track.positions[-2], TIME_STEP)
                    if ke > ABNORMAL_ENERGY:
                        abnormal_individual.append(track.track_id)

                # Draw bounding boxes
                if RE:
                    cv2.rectangle(frame, (x + 5, y + 5), (w - 5, h - 5), RGB_COLORS["red"], 5)

                if i in violate_set:
                    cv2.rectangle(frame, (x, y), (w, h), RGB_COLORS["yellow"], 2)
                    if SHOW_VIOLATION_COUNT:
                        cv2.putText(frame, str(int(violate_count[i])),
                                    (x, y - 10), cv2.FONT_HERSHEY_SIMPLEX,
                                    0.8, RGB_COLORS["yellow"], 2)
                elif SHOW_DETECT and not RE:
                    cv2.rectangle(frame, (x, y), (w, h), RGB_COLORS["green"], 2)

                if SHOW_TRACKING_ID:
                    cv2.putText(frame, str(int(idx)), (x, y - 10),
                                cv2.FONT_HERSHEY_SIMPLEX, 0.8, RGB_COLORS["green"], 2)

            # Check overall abnormal level
            if len(humans_detected) > ABNORMAL_MIN_PEOPLE:
                if len(abnormal_individual) / len(humans_detected) > ABNORMAL_THRESH:
                    ABNORMAL = True

            # Draw warnings on frame
            if SD_CHECK:
                if len(violate_set) > 0:
                    sd_warning_timeout = 10
                else:
                    sd_warning_timeout -= 1
                if sd_warning_timeout > 0:
                    text = "Violation count: {}".format(len(violate_set))
                    cv2.putText(frame, text, (200, frame.shape[0] - 30),
                                cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 0, 255), 3)

            if ABNORMAL_CHECK:
                if ABNORMAL:
                    ab_warning_timeout = 10
                    for track in humans_detected:
                        if track.track_id in abnormal_individual:
                            [x, y, w, h] = list(map(int, track.to_tlbr().tolist()))
                            cv2.rectangle(frame, (x, y), (w, h), RGB_COLORS["blue"], 5)
                else:
                    ab_warning_timeout -= 1
                if ab_warning_timeout > 0:
                    if display_frame_count % 3 != 0:
                        cv2.putText(frame, "ABNORMAL ACTIVITY", (130, 250),
                                    cv2.FONT_HERSHEY_SIMPLEX, 1.5, RGB_COLORS["blue"], 5)

            # Crowd count overlay
            if SHOW_DETECT:
                text = "Crowd count: {}".format(len(humans_detected))
                cv2.putText(frame, text, (10, 30),
                            cv2.FONT_HERSHEY_SIMPLEX, 1, (255, 255, 255), 3)

            # FPS overlay
            elapsed = time.time() - t0
            current_fps = display_frame_count / elapsed if elapsed > 0 else 0
            cv2.putText(frame, f"FPS: {current_fps:.1f}", (10, 60),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 255), 2)

            # Timestamp overlay
            cv2.putText(frame, current_datetime.strftime("%H:%M:%S"),
                        (frame.shape[1] - 150, 30),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.8, (200, 200, 200), 2)

            # ---- Compute energy level for stats ----
            avg_energy = 0
            if len(humans_detected) > 0 and len(abnormal_individual) > 0:
                avg_energy = len(abnormal_individual) / len(humans_detected) * 100

            # Determine threat level
            threat = "SAFE"
            if ABNORMAL:
                threat = "EMERGENCY"
            elif avg_energy > 50:
                threat = "CRITICAL"
            elif len(humans_detected) > 300:
                threat = "WARNING"

            # ---- Update shared state ----
            with self.frame_lock:
                self.latest_frame = frame.copy()

            with self.stats_lock:
                self._stats = {
                    "crowd_count": len(humans_detected),
                    "energy_level": round(avg_energy, 1),
                    "sd_violations": len(violate_set),
                    "threat_level": threat,
                    "abnormal": ABNORMAL,
                    "restricted_entry": RE,
                    "fps": round(current_fps, 1),
                    "inference_ms": round(inference_time, 1),
                }

            # Small sleep to not hog CPU
            time.sleep(0.001)

        cap.release()
        print("[CV Bridge] Processing stopped.")


# Global singleton instance
_processor = None


def get_processor():
    """Get or create the global CVProcessor instance."""
    global _processor
    if _processor is None:
        _processor = CVProcessor()
    return _processor
