import { useState } from 'react';
import { getSettings } from '../data/mockData';

export default function Settings() {
    const [settings] = useState(getSettings());
    const [thresholds, setThresholds] = useState(settings.alert_thresholds);
    const [contacts, setContacts] = useState(settings.contacts);
    const [saved, setSaved] = useState(false);

    const handleSave = () => {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
    };

    const sys = settings.system_status;

    return (
        <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="section-header">
                <div>
                    <h1 className="section-title">Settings</h1>
                    <p className="section-sub">Configure alert thresholds, cameras, and contacts</p>
                </div>
                <button className={`btn ${saved ? 'btn-primary' : ''}`} onClick={handleSave} style={{ minWidth: 130 }}>
                    {saved ? '✅ Saved!' : '💾 Save Settings'}
                </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                {/* Alert Thresholds */}
                <div className="card" style={{ padding: 16 }}>
                    <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16, color: '#e5e7eb' }}>🎚️ Alert Thresholds</h3>
                    {[
                        { key: 'crowd_count_warning', label: 'Crowd Count — Warning', min: 100, max: 800, color: '#eab308' },
                        { key: 'crowd_count_critical', label: 'Crowd Count — Critical', min: 100, max: 800, color: '#ef4444' },
                        { key: 'energy_warning', label: 'Energy Level — Warning', min: 10, max: 100, color: '#eab308' },
                        { key: 'energy_critical', label: 'Energy Level — Critical', min: 10, max: 100, color: '#ef4444' },
                        { key: 'social_distance_px', label: 'Social Distance (px)', min: 10, max: 200, color: '#3b82f6' },
                    ].map(({ key, label, min, max, color }) => (
                        <div key={key} style={{ marginBottom: 14 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                                <span style={{ fontSize: 12, color: '#9ca3af' }}>{label}</span>
                                <span style={{ fontSize: 13, fontWeight: 700, color }}>{thresholds[key]}</span>
                            </div>
                            <input type="range" min={min} max={max} value={thresholds[key]}
                                onChange={e => setThresholds(p => ({ ...p, [key]: parseInt(e.target.value) }))}
                                style={{ width: '100%', accentColor: color, height: 4 }} />
                        </div>
                    ))}
                </div>

                {/* System Status */}
                <div className="card" style={{ padding: 16 }}>
                    <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16, color: '#e5e7eb' }}>💻 System Status</h3>
                    {[
                        { label: 'CPU Usage', value: `${sys.cpu_usage}%`, pct: sys.cpu_usage, color: sys.cpu_usage > 80 ? '#ef4444' : '#22c55e' },
                        { label: 'GPU Usage', value: `${sys.gpu_usage}%`, pct: sys.gpu_usage, color: sys.gpu_usage > 80 ? '#ef4444' : '#3b82f6' },
                        { label: 'Memory Usage', value: `${sys.memory_usage}%`, pct: sys.memory_usage, color: sys.memory_usage > 80 ? '#ef4444' : '#a855f7' },
                        { label: 'Processing FPS', value: `${sys.fps} fps`, pct: (sys.fps / 30) * 100, color: '#22c55e' },
                        { label: 'Inference Time', value: `${sys.inference_time_ms} ms`, pct: (sys.inference_time_ms / 100) * 100, color: sys.inference_time_ms > 50 ? '#f97316' : '#06b6d4' },
                    ].map(({ label, value, pct, color }) => (
                        <div key={label} style={{ marginBottom: 14 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                                <span style={{ fontSize: 12, color: '#9ca3af' }}>{label}</span>
                                <span style={{ fontSize: 13, fontWeight: 700, color }}>{value}</span>
                            </div>
                            <div style={{ height: 6, background: '#1f2937', borderRadius: 3, overflow: 'hidden' }}>
                                <div style={{ height: '100%', width: `${Math.min(100, pct)}%`, background: color, borderRadius: 3, transition: 'width 0.5s' }} />
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                {/* Camera Feeds */}
                <div className="card" style={{ padding: 16 }}>
                    <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16, color: '#e5e7eb' }}>📹 Camera Feeds</h3>
                    {settings.cameras.map(cam => (
                        <div key={cam.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid #1f2937' }}>
                            <div className={`live-dot ${cam.status === 'online' ? 'active' : 'inactive'}`} />
                            <div style={{ flex: 1 }}>
                                <div style={{ fontSize: 13, fontWeight: 600, color: '#e5e7eb' }}>{cam.id}</div>
                                <input type="text" defaultValue={cam.url}
                                    style={{ width: '100%', padding: '4px 8px', borderRadius: 4, background: '#0a0e1a', border: '1px solid #1f2937', color: '#9ca3af', fontSize: 11, marginTop: 4 }} />
                            </div>
                            <span className={`badge ${cam.status === 'online' ? 'badge-safe' : 'badge-emergency'}`}>{cam.status}</span>
                        </div>
                    ))}
                </div>

                {/* Contacts */}
                <div className="card" style={{ padding: 16 }}>
                    <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16, color: '#e5e7eb' }}>📱 Alert Contacts</h3>
                    {contacts.map((c, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid #1f2937' }}>
                            <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#1f2937', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>
                                👤
                            </div>
                            <div style={{ flex: 1 }}>
                                <div style={{ fontSize: 13, fontWeight: 600, color: '#e5e7eb' }}>{c.name}</div>
                                <div style={{ fontSize: 11, color: '#6b7280' }}>{c.phone}</div>
                            </div>
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                {c.whatsapp && <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 4, background: 'rgba(34,197,94,0.15)', color: '#22c55e' }}>WhatsApp</span>}
                                <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 4, background: 'rgba(59,130,246,0.15)', color: '#3b82f6' }}>SMS</span>
                            </div>
                        </div>
                    ))}
                    <button className="btn" style={{ width: '100%', marginTop: 12, justifyContent: 'center' }}>+ Add Contact</button>
                </div>
            </div>
        </div>
    );
}
