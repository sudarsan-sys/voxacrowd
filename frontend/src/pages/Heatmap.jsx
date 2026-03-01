import { useState, useEffect, useContext } from 'react';
import { AppContext } from '../App';
import { getHeatmapData } from '../data/mockData';

const BACKEND_URL = 'http://localhost:5000';

export default function Heatmap() {
    const { isLive } = useContext(AppContext);
    const [data, setData] = useState(getHeatmapData());
    const [view, setView] = useState('current');
    const [cvStats, setCvStats] = useState(null);

    useEffect(() => {
        const t = setInterval(() => {
            if (isLive) {
                fetch(`${BACKEND_URL}/api/cv/stats`)
                    .then(r => r.json())
                    .then(d => {
                        if (d.source === 'cv_engine') {
                            setCvStats(d);
                            const count = d.crowd_count || 0;
                            const violations = d.sd_violations || 0;
                            setData({
                                timestamp: new Date().toISOString(),
                                zones: [
                                    { zone_id: 'zone_a', zone_name: 'Zone A - Main Gate', count: Math.round(count * 0.3), capacity: 15, density: Math.min(1, count * 0.3 / 15), coords: { x: 100, y: 300 } },
                                    { zone_id: 'zone_b', zone_name: 'Zone B - Central Arena', count: count, capacity: 15, density: Math.min(1, count / 15), coords: { x: 300, y: 200 } },
                                    { zone_id: 'zone_c', zone_name: 'Zone C - Exit North', count: Math.round(count * 0.2), capacity: 10, density: Math.min(1, count * 0.2 / 10), coords: { x: 500, y: 100 } },
                                    { zone_id: 'zone_d', zone_name: 'Zone D - Exit South', count: Math.round(count * 0.15), capacity: 10, density: Math.min(1, count * 0.15 / 10), coords: { x: 500, y: 350 } },
                                ],
                            });
                        }
                    }).catch(() => { });
            } else {
                setData(getHeatmapData());
                setCvStats(null);
            }
        }, 1500);
        return () => clearInterval(t);
    }, [isLive]);

    function densityColor(d) {
        if (d > 0.8) return 'rgba(239,68,68,0.5)';
        if (d > 0.6) return 'rgba(249,115,22,0.5)';
        if (d > 0.4) return 'rgba(234,179,8,0.5)';
        return 'rgba(34,197,94,0.3)';
    }
    function densityBorder(d) {
        if (d > 0.8) return '#ef4444';
        if (d > 0.6) return '#f97316';
        if (d > 0.4) return '#eab308';
        return '#22c55e';
    }

    const zoneLayout = [
        { id: 'zone_a', x: 60, y: 340, w: 280, h: 200 },
        { id: 'zone_b', x: 340, y: 180, w: 320, h: 280 },
        { id: 'zone_c', x: 660, y: 120, w: 260, h: 180 },
        { id: 'zone_d', x: 660, y: 340, w: 260, h: 200 },
    ];

    return (
        <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="section-header">
                <div>
                    <h1 className="section-title">Crowd Density Heatmap</h1>
                    <p className="section-sub">
                        {isLive ? '🔴 Real-time data from YOLO analysis' : 'Real-time venue density visualization'}
                    </p>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                    <button className={`btn ${view === 'current' ? 'btn-primary' : ''}`} onClick={() => setView('current')}>Current</button>
                    <button className={`btn ${view === 'history' ? 'btn-primary' : ''}`} onClick={() => setView('history')}>Historical (1h)</button>
                </div>
            </div>

            {isLive && cvStats && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 8, fontSize: 12, color: '#22c55e' }}>
                    <span className="live-dot active"></span>
                    <strong>LIVE</strong> — {cvStats.crowd_count} persons detected, {cvStats.sd_violations} violations
                    {cvStats.abnormal && <span style={{ color: '#ef4444', marginLeft: 8 }}>⚠ ABNORMAL ACTIVITY</span>}
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 16 }}>
                {/* Venue Map */}
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    <svg viewBox="0 0 1000 600" style={{ width: '100%', background: 'linear-gradient(135deg, #0a0e1a, #111827)' }}>
                        {Array.from({ length: 10 }).map((_, i) => (
                            <line key={`v${i}`} x1={i * 100} y1={0} x2={i * 100} y2={600} stroke="#1f2937" strokeWidth={0.5} />
                        ))}
                        {Array.from({ length: 6 }).map((_, i) => (
                            <line key={`h${i}`} x1={0} y1={i * 100} x2={1000} y2={i * 100} stroke="#1f2937" strokeWidth={0.5} />
                        ))}

                        {zoneLayout.map(zl => {
                            const zone = data.zones.find(z => z.zone_id === zl.id);
                            if (!zone) return null;
                            const densityPct = Math.round(zone.density * 100);
                            const zName = zone.zone_name || '';
                            return (
                                <g key={zl.id}>
                                    <rect x={zl.x} y={zl.y} width={zl.w} height={zl.h} rx={8} fill={densityColor(zone.density)} stroke={densityBorder(zone.density)} strokeWidth={2} />
                                    <text x={zl.x + zl.w / 2} y={zl.y + zl.h / 2 - 25} textAnchor="middle" fill="#e5e7eb" fontSize="16" fontWeight="700">{zName.split(' - ')[0]}</text>
                                    <text x={zl.x + zl.w / 2} y={zl.y + zl.h / 2 - 5} textAnchor="middle" fill="#9ca3af" fontSize="11">{zName.split(' - ')[1]}</text>
                                    <text x={zl.x + zl.w / 2} y={zl.y + zl.h / 2 + 25} textAnchor="middle" fill="#e5e7eb" fontSize="28" fontWeight="800">{zone.count}</text>
                                    <text x={zl.x + zl.w / 2} y={zl.y + zl.h / 2 + 45} textAnchor="middle" fill="#6b7280" fontSize="11">{densityPct}% capacity</text>
                                </g>
                            );
                        })}
                    </svg>
                </div>

                {/* Side Panel */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div className="card" style={{ padding: 14 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: '#9ca3af', marginBottom: 10 }}>ZONE STATUS</div>
                        {data.zones.map(z => {
                            const densityPct = Math.round(z.density * 100);
                            return (
                                <div key={z.zone_id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #1f2937' }}>
                                    <div>
                                        <div style={{ fontSize: 13, fontWeight: 600, color: '#e5e7eb' }}>{(z.zone_name || '').split(' - ')[0]}</div>
                                        <div style={{ fontSize: 10, color: '#6b7280' }}>{(z.zone_name || '').split(' - ')[1]}</div>
                                    </div>
                                    <div style={{ textAlign: 'right' }}>
                                        <div style={{ fontSize: 16, fontWeight: 800, color: densityBorder(z.density) }}>{z.count}</div>
                                        <div style={{ fontSize: 10, color: '#6b7280' }}>/ {z.capacity}</div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="card" style={{ padding: 14 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: '#9ca3af', marginBottom: 10 }}>LEGEND</div>
                        {[
                            { color: 'rgba(34,197,94,0.3)', label: 'Safe (< 40%)' },
                            { color: 'rgba(234,179,8,0.3)', label: 'Moderate (40-60%)' },
                            { color: 'rgba(249,115,22,0.4)', label: 'High (60-80%)' },
                            { color: 'rgba(239,68,68,0.5)', label: 'Critical (> 80%)' },
                        ].map((l, i) => (
                            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 0' }}>
                                <div style={{ width: 16, height: 16, borderRadius: 3, background: l.color }} />
                                <span style={{ fontSize: 12, color: '#e5e7eb' }}>{l.label}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
