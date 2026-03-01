# AI Crowd Analysis & Stampede Prevention System

## 🏗 Architecture

```
┌─────────────┐     ┌──────────────┐     ┌───────────────────┐
│  React UI   │◄───►│  Flask API   │◄───►│  Python CV Engine  │
│  (Vite)     │     │  + Socket.IO │     │  YOLO + DeepSORT   │
│  Port 5173  │     │  Port 5000   │     │  (existing code)   │
└─────────────┘     └──────────────┘     └───────────────────┘
```

## 🚀 Quick Start

### Frontend (React Dashboard)
```bash
cd frontend
npm install
npm run dev
# Opens at http://localhost:5173
```

### Backend (Flask API)
```bash
cd backend
pip install -r requirements.txt
python app.py
# Runs at http://localhost:5000
```

## 📂 Project Structure

```
Crowd-Analysis/
├── frontend/                # React + Vite dashboard
│   └── src/
│       ├── components/      # Navbar, Sidebar
│       ├── pages/           # 8 pages (Dashboard, Heatmap, etc.)
│       ├── data/            # Mock data simulation
│       └── index.css        # Dark surveillance theme
├── backend/                 # Flask API bridge
│   ├── app.py              # Flask + Socket.IO server
│   ├── mock_generator.py   # Realistic data simulation
│   └── requirements.txt    # Python dependencies
├── deep_sort/              # DeepSORT tracking (existing)
├── YOLOv4-tiny/            # YOLO detection model (existing)
├── main.py                 # Original CV processing (existing)
└── video_process.py        # Frame processing (existing)
```

## 📊 Dashboard Pages

| Page | Route | Description |
|------|-------|-------------|
| Dashboard | `/` | Live feed, stats cards, real-time charts |
| Heatmap | `/heatmap` | SVG venue map with density overlays |
| Predictions | `/predictions` | LSTM risk gauge, prediction timeline |
| Alerts | `/alerts` | Auto-scrolling alert feed with filters |
| Vulnerability | `/vulnerability` | Elderly/child/fallen detection |
| Evacuation | `/evacuation` | Route optimization with venue graph |
| Reports | `/reports` | Auto-generated event analysis |
| Settings | `/settings` | Thresholds, cameras, contacts |

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/feed/<camera_id>` | MJPEG video stream |
| GET | `/api/stats/live` | Live crowd stats |
| GET | `/api/heatmap/current` | Zone density data |
| GET | `/api/alerts/live` | Recent alerts |
| GET | `/api/predictions/stampede` | Risk predictions |
| GET | `/api/vulnerability/detections` | Vulnerable person detections |
| GET | `/api/evacuation/routes` | Evacuation routes |
| POST | `/api/alerts/notify` | Trigger alert notification |
| GET | `/api/reports/generate` | Generate report data |
| WS | `/socket/live_stats` | Real-time stats (500ms) |

## 🎯 Demo Mode

The dashboard runs standalone with realistic mock data. A **stampede scenario** auto-triggers at T+2 minutes in demo mode — watch the energy levels spike, alerts fire, and threat level escalate from SAFE → EMERGENCY.

Toggle between **Demo** and **Live** mode in the navbar.

## 🔧 Tech Stack

- **Frontend**: React 19 + Vite 8, Tailwind CSS v4, Recharts, SVG maps
- **Backend**: Flask + Flask-SocketIO + Flask-CORS
- **AI/CV**: YOLOv4-tiny, DeepSORT, OpenCV
- **Data**: NumPy, Pandas, SciPy
