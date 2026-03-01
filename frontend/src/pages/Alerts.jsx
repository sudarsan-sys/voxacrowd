import { useState, useEffect, useContext } from 'react';
import { AppContext } from '../App';
import { getAlerts } from '../data/mockData';

const BACKEND_URL = 'http://localhost:5000';

export default function Alerts() {
    const { isLive } = useContext(AppContext);
    const [alerts, setAlerts] = useState([]);
    const [filter, setFilter] = useState({ zone: 'all', severity: 'all' });
    const [selectedAlert, setSelectedAlert] = useState(null);
    const [cvAlertLog, setCvAlertLog] = useState([]);

    useEffect(() => {
        if (!isLive) {
            setCvAlertLog([]);
        }
    }, [isLive]);

    useEffect(() => {
        const t = setInterval(() => {
            if (isLive) {
                fetch(`${BACKEND_URL}/api/cv/stats`)
                    .then(r => r.json())
                    .then(d => {
                        if (d.source === 'cv_engine') {
                            const newAlerts = [];
                            const now = new Date().toISOString();
                            if (d.sd_violations > 0) {
                                newAlerts.push({
                                    id: `sd-${Date.now()}`,
                                    type: 'social_distance',
                                    severity: d.sd_violations > 5 ? 'critical' : d.sd_violations > 2 ? 'high' : 'warning',
                                    zone_name: 'Zone B - Camera Feed',
                                    message: `${d.sd_violations} social distance violations detected among ${d.crowd_count} people`,
                                    timestamp: now,
                                    source: 'YOLO Detection',
                                });
                            }
                            if (d.abnormal) {
                                newAlerts.push({
                                    id: `ab-${Date.now()}`,
                                    type: 'abnormal_activity',
                                    severity: 'critical',
                                    zone_name: 'Zone B - Camera Feed',
                                    message: `Abnormal crowd energy detected! ${d.crowd_count} people with high kinetic energy`,
                                    timestamp: now,
                                    source: 'Energy Analysis',
                                });
                            }
                            if (d.crowd_count > 7) {
                                newAlerts.push({
                                    id: `oc-${Date.now()}`,
                                    type: 'overcrowding',
                                    severity: d.crowd_count > 9 ? 'critical' : 'high',
                                    zone_name: 'Zone B - Camera Feed',
                                    message: `High crowd density: ${d.crowd_count} persons detected in view`,
                                    timestamp: now,
                                    source: 'Crowd Counter',
                                });
                            }
                            if (newAlerts.length > 0) {
                                setCvAlertLog(prev => [...newAlerts, ...prev].slice(0, 100));
                            }
                            setAlerts(newAlerts);
                        }
                    })
                    .catch(() => { });
            } else {
                const mock = getAlerts(20);
                setAlerts(mock.alerts || []);
            }
        }, 1500);
        return () => clearInterval(t);
    }, [isLive]);

    const displayAlerts = isLive ? cvAlertLog : alerts;
    const filtered = displayAlerts.filter(a => {
        if (filter.severity !== 'all' && a.severity !== filter.severity) return false;
        return true;
    });

    const sevColor = { critical: '#ef4444', high: '#f97316', warning: '#eab308', low: '#22c55e' };
    const typeIcon = { social_distance: '↔️', abnormal_activity: '⚡', overcrowding: '👥', stampede_risk: '🔴', restricted_entry: '🚫' };

    return (
        <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="section-header">
                <div>
                    <h1 className="section-title">Alerts & Incidents</h1>
                    <p className="section-sub">
                        {isLive ? '🔴 Real-time alerts from YOLO + DeepSORT analysis' : 'Live alert monitoring and incident log'}
                    </p>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <select className="btn" value={filter.severity} onChange={e => setFilter(p => ({ ...p, severity: e.target.value }))}
                        style={{ background: '#1f2937', color: '#e5e7eb', border: '1px solid #374151', borderRadius: 6, padding: '6px 10px', fontSize: 12 }}>
                        <option value="all">All Severity</option>
                        <option value="critical">Critical</option>
                        <option value="high">High</option>
                        <option value="warning">Warning</option>
                    </select>
                    {isLive && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 10px', background: 'rgba(34,197,94,0.1)', borderRadius: 6, fontSize: 11, color: '#22c55e' }}>
                            <span className="live-dot active"></span> LIVE
                        </div>
                    )}
                </div>
            </div>

            {isLive && (
                <div style={{ display: 'flex', gap: 12 }}>
                    {[
                        { label: 'Total Alerts', value: cvAlertLog.length, color: '#3b82f6' },
                        { label: 'Critical', value: cvAlertLog.filter(a => a.severity === 'critical').length, color: '#ef4444' },
                        { label: 'High', value: cvAlertLog.filter(a => a.severity === 'high').length, color: '#f97316' },
                        { label: 'Warning', value: cvAlertLog.filter(a => a.severity === 'warning').length, color: '#eab308' },
                    ].map(s => (
                        <div key={s.label} className="stat-card" style={{ flex: 1, borderLeft: `3px solid ${s.color}`, padding: 12 }}>
                            <span className="label" style={{ fontSize: 10 }}>{s.label}</span>
                            <span className="value" style={{ fontSize: 20, color: s.color }}>{s.value}</span>
                        </div>
                    ))}
                </div>
            )}

            <div className="card" style={{ padding: 0, flex: 1 }}>
                <div style={{ padding: '12px 16px', borderBottom: '1px solid #1f2937', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: '#9ca3af' }}>
                        {isLive ? `CV ENGINE ALERTS (${filtered.length})` : `ALERT FEED (${filtered.length})`}
                    </span>
                </div>
                <div style={{ maxHeight: 450, overflowY: 'auto' }}>
                    {filtered.length === 0 && (
                        <div style={{ padding: 40, textAlign: 'center', color: '#22c55e', fontSize: 14 }}>
                            ✅ {isLive ? 'No active alerts from CV engine' : 'No alerts matching filter'}
                        </div>
                    )}
                    {filtered.map((a, i) => (
                        <div key={a.id || i} className="alert-item slide-in"
                            onClick={() => setSelectedAlert(a)}
                            style={{
                                display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px',
                                borderBottom: '1px solid #1f2937', cursor: 'pointer',
                                borderLeft: `3px solid ${sevColor[a.severity] || '#6b7280'}`,
                                background: a.severity === 'critical' ? 'rgba(239,68,68,0.05)' : 'transparent',
                            }}>
                            <div style={{ fontSize: 20, flexShrink: 0 }}>{typeIcon[a.type] || '⚠️'}</div>
                            <div style={{ flex: 1 }}>
                                <div style={{ fontSize: 13, fontWeight: 600, color: '#e5e7eb' }}>
                                    {a.message || `${a.type?.replace('_', ' ')} detected`}
                                </div>
                                <div style={{ fontSize: 11, color: '#6b7280' }}>
                                    {a.zone_name} • {new Date(a.timestamp).toLocaleTimeString()}
                                    {a.source && <span style={{ marginLeft: 8, color: '#3b82f6' }}>via {a.source}</span>}
                                </div>
                            </div>
                            <span className={`badge badge-${a.severity}`} style={{ fontSize: 10 }}>
                                {a.severity?.toUpperCase()}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Alert Detail Modal */}
            {selectedAlert && (
                <div className="modal-backdrop" onClick={() => setSelectedAlert(null)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <h3 style={{ fontSize: 16, fontWeight: 700, color: '#e5e7eb' }}>Alert Details</h3>
                            <button className="btn" onClick={() => setSelectedAlert(null)}>✕</button>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <div><span style={{ color: '#6b7280', fontSize: 12 }}>Type:</span> <span style={{ color: '#e5e7eb', textTransform: 'capitalize' }}>{selectedAlert.type?.replace('_', ' ')}</span></div>
                            <div><span style={{ color: '#6b7280', fontSize: 12 }}>Severity:</span> <span className={`badge badge-${selectedAlert.severity}`}>{selectedAlert.severity}</span></div>
                            <div><span style={{ color: '#6b7280', fontSize: 12 }}>Zone:</span> <span style={{ color: '#e5e7eb' }}>{selectedAlert.zone_name}</span></div>
                            <div><span style={{ color: '#6b7280', fontSize: 12 }}>Time:</span> <span style={{ color: '#e5e7eb', fontFamily: 'monospace' }}>{new Date(selectedAlert.timestamp).toLocaleString()}</span></div>
                            <div><span style={{ color: '#6b7280', fontSize: 12 }}>Message:</span> <span style={{ color: '#e5e7eb' }}>{selectedAlert.message}</span></div>
                            {selectedAlert.source && <div><span style={{ color: '#6b7280', fontSize: 12 }}>Source:</span> <span style={{ color: '#3b82f6' }}>{selectedAlert.source}</span></div>}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
