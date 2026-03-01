import { useState, useEffect, useContext, useRef } from 'react';
import { AppContext } from '../App';
import { getLiveStats } from '../data/mockData';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const BACKEND_URL = 'http://localhost:5000';

export default function Dashboard() {
    const { selectedZone, selectedCamera, isLive } = useContext(AppContext);
    const [stats, setStats] = useState(getLiveStats(selectedZone));
    const [history, setHistory] = useState([]);
    const [cvHistory, setCvHistory] = useState([]);
    const historyLoaded = useRef(false);

    // Load historical CSV data from backend once in Live mode
    useEffect(() => {
        if (isLive && !historyLoaded.current) {
            fetch(`${BACKEND_URL}/api/cv/history`)
                .then(r => r.json())
                .then(data => {
                    if (data.history && data.history.length > 0) {
                        const mapped = data.history.map(h => ({
                            time: `F${h.time}`,
                            count: h.crowd_count,
                            violations: h.sd_violations,
                            abnormal: h.abnormal,
                        }));
                        setCvHistory(mapped);
                        historyLoaded.current = true;
                    }
                })
                .catch(() => { });
        }
    }, [isLive]);

    // Poll for live stats
    useEffect(() => {
        const interval = setInterval(() => {
            if (isLive) {
                // Fetch real stats from Flask backend
                fetch(`${BACKEND_URL}/api/cv/stats`)
                    .then(r => r.json())
                    .then(data => {
                        if (data.source === 'cv_engine') {
                            const threat = data.abnormal ? 'EMERGENCY' :
                                data.sd_violations > 5 ? 'CRITICAL' :
                                    data.sd_violations > 2 ? 'WARNING' : 'SAFE';
                            setStats({
                                crowd_count: data.crowd_count,
                                sd_violations: data.sd_violations,
                                energy_level: data.sd_violations * 10,
                                active_alerts: data.abnormal ? data.sd_violations + 1 : (data.sd_violations > 0 ? 1 : 0),
                                threat_level: threat,
                                zone_name: 'CV Engine Feed',
                                capacity: 50,
                                occupancy_pct: Math.min(100, Math.round(data.crowd_count / 50 * 100)),
                                fps: 0,
                                inference_ms: 0,
                            });
                            setHistory(prev => {
                                const next = [...prev, {
                                    time: new Date().toLocaleTimeString('en-IN', { hour12: false }),
                                    count: data.crowd_count,
                                    violations: data.sd_violations,
                                    abnormal: data.abnormal ? 1 : 0,
                                }];
                                return next.slice(-60);
                            });
                        }
                    })
                    .catch(() => { });
            } else {
                // Demo mode — use mock data
                const s = getLiveStats(selectedZone);
                setStats(s);
                setHistory(prev => {
                    const next = [...prev, {
                        time: new Date().toLocaleTimeString('en-IN', { hour12: false }),
                        count: s.crowd_count,
                        violations: s.sd_violations,
                        abnormal: s.active_alerts,
                    }];
                    return next.slice(-60);
                });
            }
        }, 1000);
        return () => clearInterval(interval);
    }, [selectedZone, isLive]);

    // Reset history when switching modes
    useEffect(() => {
        setHistory([]);
        historyLoaded.current = false;
    }, [isLive]);

    const threatColor = {
        SAFE: '#22c55e', WARNING: '#eab308', CRITICAL: '#f97316', EMERGENCY: '#ef4444',
    };

    const energyColor = stats.energy_level > 75 ? '#ef4444' : stats.energy_level > 55 ? '#f97316' : stats.energy_level > 35 ? '#eab308' : '#22c55e';

    // Use historical CSV data (from processed run) or live accumulating data
    const chartData = isLive && cvHistory.length > 0 ? cvHistory : history;

    return (
        <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16, height: '100%' }}>
            {/* Source indicator */}
            {isLive && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 8, fontSize: 12, color: '#22c55e' }}>
                    <span className="live-dot active"></span>
                    <strong>LIVE DATA</strong> — Streaming real YOLO + DeepSORT analysis from main.py
                </div>
            )}

            {/* Top: Video + Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 16, minHeight: 0 }}>
                {/* Video Feed */}
                <div className="video-feed" style={{ minHeight: 300 }}>
                    {isLive ? (
                        <img
                            src={`${BACKEND_URL}/api/feed/${selectedCamera}`}
                            alt="Live CV Feed"
                            style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#000' }}
                        />
                    ) : (
                        <div style={{ width: '100%', height: '100%', background: 'linear-gradient(135deg, #0a0e1a 0%, #111827 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16 }}>
                            <div style={{ width: 80, height: 80, borderRadius: '50%', border: '3px solid #22c55e', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32 }}>📹</div>
                            <div style={{ fontSize: 16, fontWeight: 600, color: '#e5e7eb' }}>{selectedCamera} — {stats.zone_name}</div>
                            <div style={{ fontSize: 12, color: '#6b7280' }}>Demo mode • {stats.fps} FPS • {stats.inference_ms}ms inference</div>
                            <div style={{ display: 'flex', gap: 20, marginTop: 8 }}>
                                <div style={{ padding: '4px 12px', background: 'rgba(34,197,94,0.2)', borderRadius: 6, fontSize: 11, color: '#22c55e', border: '1px solid rgba(34,197,94,0.3)' }}>
                                    {stats.crowd_count} persons detected
                                </div>
                                <div style={{ padding: '4px 12px', background: 'rgba(239,68,68,0.2)', borderRadius: 6, fontSize: 11, color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)' }}>
                                    {stats.sd_violations} violations
                                </div>
                            </div>
                            <div style={{ fontSize: 11, color: '#4b5563', marginTop: 8 }}>
                                💡 Switch to <strong style={{ color: '#22c55e' }}>Live mode</strong> to see real YOLO + DeepSORT processed feed
                            </div>
                        </div>
                    )}
                    <div className="video-overlay">
                        <span className="live-dot active"></span>
                        <span style={{ color: isLive ? '#22c55e' : '#ef4444', fontWeight: 700 }}>{isLive ? '🔴 LIVE' : 'DEMO'}</span>
                        <span style={{ color: '#9ca3af' }}>{selectedCamera}</span>
                    </div>
                </div>

                {/* Stats Cards */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div className="stat-card" style={{ borderLeft: `3px solid ${threatColor[stats.threat_level] || '#22c55e'}` }}>
                        <span className="label">Crowd Count</span>
                        <span className="value" style={{ color: stats.crowd_count > 8 ? '#f97316' : '#e5e7eb' }}>{stats.crowd_count}</span>
                        <span className="sub">{stats.occupancy_pct}% of capacity ({stats.capacity})</span>
                        <div style={{ marginTop: 4, height: 4, background: '#1f2937', borderRadius: 2, overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${Math.min(100, stats.occupancy_pct)}%`, background: stats.occupancy_pct > 80 ? '#ef4444' : stats.occupancy_pct > 60 ? '#eab308' : '#22c55e', borderRadius: 2, transition: 'width 0.5s' }} />
                        </div>
                    </div>

                    <div className="stat-card" style={{ borderLeft: '3px solid #f97316' }}>
                        <span className="label">Social Distance Violations</span>
                        <span className="value" style={{ color: stats.sd_violations > 5 ? '#ef4444' : stats.sd_violations > 0 ? '#f97316' : '#22c55e' }}>{stats.sd_violations}</span>
                        <span className="sub">{isLive ? 'Real-time from YOLO detection' : 'Simulated data'}</span>
                    </div>

                    <div className="stat-card" style={{ borderLeft: '3px solid #a855f7' }}>
                        <span className="label">Active Alerts</span>
                        <span className="value" style={{ color: stats.active_alerts > 3 ? '#ef4444' : '#e5e7eb' }}>{stats.active_alerts}</span>
                        <span className="sub">{stats.sd_violations} social distance violations</span>
                    </div>

                    <div className={`stat-card ${stats.threat_level === 'EMERGENCY' ? 'glow-danger' : ''}`}
                        style={{ borderLeft: `3px solid ${threatColor[stats.threat_level] || '#22c55e'}`, background: stats.threat_level === 'EMERGENCY' ? 'rgba(239,68,68,0.08)' : '' }}>
                        <span className="label">Threat Level</span>
                        <span className="value" style={{ color: threatColor[stats.threat_level] || '#22c55e', fontSize: 24 }}>
                            {stats.threat_level === 'EMERGENCY' && <span className="pulse-alert">⚠ </span>}
                            {stats.threat_level}
                        </span>
                        <span className="sub">{stats.zone_name}</span>
                    </div>
                </div>
            </div>

            {/* Bottom: Graphs */}
            <div className="grid-3" style={{ minHeight: 200 }}>
                <div className="card" style={{ padding: 14 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#9ca3af', marginBottom: 6 }}>
                        CROWD COUNT {isLive && cvHistory.length > 0 && <span style={{ color: '#22c55e' }}>(from CV analysis)</span>}
                    </div>
                    <ResponsiveContainer width="100%" height={160}>
                        <AreaChart data={chartData}>
                            <defs><linearGradient id="gc" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} /><stop offset="95%" stopColor="#3b82f6" stopOpacity={0} /></linearGradient></defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                            <XAxis dataKey="time" tick={{ fontSize: 9, fill: '#6b7280' }} interval="preserveStartEnd" />
                            <YAxis tick={{ fontSize: 9, fill: '#6b7280' }} width={35} />
                            <Tooltip contentStyle={{ background: '#111827', border: '1px solid #1f2937', borderRadius: 8, fontSize: 12 }} />
                            <Area type="monotone" dataKey="count" stroke="#3b82f6" fill="url(#gc)" strokeWidth={2} dot={false} />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>

                <div className="card" style={{ padding: 14 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#9ca3af', marginBottom: 6 }}>
                        VIOLATIONS {isLive && cvHistory.length > 0 && <span style={{ color: '#f97316' }}>(real detections)</span>}
                    </div>
                    <ResponsiveContainer width="100%" height={160}>
                        <AreaChart data={chartData}>
                            <defs><linearGradient id="gv" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#f97316" stopOpacity={0.3} /><stop offset="95%" stopColor="#f97316" stopOpacity={0} /></linearGradient></defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                            <XAxis dataKey="time" tick={{ fontSize: 9, fill: '#6b7280' }} interval="preserveStartEnd" />
                            <YAxis tick={{ fontSize: 9, fill: '#6b7280' }} width={35} />
                            <Tooltip contentStyle={{ background: '#111827', border: '1px solid #1f2937', borderRadius: 8, fontSize: 12 }} />
                            <Area type="monotone" dataKey="violations" stroke="#f97316" fill="url(#gv)" strokeWidth={2} dot={false} />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>

                <div className="card" style={{ padding: 14 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#9ca3af', marginBottom: 6 }}>
                        ABNORMAL ACTIVITY {isLive && cvHistory.length > 0 && <span style={{ color: '#ef4444' }}>(CV detected)</span>}
                    </div>
                    <ResponsiveContainer width="100%" height={160}>
                        <AreaChart data={chartData}>
                            <defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} /><stop offset="95%" stopColor="#ef4444" stopOpacity={0} /></linearGradient></defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                            <XAxis dataKey="time" tick={{ fontSize: 9, fill: '#6b7280' }} interval="preserveStartEnd" />
                            <YAxis tick={{ fontSize: 9, fill: '#6b7280' }} width={35} />
                            <Tooltip contentStyle={{ background: '#111827', border: '1px solid #1f2937', borderRadius: 8, fontSize: 12 }} />
                            <Area type="monotone" dataKey="abnormal" stroke="#ef4444" fill="url(#ga)" strokeWidth={2} dot={false} />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );
}
