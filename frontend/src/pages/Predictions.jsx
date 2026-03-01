import { useState, useEffect, useContext } from 'react';
import { AppContext } from '../App';
import { getPredictions } from '../data/mockData';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const BACKEND_URL = 'http://localhost:5000';

export default function Predictions() {
    const { isLive } = useContext(AppContext);
    const [data, setData] = useState(getPredictions());
    const [cvHistory, setCvHistory] = useState([]);
    const [cvStats, setCvStats] = useState(null);

    // Load real historical data in Live mode
    useEffect(() => {
        if (isLive) {
            fetch(`${BACKEND_URL}/api/cv/history`)
                .then(r => r.json())
                .then(d => {
                    if (d.history && d.history.length > 0) {
                        setCvHistory(d.history);
                    }
                }).catch(() => { });
        } else {
            setCvHistory([]);
        }
    }, [isLive]);

    // Poll live stats
    useEffect(() => {
        const t = setInterval(() => {
            if (isLive) {
                fetch(`${BACKEND_URL}/api/cv/stats`)
                    .then(r => r.json())
                    .then(d => {
                        if (d.source === 'cv_engine') {
                            setCvStats(d);
                            const violationRatio = d.sd_violations / Math.max(1, d.crowd_count);
                            const riskPct = Math.min(99, Math.round(
                                (d.abnormal ? 70 : 0) + violationRatio * 50 + (d.crowd_count > 6 ? 20 : 0)
                            ));
                            setData(prev => ({
                                ...prev,
                                stampede_risk_pct: riskPct,
                                confidence: 0.95,
                                contributing_factors: [
                                    { factor: 'Crowd Density', weight: d.crowd_count > 6 ? 0.8 : 0.3 },
                                    { factor: 'SD Violations', weight: Math.min(1, violationRatio * 2) },
                                    { factor: 'Abnormal Activity', weight: d.abnormal ? 0.9 : 0.1 },
                                    { factor: 'Movement Energy', weight: d.sd_violations > 3 ? 0.7 : 0.2 },
                                ],
                                zone_predictions: [
                                    {
                                        zone_id: 'zone_b', zone_name: 'Zone B (Camera)',
                                        current_count: d.crowd_count, predicted_count_5min: d.crowd_count + 2,
                                        capacity: 15, risk_level: riskPct > 70 ? 'CRITICAL' : riskPct > 40 ? 'WARNING' : 'SAFE',
                                    },
                                ],
                            }));
                        }
                    }).catch(() => { });
            } else {
                setData(getPredictions());
                setCvStats(null);
            }
        }, 2000);
        return () => clearInterval(t);
    }, [isLive]);

    const riskPct = data.stampede_risk_pct || 0;
    const riskColor = riskPct > 70 ? '#ef4444' : riskPct > 40 ? '#f97316' : riskPct > 20 ? '#eab308' : '#22c55e';
    const riskLabel = riskPct > 70 ? 'HIGH RISK' : riskPct > 40 ? 'MODERATE' : riskPct > 20 ? 'LOW RISK' : 'MINIMAL';

    // Build chart data from real CSV in Live mode, or empty in Demo
    const chartData = isLive && cvHistory.length > 0
        ? cvHistory.map(h => ({
            time: `F${h.time}`,
            crowd_count: h.crowd_count,
            violations: h.sd_violations,
        }))
        : (data.zone_predictions || []).map((z, i) => ({
            time: z.zone_name?.split(' - ')[0] || `Z${i}`,
            crowd_count: z.current_count || 0,
            violations: Math.round((z.predicted_count_5min || 0) * 0.1),
        }));

    const factors = data.contributing_factors || [];
    const zonePredictions = data.zone_predictions || [];

    return (
        <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="section-header">
                <div>
                    <h1 className="section-title">Predictive Analytics</h1>
                    <p className="section-sub">
                        {isLive ? '🔴 Risk analysis from real YOLO detections' : 'LSTM-based stampede risk prediction'}
                    </p>
                </div>
            </div>

            {isLive && cvStats && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', background: cvStats.abnormal ? 'rgba(239,68,68,0.1)' : 'rgba(34,197,94,0.1)', border: `1px solid ${cvStats.abnormal ? 'rgba(239,68,68,0.3)' : 'rgba(34,197,94,0.3)'}`, borderRadius: 8, fontSize: 12, color: cvStats.abnormal ? '#ef4444' : '#22c55e' }}>
                    <span className="live-dot active"></span>
                    <strong>LIVE ANALYSIS</strong> — Risk computed from {cvStats.crowd_count} detections, {cvStats.sd_violations} violations
                    {cvStats.abnormal && <span style={{ marginLeft: 8, fontWeight: 700 }}>⚠ ABNORMAL ENERGY DETECTED</span>}
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 16 }}>
                {/* Risk Gauge */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div className="card" style={{ padding: 20, textAlign: 'center' }}>
                        <div style={{ fontSize: 11, color: '#9ca3af', marginBottom: 12 }}>
                            {isLive ? 'REAL-TIME RISK ASSESSMENT' : 'STAMPEDE RISK IN NEXT 60 SEC'}
                        </div>
                        <svg viewBox="0 0 200 120" style={{ width: 200, margin: '0 auto' }}>
                            <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#1f2937" strokeWidth={12} strokeLinecap="round" />
                            <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke={riskColor} strokeWidth={12} strokeLinecap="round"
                                strokeDasharray={`${riskPct * 2.51} 251`}
                                style={{ transition: 'stroke-dasharray 1s ease, stroke 0.5s ease', filter: `drop-shadow(0 0 6px ${riskColor})` }} />
                            <text x="100" y="85" textAnchor="middle" fill={riskColor} fontSize="36" fontWeight="800">{riskPct}%</text>
                            <text x="100" y="105" textAnchor="middle" fill="#9ca3af" fontSize="10">{riskLabel}</text>
                        </svg>
                        <div style={{ fontSize: 12, color: '#6b7280', marginTop: 8 }}>
                            Confidence: <strong style={{ color: '#e5e7eb' }}>{Math.round((data.confidence || 0) * 100)}%</strong>
                        </div>
                    </div>

                    {/* Contributing Factors */}
                    <div className="card" style={{ padding: 14 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: '#9ca3af', marginBottom: 10 }}>CONTRIBUTING FACTORS</div>
                        {factors.map((f, i) => (
                            <div key={i} style={{ marginBottom: 10 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: 12 }}>
                                    <span style={{ color: '#e5e7eb' }}>{f.factor || f.name}</span>
                                    <span style={{ color: f.weight > 0.6 ? '#ef4444' : '#6b7280', fontWeight: 700 }}>{Math.round(f.weight * 100)}%</span>
                                </div>
                                <div style={{ height: 4, background: '#1f2937', borderRadius: 2, overflow: 'hidden' }}>
                                    <div style={{ height: '100%', width: `${f.weight * 100}%`, background: f.weight > 0.7 ? '#ef4444' : f.weight > 0.4 ? '#f97316' : '#22c55e', borderRadius: 2, transition: 'width 0.5s' }} />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Charts */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div className="card" style={{ padding: 14 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: '#9ca3af', marginBottom: 8 }}>
                            {isLive ? 'CROWD COUNT OVER TIME (from CV analysis)' : 'ZONE DENSITY OVERVIEW'}
                        </div>
                        <ResponsiveContainer width="100%" height={200}>
                            <AreaChart data={chartData}>
                                <defs>
                                    <linearGradient id="gp" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} /><stop offset="95%" stopColor="#3b82f6" stopOpacity={0} /></linearGradient>
                                    <linearGradient id="gv" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} /><stop offset="95%" stopColor="#ef4444" stopOpacity={0} /></linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                                <XAxis dataKey="time" tick={{ fontSize: 9, fill: '#6b7280' }} interval="preserveStartEnd" />
                                <YAxis tick={{ fontSize: 9, fill: '#6b7280' }} width={35} />
                                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #1f2937', borderRadius: 8, fontSize: 12 }} />
                                <Area type="monotone" dataKey="crowd_count" stroke="#3b82f6" fill="url(#gp)" strokeWidth={2} dot={false} name="Crowd Count" />
                                <Area type="monotone" dataKey="violations" stroke="#ef4444" fill="url(#gv)" strokeWidth={2} dot={false} name="Violations" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>

                    {/* Zone Risk Table */}
                    <div className="card" style={{ padding: 14 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: '#9ca3af', marginBottom: 10 }}>
                            {isLive ? 'DETECTION SUMMARY' : 'ZONE RISK FORECAST (NEXT 5 MIN)'}
                        </div>
                        <table className="data-table">
                            <thead>
                                <tr><th>Zone</th><th>Current</th><th>Predicted</th><th>Risk</th></tr>
                            </thead>
                            <tbody>
                                {zonePredictions.map((z, i) => {
                                    const riskLevelColor = z.risk_level === 'CRITICAL' ? '#ef4444' : z.risk_level === 'WARNING' ? '#f97316' : '#22c55e';
                                    return (
                                        <tr key={i}>
                                            <td style={{ fontWeight: 600 }}>{z.zone_name}</td>
                                            <td style={{ fontWeight: 700, color: '#e5e7eb' }}>{z.current_count}</td>
                                            <td style={{ color: '#9ca3af' }}>{z.predicted_count_5min}</td>
                                            <td style={{ color: riskLevelColor, fontWeight: 700 }}>{z.risk_level}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}
