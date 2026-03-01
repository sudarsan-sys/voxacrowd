from config import YOLO_CONFIG, VIDEO_CONFIG, SHOW_PROCESSING_OUTPUT, DATA_RECORD_RATE, FRAME_SIZE, TRACK_MAX_AGE

if FRAME_SIZE > 1920:
    print("Frame size is too large!")
    quit()
elif FRAME_SIZE < 480:
    print("Frame size is too small! You won't see anything")
    quit()

import datetime
import time
import numpy as np
import imutils
import cv2
import os
import csv
import json
from video_process import video_process
from deep_sort import nn_matching
from deep_sort.detection import Detection
from deep_sort.tracker import Tracker
from deep_sort import generate_detections as gdet

# Read from video
IS_CAM = VIDEO_CONFIG["IS_CAM"]
cap = cv2.VideoCapture(VIDEO_CONFIG["VIDEO_CAP"])

if not cap.isOpened():
    print(f"Error: Could not open video file {VIDEO_CONFIG['VIDEO_CAP']}.")
    print("Please check if the video file exists and the path is correct in config.py.")
    quit()

# Load YOLO weights and config
WEIGHTS_PATH = YOLO_CONFIG["WEIGHTS_PATH"]
CONFIG_PATH = YOLO_CONFIG["CONFIG_PATH"]

# Load the YOLOv3-tiny/YOLOv4-tiny pre-trained COCO dataset 
net = cv2.dnn.readNetFromDarknet(CONFIG_PATH, WEIGHTS_PATH)

# =====================================================================
# ⚡ SPEED UPGRADE: ATTEMPT TO USE NVIDIA GPU (CUDA) FOR OpenCV
# =====================================================================
# Set the preferable backend to CPU since standard OpenCV doesn't have CUDA built-in
net.setPreferableBackend(cv2.dnn.DNN_BACKEND_OPENCV)
net.setPreferableTarget(cv2.dnn.DNN_TARGET_CPU)

# Get the names of all the layers in the network
ln = net.getLayerNames()
# Filter out the layer names we dont need for YOLO
ln = [ln[i - 1] for i in net.getUnconnectedOutLayers()]

# Tracker parameters
max_cosine_distance = 0.7
nn_budget = None

# Initialize deep sort object
if IS_CAM: 
    max_age = VIDEO_CONFIG["CAM_APPROX_FPS"] * TRACK_MAX_AGE
else:
    max_age = DATA_RECORD_RATE * TRACK_MAX_AGE
    if max_age > 30:
        max_age = 30
        
model_filename = 'model_data/mars-small128.pb'
encoder = gdet.create_box_encoder(model_filename, batch_size=1)
metric = nn_matching.NearestNeighborDistanceMetric("cosine", max_cosine_distance, nn_budget)
tracker = Tracker(metric, max_age=max_age)

if not os.path.exists('processed_data'):
    os.makedirs('processed_data')

movement_data_file = open('processed_data/movement_data.csv', 'w', newline='') 
crowd_data_file = open('processed_data/crowd_data.csv', 'w', newline='')

movement_data_writer = csv.writer(movement_data_file)
crowd_data_writer = csv.writer(crowd_data_file)

if os.path.getsize('processed_data/movement_data.csv') == 0:
    movement_data_writer.writerow(['Track ID', 'Entry time', 'Exit Time', 'Movement Tracks'])
if os.path.getsize('processed_data/crowd_data.csv') == 0:
    crowd_data_writer.writerow(['Time', 'Human Count', 'Social Distance violate', 'Restricted Entry', 'Abnormal Activity'])

print("\n[INFO] Starting Crowd Analysis... Press 'q' on the video window to stop and save.")
START_TIME = time.time()

processing_FPS = video_process(cap, FRAME_SIZE, net, ln, encoder, tracker, movement_data_writer, crowd_data_writer)

cv2.destroyAllWindows()
movement_data_file.close()
crowd_data_file.close()

END_TIME = time.time()
PROCESS_TIME = END_TIME - START_TIME
print("\n[INFO] Video Processing Complete!")
print(f"Time elapsed: {round(PROCESS_TIME, 2)} seconds")

# Bug Fix for Time formats
if IS_CAM:
    print("Processed FPS: ", processing_FPS)
    VID_FPS = processing_FPS if processing_FPS is not None else 30 
    DATA_RECORD_FRAME = 1
    START_TIME = datetime.datetime.fromtimestamp(START_TIME)
    END_TIME = datetime.datetime.fromtimestamp(END_TIME)
else:
    calculated_fps = round(cap.get(cv2.CAP_PROP_FRAME_COUNT) / PROCESS_TIME, 2)
    print("Processed FPS: ", calculated_fps)
    VID_FPS = cap.get(cv2.CAP_PROP_FPS)
    DATA_RECORD_FRAME = int(VID_FPS / DATA_RECORD_RATE) if DATA_RECORD_RATE > 0 else 1
    START_TIME = VIDEO_CONFIG["START_TIME"]
    time_elapsed = round(cap.get(cv2.CAP_PROP_FRAME_COUNT) / VID_FPS) if VID_FPS > 0 else 0
    END_TIME = START_TIME + datetime.timedelta(seconds=time_elapsed)

cap.release()

video_data = {
    "IS_CAM": IS_CAM,
    "DATA_RECORD_FRAME" : DATA_RECORD_FRAME,
    "VID_FPS" : VID_FPS,
    "PROCESSED_FRAME_SIZE": FRAME_SIZE,
    "TRACK_MAX_AGE": TRACK_MAX_AGE,
    "START_TIME": START_TIME.strftime("%d/%m/%Y, %H:%M:%S"),
    "END_TIME": END_TIME.strftime("%d/%m/%Y, %H:%M:%S")
}

with open('processed_data/video_data.json', 'w') as video_data_file:
    json.dump(video_data, video_data_file)
    print("[INFO] Data successfully saved to 'processed_data' folder.")