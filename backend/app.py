"""
Flask backend API + Socket.IO for AI Crowd Analysis Dashboard.
Bridges React frontend with the existing Python CV engine.
"""
import sys
import os
import threading
import time
import json
import csv
from datetime import datetime

from flask import Flask, Response, jsonify, request, send_file
from flask_cors import CORS
from flask_socketio import SocketIO

# Add parent dir to path so we can import the existing CV engine
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from mock_generator import (
    get_live_stats,
    get_all_zone_stats,
    get_heatmap_data,
    get_predictions,
    get_alerts,
    get_vulnerability_detections,
    get_evacuation_routes,
    get_report_data,
    get_settings,
)

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})
socketio = SocketIO(app, cors_allowed_origins="*", async_mode="threading")

# ---------------------------------------------------------------------------
# Shared Frame Path — main.py writes processed frames here
# ---------------------------------------------------------------------------
SHARED_DIR = os.path.join(os.path.dirname(__file__), "shared")
SHARED_FRAME = os.path.join(SHARED_DIR, "latest_frame.jpg")
SHARED_STATS = os.path.join(SHARED_DIR, "stats.json")
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
CROWD_CSV = os.path.join(PROJECT_ROOT, "processed_data", "crowd_data.csv")
VIDEO_JSON = os.path.join(PROJECT_ROOT, "processed_data", "video_data.json")


def _read_shared_stats():
    """Read live stats from the shared JSON file."""
    try:
        if os.path.exists(SHARED_STATS) and (time.time() - os.path.getmtime(SHARED_STATS) < 10):
            with open(SHARED_STATS, "r") as f:
                return json.load(f)
    except (json.JSONDecodeError, IOError):
        pass
    return None


# ---------------------------------------------------------------------------
# REST API Endpoints
# ---------------------------------------------------------------------------
@app.route("/api/health", methods=["GET"])
def health():
    cv_running = os.path.exists(SHARED_FRAME) and (time.time() - os.path.getmtime(SHARED_FRAME) < 5)
    return jsonify({"status": "ok", "cv_engine": cv_running, "time": datetime.now().isoformat()})


@app.route("/api/feed/<camera_id>")
def video_feed(camera_id):
    """MJPEG video stream — reads processed frames saved by main.py."""
    def gen_shared_frames():
        while True:
            try:
                if os.path.exists(SHARED_FRAME):
                    with open(SHARED_FRAME, "rb") as f:
                        frame_bytes = f.read()
                    if frame_bytes:
                        yield (b"--frame\r\nContent-Type: image/jpeg\r\n\r\n"
                               + frame_bytes + b"\r\n")
            except (IOError, OSError):
                pass  # File might be mid-write, skip this frame
            time.sleep(0.03)  # ~30 FPS

    return Response(gen_shared_frames(),
                    mimetype="multipart/x-mixed-replace; boundary=frame")


@app.route("/api/cv/stats")
def cv_stats():
    """Live stats from main.py's shared stats file."""
    stats = _read_shared_stats()
    if stats:
        stats["source"] = "cv_engine"
        return jsonify(stats)
    return jsonify({"source": "mock", "message": "CV engine not running"})


@app.route("/api/cv/history")
def cv_history():
    """Historical crowd data from processed CSV."""
    try:
        if os.path.exists(CROWD_CSV):
            rows = []
            with open(CROWD_CSV, "r") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    rows.append({
                        "time": row.get("Time", ""),
                        "crowd_count": int(row.get("Human Count", 0)),
                        "sd_violations": int(row.get("Social Distance violate", 0)),
                        "restricted_entry": int(row.get("Restricted Entry", 0)),
                        "abnormal": int(row.get("Abnormal Activity", 0)),
                    })
            # Also read video metadata
            video_meta = {}
            if os.path.exists(VIDEO_JSON):
                with open(VIDEO_JSON, "r") as f:
                    video_meta = json.load(f)
            return jsonify({
                "history": rows,
                "total_frames": len(rows),
                "video_meta": video_meta,
                "source": "cv_engine",
            })
    except Exception as e:
        print(f"[ERROR] Reading CSV: {e}")
    return jsonify({"history": [], "source": "none"})


@app.route("/api/stats/live")
def live_stats():
    zone = request.args.get("zone", "zone_b")
    return jsonify(get_live_stats(zone))


@app.route("/api/stats/all_zones")
def all_zones_stats():
    return jsonify(get_all_zone_stats())


@app.route("/api/heatmap/current")
def heatmap_current():
    return jsonify(get_heatmap_data())


@app.route("/api/alerts/live")
def alerts_live():
    limit = int(request.args.get("limit", 50))
    return jsonify(get_alerts(limit))


@app.route("/api/predictions/stampede")
def predictions_stampede():
    return jsonify(get_predictions())


@app.route("/api/vulnerability/detections")
def vulnerability_detections():
    return jsonify(get_vulnerability_detections())


@app.route("/api/evacuation/routes")
def evacuation_routes():
    return jsonify(get_evacuation_routes())


@app.route("/api/alerts/notify", methods=["POST"])
def alerts_notify():
    data = request.json or {}
    zone = data.get("zone", "zone_b")
    message = data.get("message", "Emergency alert triggered")
    return jsonify({
        "status": "sent",
        "notified": [
            {"name": "Marshal Team Lead", "channel": "whatsapp", "time": datetime.now().isoformat()},
            {"name": "Control Room", "channel": "sms", "time": datetime.now().isoformat()},
        ],
        "message": message,
    })


@app.route("/api/reports/generate")
def generate_report():
    """Generate JSON report from real CV data if available, else mock."""
    try:
        if os.path.exists(CROWD_CSV):
            rows = []
            with open(CROWD_CSV, "r") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    rows.append(row)
            if rows:
                counts = [int(r.get("Human Count", 0)) for r in rows]
                violations = [int(r.get("Social Distance violate", 0)) for r in rows]
                abnormals = [int(r.get("Abnormal Activity", 0)) for r in rows]
                peak_count = max(counts) if counts else 0
                peak_frame = counts.index(peak_count) if counts else 0
                total_violations = sum(violations)
                total_abnormal = sum(abnormals)
                avg_count = round(sum(counts) / len(counts), 1) if counts else 0
                video_meta = {}
                if os.path.exists(VIDEO_JSON):
                    with open(VIDEO_JSON, "r") as f:
                        video_meta = json.load(f)
                # Peak timestamps
                sorted_peaks = sorted(enumerate(counts), key=lambda x: -x[1])[:5]
                peaks = [{"frame": i, "count": c, "violations": violations[i] if i < len(violations) else 0} for i, c in sorted_peaks]
                return jsonify({
                    "source": "cv_engine",
                    "event_summary": {
                        "total_frames": len(rows),
                        "peak_count": peak_count,
                        "peak_frame": peak_frame,
                        "avg_count": avg_count,
                        "total_violations": total_violations,
                        "total_abnormal": total_abnormal,
                        "fps": video_meta.get("Approx FPS", 0),
                        "start_time": video_meta.get("Start Time", ""),
                        "end_time": video_meta.get("End Time", ""),
                        "video_source": "Webcam" if video_meta.get("Is Camera") else "Video File",
                    },
                    "peaks": peaks,
                    "frame_data": [{"frame": int(r.get("Time", i)), "crowd_count": int(r.get("Human Count", 0)), "violations": int(r.get("Social Distance violate", 0)), "abnormal": int(r.get("Abnormal Activity", 0))} for i, r in enumerate(rows)],
                    "recommendations": _generate_recommendations(peak_count, total_violations, total_abnormal, avg_count),
                })
    except Exception as e:
        print(f"[ERROR] Report generation: {e}")
    return jsonify(get_report_data())


def _generate_recommendations(peak, violations, abnormal, avg):
    recs = []
    if peak > 8:
        recs.append(f"Peak crowd of {peak} detected - consider limiting entry when count exceeds 7")
    if violations > 10:
        recs.append(f"{violations} total social distance violations - enforce stricter spacing in dense zones")
    if abnormal > 0:
        recs.append(f"{abnormal} abnormal activity frames - investigate crowd energy patterns")
    if avg > 5:
        recs.append(f"Average crowd density of {avg} - deploy additional monitoring in high-density periods")
    recs.append("Install real-time PA announcements linked to crowd threshold alerts")
    recs.append("Add secondary exit routes to reduce bottleneck during peak periods")
    if not recs:
        recs = ["Normal crowd behavior observed - no critical action required"]
    return recs


@app.route("/api/reports/download")
def download_report_pdf():
    """Generate and download a PDF report from real CV data."""
    from fpdf import FPDF

    class CrowdPDF(FPDF):
        def header(self):
            self.set_font("Helvetica", "B", 18)
            self.cell(0, 10, "CROWDSHIELD AI - Crowd Analysis Report", align="C", new_x="LMARGIN", new_y="NEXT")
            self.set_font("Helvetica", "", 10)
            self.cell(0, 6, f"Generated: {datetime.now().strftime('%d %b %Y %H:%M:%S')}", align="C", new_x="LMARGIN", new_y="NEXT")
            self.ln(5)
            self.set_draw_color(59, 130, 246)
            self.line(10, self.get_y(), 200, self.get_y())
            self.ln(5)

        def footer(self):
            self.set_y(-15)
            self.set_font("Helvetica", "I", 8)
            self.cell(0, 10, f"Page {self.page_no()}/{{nb}} | CrowdShield AI Surveillance System", align="C")

    pdf = CrowdPDF()
    pdf.alias_nb_pages()
    pdf.add_page()

    try:
        rows = []
        if os.path.exists(CROWD_CSV):
            with open(CROWD_CSV, "r") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    rows.append(row)

        video_meta = {}
        if os.path.exists(VIDEO_JSON):
            with open(VIDEO_JSON, "r") as f:
                video_meta = json.load(f)

        if rows:
            counts = [int(r.get("Human Count", 0)) for r in rows]
            violations = [int(r.get("Social Distance violate", 0)) for r in rows]
            abnormals = [int(r.get("Abnormal Activity", 0)) for r in rows]

            peak = max(counts)
            total_viol = sum(violations)
            total_abn = sum(abnormals)
            avg_count = round(sum(counts) / len(counts), 1)

            # Section 1: Event Summary
            pdf.set_font("Helvetica", "B", 14)
            pdf.cell(0, 8, "1. Event Summary", new_x="LMARGIN", new_y="NEXT")
            pdf.ln(3)
            pdf.set_font("Helvetica", "", 11)

            summary_items = [
                ("Video Source", "Webcam" if video_meta.get("Is Camera") else "Video File"),
                ("Total Frames Analyzed", str(len(rows))),
                ("Processing FPS", str(video_meta.get("Approx FPS", "N/A"))),
                ("Start Time", str(video_meta.get("Start Time", "N/A"))),
                ("End Time", str(video_meta.get("End Time", "N/A"))),
                ("Peak Crowd Count", str(peak)),
                ("Average Crowd Count", str(avg_count)),
                ("Total SD Violations", str(total_viol)),
                ("Abnormal Activity Frames", str(total_abn)),
            ]
            for label, val in summary_items:
                pdf.set_font("Helvetica", "B", 10)
                pdf.cell(70, 7, f"  {label}:", new_x="END")
                pdf.set_font("Helvetica", "", 10)
                pdf.cell(0, 7, val, new_x="LMARGIN", new_y="NEXT")

            # Section 2: Peak Density Table
            pdf.ln(5)
            pdf.set_font("Helvetica", "B", 14)
            pdf.cell(0, 8, "2. Peak Density Timestamps", new_x="LMARGIN", new_y="NEXT")
            pdf.ln(3)

            sorted_peaks = sorted(enumerate(counts), key=lambda x: -x[1])[:10]
            pdf.set_font("Helvetica", "B", 10)
            pdf.set_fill_color(30, 41, 59)
            pdf.set_text_color(255, 255, 255)
            pdf.cell(30, 7, "Frame", border=1, fill=True, align="C", new_x="END")
            pdf.cell(40, 7, "Crowd Count", border=1, fill=True, align="C", new_x="END")
            pdf.cell(50, 7, "SD Violations", border=1, fill=True, align="C", new_x="END")
            pdf.cell(40, 7, "Abnormal", border=1, fill=True, align="C", new_x="LMARGIN", new_y="NEXT")
            pdf.set_text_color(0, 0, 0)
            pdf.set_font("Helvetica", "", 10)
            for idx, cnt in sorted_peaks:
                v = violations[idx] if idx < len(violations) else 0
                a = abnormals[idx] if idx < len(abnormals) else 0
                pdf.cell(30, 6, str(idx), border=1, align="C", new_x="END")
                pdf.cell(40, 6, str(cnt), border=1, align="C", new_x="END")
                pdf.cell(50, 6, str(v), border=1, align="C", new_x="END")
                pdf.cell(40, 6, "YES" if a else "No", border=1, align="C", new_x="LMARGIN", new_y="NEXT")

            # Section 3: Frame-by-frame data (summary)
            pdf.ln(5)
            pdf.set_font("Helvetica", "B", 14)
            pdf.cell(0, 8, "3. Frame-by-Frame Analysis (Summary)", new_x="LMARGIN", new_y="NEXT")
            pdf.ln(3)
            pdf.set_font("Helvetica", "", 10)

            # Show every 10th frame
            pdf.set_font("Helvetica", "B", 9)
            pdf.set_fill_color(30, 41, 59)
            pdf.set_text_color(255, 255, 255)
            pdf.cell(25, 6, "Frame", border=1, fill=True, align="C", new_x="END")
            pdf.cell(30, 6, "Count", border=1, fill=True, align="C", new_x="END")
            pdf.cell(35, 6, "Violations", border=1, fill=True, align="C", new_x="END")
            pdf.cell(35, 6, "Restricted", border=1, fill=True, align="C", new_x="END")
            pdf.cell(30, 6, "Abnormal", border=1, fill=True, align="C", new_x="LMARGIN", new_y="NEXT")
            pdf.set_text_color(0, 0, 0)
            pdf.set_font("Helvetica", "", 9)
            step = max(1, len(rows) // 30)
            for i in range(0, len(rows), step):
                r = rows[i]
                pdf.cell(25, 5, str(r.get("Time", i)), border=1, align="C", new_x="END")
                pdf.cell(30, 5, str(r.get("Human Count", 0)), border=1, align="C", new_x="END")
                pdf.cell(35, 5, str(r.get("Social Distance violate", 0)), border=1, align="C", new_x="END")
                pdf.cell(35, 5, str(r.get("Restricted Entry", 0)), border=1, align="C", new_x="END")
                pdf.cell(30, 5, "YES" if int(r.get("Abnormal Activity", 0)) else "No", border=1, align="C", new_x="LMARGIN", new_y="NEXT")

            # Section 4: Recommendations
            pdf.ln(5)
            pdf.set_font("Helvetica", "B", 14)
            pdf.cell(0, 8, "4. Recommendations", new_x="LMARGIN", new_y="NEXT")
            pdf.ln(3)
            pdf.set_font("Helvetica", "", 10)
            recs = _generate_recommendations(peak, total_viol, total_abn, avg_count)
            for i, rec in enumerate(recs):
                pdf.cell(0, 7, f"  {i + 1}. {rec}", new_x="LMARGIN", new_y="NEXT")

        else:
            pdf.set_font("Helvetica", "", 12)
            pdf.cell(0, 10, "No CV analysis data available. Run main.py first.", new_x="LMARGIN", new_y="NEXT")

    except Exception as e:
        pdf.set_font("Helvetica", "", 12)
        pdf.cell(0, 10, f"Error generating report: {str(e)}", new_x="LMARGIN", new_y="NEXT")

    # Save to temp file and serve
    pdf_path = os.path.join(SHARED_DIR, "report.pdf")
    os.makedirs(SHARED_DIR, exist_ok=True)
    pdf.output(pdf_path)
    return send_file(pdf_path, mimetype="application/pdf", as_attachment=True,
                     download_name=f"CrowdShield_Report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf")


@app.route("/api/settings", methods=["GET"])
def settings_get():
    return jsonify(get_settings())


@app.route("/api/settings", methods=["POST"])
def settings_update():
    data = request.json or {}
    return jsonify({"status": "updated", "received": data})


# ---------------------------------------------------------------------------
# Socket.IO — push live stats every 500ms
# ---------------------------------------------------------------------------
def background_stats_emitter():
    """Continuously emit live stats over WebSocket — uses real CV data if available."""
    while True:
        time.sleep(0.5)
        # Try real data from main.py first
        cv_data = _read_shared_stats()
        if cv_data:
            socketio.emit("live_stats", {
                "current": cv_data,
                "source": "cv_engine",
            })
        else:
            stats = get_live_stats("zone_b")
            all_stats = get_all_zone_stats()
            socketio.emit("live_stats", {
                "current": stats,
                "all_zones": all_stats,
                "source": "mock",
            })


@socketio.on("connect")
def on_connect():
    print("[Socket.IO] Client connected")


@socketio.on("disconnect")
def on_disconnect():
    print("[Socket.IO] Client disconnected")


@socketio.on("request_zone_stats")
def on_request_zone(data):
    zone = data.get("zone", "zone_b")
    socketio.emit("zone_stats", get_live_stats(zone))


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    print("=" * 60)
    print("  AI Crowd Analysis — Backend API Server")
    print(f"  CV Feed: Reads from {SHARED_FRAME}")
    print("  Starting on http://localhost:5000")
    print("=" * 60)
    socketio.start_background_task(background_stats_emitter)
    socketio.run(app, host="0.0.0.0", port=5000, debug=False)
