"""
Mock data generator for crowd analysis dashboard.
Simulates realistic crowd behavior with a stampede scenario at T+2 minutes.
"""
import random
import time
import math
from datetime import datetime, timedelta

ZONES = {
    "zone_a": {"name": "Zone A - Main Gate", "capacity": 500, "base_count": 180},
    "zone_b": {"name": "Zone B - Central Arena", "capacity": 800, "base_count": 280},
    "zone_c": {"name": "Zone C - Exit North", "capacity": 300, "base_count": 120},
    "zone_d": {"name": "Zone D - Exit South", "capacity": 300, "base_count": 100},
}

CAMERAS = ["CAM-01", "CAM-02", "CAM-03", "CAM-04"]

ALERT_TYPES = ["overcrowding", "stampede_risk", "restricted_entry", "social_distance", "abnormal_energy"]
SEVERITIES = ["low", "medium", "high", "critical"]

_start_time = time.time()
_alerts_history = []
_alert_id_counter = 1000


def _elapsed_seconds():
    return time.time() - _start_time


def _stampede_factor():
    """Returns 0-1 factor. Spikes at T+120s (2 minutes) and decays."""
    t = _elapsed_seconds()
    if t < 100:
        return 0.0
    peak_time = 130
    sigma = 25
    factor = math.exp(-0.5 * ((t - peak_time) / sigma) ** 2)
    return min(factor, 1.0)


def get_live_stats(zone_id="zone_b"):
    """Generate live stats for a zone."""
    zone = ZONES.get(zone_id, ZONES["zone_b"])
    sf = _stampede_factor()

    base = zone["base_count"]
    noise = random.randint(-15, 15)
    stampede_surge = int(sf * 250)
    count = max(0, base + noise + stampede_surge)

    energy_base = random.uniform(20, 40)
    energy_stampede = sf * 80
    energy = round(energy_base + energy_stampede, 1)

    if energy > 75:
        threat = "EMERGENCY"
    elif energy > 55:
        threat = "CRITICAL"
    elif count > zone["capacity"] * 0.8:
        threat = "WARNING"
    else:
        threat = "SAFE"

    sd_violations = int(count * random.uniform(0.05, 0.15) * (1 + sf * 2))
    active_alerts = max(0, int(sf * 8) + random.randint(0, 2))

    return {
        "timestamp": datetime.now().isoformat(),
        "zone_id": zone_id,
        "zone_name": zone["name"],
        "crowd_count": count,
        "capacity": zone["capacity"],
        "occupancy_pct": round(count / zone["capacity"] * 100, 1),
        "energy_level": energy,
        "threat_level": threat,
        "sd_violations": sd_violations,
        "active_alerts": active_alerts,
        "fps": round(random.uniform(24, 30), 1),
        "inference_ms": round(random.uniform(18, 45), 1),
    }


def get_all_zone_stats():
    """Stats for every zone."""
    return {zid: get_live_stats(zid) for zid in ZONES}


def get_heatmap_data():
    """Zone density grid for heatmap visualization."""
    sf = _stampede_factor()
    zones = []
    for zid, z in ZONES.items():
        noise = random.randint(-10, 10)
        surge = int(sf * 200) if zid == "zone_b" else int(sf * 80)
        count = max(0, z["base_count"] + noise + surge)
        density = min(1.0, count / z["capacity"])
        choke = density > 0.8
        zones.append({
            "zone_id": zid,
            "zone_name": z["name"],
            "count": count,
            "capacity": z["capacity"],
            "density": round(density, 3),
            "is_choke_point": choke,
        })
    return {"timestamp": datetime.now().isoformat(), "zones": zones}


def get_predictions():
    """Stampede risk predictions."""
    sf = _stampede_factor()
    risk = min(99, int(sf * 95 + random.uniform(2, 8)))
    confidence = round(random.uniform(0.82, 0.96), 2)

    factors = []
    if sf > 0.3:
        factors.append({"factor": "High crowd energy detected", "weight": 0.35})
        factors.append({"factor": "Rising density in Zone B", "weight": 0.25})
    if sf > 0.6:
        factors.append({"factor": "Counter-flow movement detected", "weight": 0.20})
        factors.append({"factor": "Panic posture detected (3 persons)", "weight": 0.20})
    if not factors:
        factors.append({"factor": "Normal crowd behavior", "weight": 1.0})

    zone_predictions = []
    for zid, z in ZONES.items():
        curr = z["base_count"] + int(sf * (180 if zid == "zone_b" else 60))
        pred = curr + random.randint(-20, 40)
        r = "CRITICAL" if pred > z["capacity"] * 0.9 else ("WARNING" if pred > z["capacity"] * 0.7 else "SAFE")
        zone_predictions.append({
            "zone_id": zid,
            "zone_name": z["name"],
            "current_count": curr,
            "predicted_count_5min": pred,
            "capacity": z["capacity"],
            "risk_level": r,
        })

    mins_to_critical = max(1, int((1 - sf) * 15)) if sf > 0.1 else None

    return {
        "timestamp": datetime.now().isoformat(),
        "stampede_risk_pct": risk,
        "confidence": confidence,
        "contributing_factors": factors,
        "zone_predictions": zone_predictions,
        "minutes_to_critical": mins_to_critical,
    }


def _generate_alert():
    """Maybe generate a new alert."""
    global _alert_id_counter
    sf = _stampede_factor()
    if random.random() > 0.3 + sf * 0.5:
        return None
    _alert_id_counter += 1
    sev_weights = [0.4, 0.3, 0.2, 0.1] if sf < 0.3 else [0.05, 0.15, 0.35, 0.45]
    severity = random.choices(SEVERITIES, weights=sev_weights, k=1)[0]
    alert_type = random.choice(ALERT_TYPES)
    zone = random.choice(list(ZONES.keys()))
    alert = {
        "id": f"ALT-{_alert_id_counter}",
        "timestamp": datetime.now().isoformat(),
        "zone_id": zone,
        "zone_name": ZONES[zone]["name"],
        "type": alert_type,
        "severity": severity,
        "status": "active",
        "message": _alert_message(alert_type, ZONES[zone]["name"], severity),
    }
    _alerts_history.append(alert)
    if len(_alerts_history) > 200:
        _alerts_history.pop(0)
    return alert


def _alert_message(atype, zone_name, severity):
    msgs = {
        "overcrowding": f"Overcrowding detected in {zone_name} — density above safe threshold",
        "stampede_risk": f"STAMPEDE RISK in {zone_name} — abnormal crowd energy spike detected",
        "restricted_entry": f"Unauthorized entry detected in restricted area near {zone_name}",
        "social_distance": f"Social distancing violations in {zone_name} — {random.randint(5,20)} persons",
        "abnormal_energy": f"Abnormal kinetic energy spike in {zone_name} — possible panic",
    }
    return msgs.get(atype, f"Alert in {zone_name}")


def get_alerts(limit=50):
    _generate_alert()
    return {"alerts": _alerts_history[-limit:][::-1]}


def get_vulnerability_detections():
    sf = _stampede_factor()
    detections = []
    types = [
        ("elderly", "blue", random.randint(2, 6)),
        ("child", "yellow", random.randint(1, 4)),
        ("fallen", "red", max(0, int(sf * 4))),
    ]
    for vtype, color, count in types:
        for i in range(count):
            zone = random.choice(list(ZONES.keys()))
            detections.append({
                "id": f"{vtype}_{i}",
                "type": vtype,
                "color": color,
                "zone_id": zone,
                "zone_name": ZONES[zone]["name"],
                "confidence": round(random.uniform(0.7, 0.98), 2),
                "position": {"x": random.randint(50, 600), "y": random.randint(50, 400)},
                "needs_immediate_help": vtype == "fallen" or (vtype == "elderly" and sf > 0.5),
            })

    detections.sort(key=lambda d: (d["type"] == "fallen", d["needs_immediate_help"]), reverse=True)

    panic_postures = []
    if sf > 0.3:
        postures = ["arms_raised", "falling", "hunched_running", "pushing"]
        for p in random.sample(postures, min(len(postures), int(sf * 4) + 1)):
            panic_postures.append({
                "posture": p,
                "count": random.randint(1, 5),
                "confidence": round(random.uniform(0.65, 0.92), 2),
            })

    return {
        "timestamp": datetime.now().isoformat(),
        "detections": detections,
        "panic_postures": panic_postures,
        "high_risk_zones": [
            {
                "zone_id": z,
                "zone_name": ZONES[z]["name"],
                "vulnerable_count": sum(1 for d in detections if d["zone_id"] == z),
                "density_level": "CRITICAL" if sf > 0.5 else "WARNING",
            }
            for z in ZONES
            if any(d["zone_id"] == z and d["needs_immediate_help"] for d in detections)
        ],
    }


def get_evacuation_routes():
    sf = _stampede_factor()
    gates = [
        {"id": "gate_1", "name": "Main Gate (South)", "capacity": 200, "current_flow": int(80 + sf * 100), "status": "open"},
        {"id": "gate_2", "name": "Gate 2 (East)", "capacity": 150, "current_flow": int(60 + sf * 50), "status": "open"},
        {"id": "gate_3", "name": "Gate 3 (North)", "capacity": 150, "current_flow": int(40 + sf * 30), "status": "blocked" if sf > 0.6 else "open"},
        {"id": "gate_4", "name": "Gate 4 (West)", "capacity": 100, "current_flow": int(30 + sf * 20), "status": "open"},
    ]
    routes = [
        {"from": "zone_b", "to": "gate_1", "path": ["zone_b", "zone_a", "gate_1"], "status": "recommended", "load_pct": 65 + int(sf * 25)},
        {"from": "zone_b", "to": "gate_2", "path": ["zone_b", "gate_2"], "status": "recommended", "load_pct": 45 + int(sf * 20)},
        {"from": "zone_b", "to": "gate_3", "path": ["zone_b", "zone_c", "gate_3"], "status": "blocked" if sf > 0.6 else "clear", "load_pct": 80 + int(sf * 15)},
        {"from": "zone_b", "to": "gate_4", "path": ["zone_b", "zone_d", "gate_4"], "status": "clear", "load_pct": 30 + int(sf * 10)},
    ]
    actions = []
    if sf > 0.3:
        actions.append({"priority": "high", "action": "Open Gate 3 — will reduce Zone B load by 40%"})
        actions.append({"priority": "high", "action": "Deploy marshals to Zone C immediately"})
    if sf > 0.6:
        actions.append({"priority": "critical", "action": "Redirect crowd from Pathway 2 to Pathway 5"})
        actions.append({"priority": "critical", "action": "Activate emergency PA system — announce alternate exits"})
    if not actions:
        actions.append({"priority": "low", "action": "All routes nominal — no action required"})

    return {
        "timestamp": datetime.now().isoformat(),
        "gates": gates,
        "routes": routes,
        "suggested_actions": actions,
    }


def get_report_data(start=None, end=None):
    now = datetime.now()
    start = start or (now - timedelta(hours=2))
    end = end or now

    peak_times = [
        {"time": (start + timedelta(minutes=30)).isoformat(), "count": 385, "zone": "Zone B"},
        {"time": (start + timedelta(minutes=75)).isoformat(), "count": 420, "zone": "Zone B"},
        {"time": (start + timedelta(minutes=110)).isoformat(), "count": 310, "zone": "Zone A"},
    ]

    return {
        "event_summary": {
            "start_time": start.isoformat(),
            "end_time": end.isoformat(),
            "total_visitors": random.randint(2500, 4000),
            "peak_count": 450,
            "total_alerts": len(_alerts_history),
            "critical_incidents": sum(1 for a in _alerts_history if a["severity"] == "critical"),
        },
        "peak_density_timestamps": peak_times,
        "zone_risk_scores": [
            {"zone": z["name"], "avg_risk": round(random.uniform(20, 80), 1), "max_risk": round(random.uniform(60, 95), 1)}
            for z in ZONES.values()
        ],
        "recommendations": [
            "Increase barricade spacing at Main Gate by 2 meters",
            "Add 2 additional exit points near Zone B",
            "Deploy crowd marshals at choke points Zone A-B corridor",
            "Install real-time PA announcement system linked to crowd density alerts",
            "Consider staggered entry during peak hours (17:00-19:00)",
        ],
    }


def get_settings():
    return {
        "alert_thresholds": {
            "crowd_count_warning": 350,
            "crowd_count_critical": 450,
            "energy_warning": 55,
            "energy_critical": 75,
            "social_distance_px": 50,
        },
        "cameras": [
            {"id": c, "url": f"rtsp://192.168.1.{10+i}/stream", "status": "online" if random.random() > 0.1 else "offline"}
            for i, c in enumerate(CAMERAS)
        ],
        "contacts": [
            {"name": "Marshal Team Lead", "phone": "+91-98765-43210", "whatsapp": True},
            {"name": "Control Room", "phone": "+91-98765-43211", "whatsapp": True},
            {"name": "Emergency Services", "phone": "112", "whatsapp": False},
        ],
        "system_status": {
            "cpu_usage": round(random.uniform(35, 75), 1),
            "gpu_usage": round(random.uniform(50, 90), 1),
            "memory_usage": round(random.uniform(40, 70), 1),
            "fps": round(random.uniform(24, 30), 1),
            "inference_time_ms": round(random.uniform(18, 45), 1),
        },
    }
