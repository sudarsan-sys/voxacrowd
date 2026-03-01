/**
 * Mock data and simulation hooks for the Crowd Analysis Dashboard.
 * Provides realistic crowd monitoring data with a stampede scenario at T+2min.
 */

const ZONES = [
    { id: 'zone_a', name: 'Zone A - Main Gate', capacity: 500, baseCount: 180, coords: { x: 100, y: 300 } },
    { id: 'zone_b', name: 'Zone B - Central Arena', capacity: 800, baseCount: 280, coords: { x: 300, y: 200 } },
    { id: 'zone_c', name: 'Zone C - Exit North', capacity: 300, baseCount: 120, coords: { x: 500, y: 100 } },
    { id: 'zone_d', name: 'Zone D - Exit South', capacity: 300, baseCount: 100, coords: { x: 500, y: 350 } },
];

const CAMERAS = ['CAM-01', 'CAM-02', 'CAM-03', 'CAM-04'];

let startTime = Date.now();

export function resetSimulation() {
    startTime = Date.now();
}

function elapsedSeconds() {
    return (Date.now() - startTime) / 1000;
}

function stampedeFactor() {
    const t = elapsedSeconds();
    if (t < 100) return 0;
    const peakTime = 130;
    const sigma = 25;
    return Math.min(1, Math.exp(-0.5 * ((t - peakTime) / sigma) ** 2));
}

function rand(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randFloat(min, max) {
    return Math.random() * (max - min) + min;
}

export function getLiveStats(zoneId = 'zone_b') {
    const zone = ZONES.find(z => z.id === zoneId) || ZONES[1];
    const sf = stampedeFactor();
    const count = Math.max(0, zone.baseCount + rand(-15, 15) + Math.floor(sf * 250));
    const energy = Math.round((randFloat(20, 40) + sf * 80) * 10) / 10;

    let threat = 'SAFE';
    if (energy > 75) threat = 'EMERGENCY';
    else if (energy > 55) threat = 'CRITICAL';
    else if (count > zone.capacity * 0.8) threat = 'WARNING';

    return {
        timestamp: new Date().toISOString(),
        zone_id: zoneId,
        zone_name: zone.name,
        crowd_count: count,
        capacity: zone.capacity,
        occupancy_pct: Math.round(count / zone.capacity * 1000) / 10,
        energy_level: energy,
        threat_level: threat,
        sd_violations: Math.floor(count * randFloat(0.05, 0.15) * (1 + sf * 2)),
        active_alerts: Math.max(0, Math.floor(sf * 8) + rand(0, 2)),
        fps: Math.round(randFloat(24, 30) * 10) / 10,
        inference_ms: Math.round(randFloat(18, 45) * 10) / 10,
    };
}

export function getAllZoneStats() {
    const result = {};
    ZONES.forEach(z => { result[z.id] = getLiveStats(z.id); });
    return result;
}

export function getHeatmapData() {
    const sf = stampedeFactor();
    return {
        timestamp: new Date().toISOString(),
        zones: ZONES.map(z => {
            const surge = z.id === 'zone_b' ? Math.floor(sf * 200) : Math.floor(sf * 80);
            const count = Math.max(0, z.baseCount + rand(-10, 10) + surge);
            const density = Math.min(1, count / z.capacity);
            return {
                zone_id: z.id, zone_name: z.name, count, capacity: z.capacity,
                density: Math.round(density * 1000) / 1000,
                is_choke_point: density > 0.8,
                coords: z.coords,
            };
        }),
    };
}

let alertIdCounter = 1000;
const alertsHistory = [];
const ALERT_TYPES = ['overcrowding', 'stampede_risk', 'restricted_entry', 'social_distance', 'abnormal_energy'];
const SEVERITIES = ['low', 'medium', 'high', 'critical'];

function alertMessage(type, zoneName) {
    const msgs = {
        overcrowding: `Overcrowding detected in ${zoneName}`,
        stampede_risk: `STAMPEDE RISK in ${zoneName} — energy spike`,
        restricted_entry: `Unauthorized entry near ${zoneName}`,
        social_distance: `Social distance violations in ${zoneName}`,
        abnormal_energy: `Abnormal kinetic energy in ${zoneName}`,
    };
    return msgs[type] || `Alert in ${zoneName}`;
}

export function getAlerts(limit = 50) {
    const sf = stampedeFactor();
    if (Math.random() < 0.3 + sf * 0.5) {
        alertIdCounter++;
        const sevWeights = sf < 0.3 ? [0.4, 0.3, 0.2, 0.1] : [0.05, 0.15, 0.35, 0.45];
        let r = Math.random(), cumulative = 0, sevIdx = 0;
        for (let i = 0; i < sevWeights.length; i++) {
            cumulative += sevWeights[i];
            if (r <= cumulative) { sevIdx = i; break; }
        }
        const zone = ZONES[rand(0, ZONES.length - 1)];
        const alert = {
            id: `ALT-${alertIdCounter}`,
            timestamp: new Date().toISOString(),
            zone_id: zone.id,
            zone_name: zone.name,
            type: ALERT_TYPES[rand(0, ALERT_TYPES.length - 1)],
            severity: SEVERITIES[sevIdx],
            status: 'active',
            message: alertMessage(ALERT_TYPES[rand(0, ALERT_TYPES.length - 1)], zone.name),
        };
        alertsHistory.push(alert);
        if (alertsHistory.length > 200) alertsHistory.shift();
    }
    return { alerts: alertsHistory.slice(-limit).reverse() };
}

export function getPredictions() {
    const sf = stampedeFactor();
    const risk = Math.min(99, Math.floor(sf * 95 + randFloat(2, 8)));
    const factors = [];
    if (sf > 0.3) {
        factors.push({ factor: 'High crowd energy detected', weight: 0.35 });
        factors.push({ factor: 'Rising density in Zone B', weight: 0.25 });
    }
    if (sf > 0.6) {
        factors.push({ factor: 'Counter-flow movement detected', weight: 0.20 });
        factors.push({ factor: 'Panic posture detected', weight: 0.20 });
    }
    if (factors.length === 0) factors.push({ factor: 'Normal crowd behavior', weight: 1.0 });

    return {
        stampede_risk_pct: risk,
        confidence: Math.round(randFloat(0.82, 0.96) * 100) / 100,
        contributing_factors: factors,
        minutes_to_critical: sf > 0.1 ? Math.max(1, Math.floor((1 - sf) * 15)) : null,
        zone_predictions: ZONES.map(z => {
            const curr = z.baseCount + Math.floor(sf * (z.id === 'zone_b' ? 180 : 60));
            const pred = curr + rand(-20, 40);
            let rl = 'SAFE';
            if (pred > z.capacity * 0.9) rl = 'CRITICAL';
            else if (pred > z.capacity * 0.7) rl = 'WARNING';
            return { zone_id: z.id, zone_name: z.name, current_count: curr, predicted_count_5min: pred, capacity: z.capacity, risk_level: rl };
        }),
    };
}

export function getVulnerabilityDetections() {
    const sf = stampedeFactor();
    const detections = [];
    const types = [
        { type: 'elderly', color: '#3b82f6', count: rand(2, 6) },
        { type: 'child', color: '#eab308', count: rand(1, 4) },
        { type: 'fallen', color: '#ef4444', count: Math.max(0, Math.floor(sf * 4)) },
    ];
    types.forEach(({ type, color, count }) => {
        for (let i = 0; i < count; i++) {
            const zone = ZONES[rand(0, ZONES.length - 1)];
            detections.push({
                id: `${type}_${i}`, type, color, zone_id: zone.id, zone_name: zone.name,
                confidence: Math.round(randFloat(0.7, 0.98) * 100) / 100,
                needs_immediate_help: type === 'fallen' || (type === 'elderly' && sf > 0.5),
            });
        }
    });
    const panicPostures = [];
    if (sf > 0.3) {
        ['arms_raised', 'falling', 'hunched_running', 'pushing'].slice(0, Math.floor(sf * 4) + 1).forEach(p => {
            panicPostures.push({ posture: p, count: rand(1, 5), confidence: Math.round(randFloat(0.65, 0.92) * 100) / 100 });
        });
    }
    return { detections, panic_postures: panicPostures };
}

export function getEvacuationRoutes() {
    const sf = stampedeFactor();
    return {
        gates: [
            { id: 'gate_1', name: 'Main Gate (South)', capacity: 200, current_flow: Math.floor(80 + sf * 100), status: 'open' },
            { id: 'gate_2', name: 'Gate 2 (East)', capacity: 150, current_flow: Math.floor(60 + sf * 50), status: 'open' },
            { id: 'gate_3', name: 'Gate 3 (North)', capacity: 150, current_flow: Math.floor(40 + sf * 30), status: sf > 0.6 ? 'blocked' : 'open' },
            { id: 'gate_4', name: 'Gate 4 (West)', capacity: 100, current_flow: Math.floor(30 + sf * 20), status: 'open' },
        ],
        routes: [
            { from: 'zone_b', to: 'gate_1', path: ['Zone B', 'Zone A', 'Gate 1'], status: 'recommended', load_pct: 65 + Math.floor(sf * 25) },
            { from: 'zone_b', to: 'gate_2', path: ['Zone B', 'Gate 2'], status: 'recommended', load_pct: 45 + Math.floor(sf * 20) },
            { from: 'zone_b', to: 'gate_3', path: ['Zone B', 'Zone C', 'Gate 3'], status: sf > 0.6 ? 'blocked' : 'clear', load_pct: 80 + Math.floor(sf * 15) },
            { from: 'zone_b', to: 'gate_4', path: ['Zone B', 'Zone D', 'Gate 4'], status: 'clear', load_pct: 30 + Math.floor(sf * 10) },
        ],
        suggested_actions: sf > 0.3
            ? [
                { priority: 'high', action: 'Open Gate 3 — will reduce Zone B load by 40%' },
                { priority: 'high', action: 'Deploy marshals to Zone C immediately' },
                ...(sf > 0.6 ? [
                    { priority: 'critical', action: 'Redirect crowd from Pathway 2 to Pathway 5' },
                    { priority: 'critical', action: 'Activate emergency PA system' },
                ] : []),
            ]
            : [{ priority: 'low', action: 'All routes nominal — no action required' }],
    };
}

export function getReportData() {
    const now = new Date();
    return {
        event_summary: {
            start_time: new Date(now - 7200000).toISOString(),
            end_time: now.toISOString(),
            total_visitors: rand(2500, 4000),
            peak_count: 450,
            total_alerts: alertsHistory.length,
            critical_incidents: alertsHistory.filter(a => a.severity === 'critical').length,
        },
        peak_density_timestamps: [
            { time: new Date(now - 5400000).toISOString(), count: 385, zone: 'Zone B' },
            { time: new Date(now - 2700000).toISOString(), count: 420, zone: 'Zone B' },
            { time: new Date(now - 600000).toISOString(), count: 310, zone: 'Zone A' },
        ],
        recommendations: [
            'Increase barricade spacing at Main Gate by 2 meters',
            'Add 2 additional exit points near Zone B',
            'Deploy crowd marshals at choke points Zone A-B corridor',
            'Install real-time PA announcement system',
            'Consider staggered entry during peak hours (17:00-19:00)',
        ],
    };
}

export function getSettings() {
    return {
        alert_thresholds: { crowd_count_warning: 350, crowd_count_critical: 450, energy_warning: 55, energy_critical: 75, social_distance_px: 50 },
        cameras: CAMERAS.map((c, i) => ({
            id: c, url: `rtsp://192.168.1.${10 + i}/stream`, status: Math.random() > 0.1 ? 'online' : 'offline',
        })),
        contacts: [
            { name: 'Marshal Team Lead', phone: '+91-98765-43210', whatsapp: true },
            { name: 'Control Room', phone: '+91-98765-43211', whatsapp: true },
            { name: 'Emergency Services', phone: '112', whatsapp: false },
        ],
        system_status: {
            cpu_usage: Math.round(randFloat(35, 75) * 10) / 10,
            gpu_usage: Math.round(randFloat(50, 90) * 10) / 10,
            memory_usage: Math.round(randFloat(40, 70) * 10) / 10,
            fps: Math.round(randFloat(24, 30) * 10) / 10,
            inference_time_ms: Math.round(randFloat(18, 45) * 10) / 10,
        },
    };
}

export { ZONES, CAMERAS };
