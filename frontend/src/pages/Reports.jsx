import { useState, useEffect, useContext } from 'react';
import { AppContext } from '../App';
import { getReportData, getAlerts } from '../data/mockData';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const BACKEND_URL = 'http://localhost:5000';

export default function Reports() {
    const { isLive } = useContext(AppContext);
    const [report, setReport] = useState(null);
    const [mockReport] = useState(getReportData());
    const [mockAlerts] = useState(getAlerts(20));
    const [loading, setLoading] = useState(false);
    const [downloading, setDownloading] = useState(false);

    // Load real report data from backend
    useEffect(() => {
        if (isLive) {
            setLoading(true);
            fetch(`${BACKEND_URL}/api/reports/generate`)
                .then(r => r.json())
                .then(data => {
                    if (data.source === 'cv_engine') {
                        setReport(data);
                    } else {
                        setReport(null);
                    }
                    setLoading(false);
                })
                .catch(() => setLoading(false));
        } else {
            setReport(null);
        }
    }, [isLive]);

    const handleDownloadPDF = () => {
        setDownloading(true);
        fetch(`${BACKEND_URL}/api/reports/download`)
            .then(r => r.blob())
            .then(blob => {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `CrowdShield_Report_${new Date().toISOString().slice(0, 10)}.pdf`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                setDownloading(false);
            })
            .catch(() => setDownloading(false));
    };

    // Use real data or mock data
    const isReal = isLive && report;
    const summary = isReal ? report.event_summary : mockReport.event_summary;
    const peaks = isReal ? report.peaks : mockReport.peak_density_timestamps;
    const recs = isReal ? report.recommendations : mockReport.recommendations;
    const frameData = isReal ? report.frame_data : [];

    return (
        <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="section-header">
                <div>
                    <h1 className="section-title">Incident Reports</h1>
                    <p className="section-sub">
                        {isReal ? '🔴 Report from real YOLO + DeepSORT analysis' : 'Auto-generated analysis and event reports'}
                    </p>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                    <button
                        className="btn btn-primary"
                        onClick={handleDownloadPDF}
                        disabled={downloading}
                        style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                    >
                        {downloading ? '⏳ Generating...' : '📥 Download PDF'}
                    </button>
                </div>
            </div>

            {isLive && loading && (
                <div style={{ padding: 20, textAlign: 'center', color: '#6b7280' }}>Loading report data from CV engine...</div>
            )}

            {isReal && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 8, fontSize: 12, color: '#22c55e' }}>
                    <span className="live-dot active"></span>
                    <strong>LIVE REPORT</strong> — Generated from {summary.total_frames} frames of YOLO analysis
                    ({summary.video_source} • {summary.fps} FPS)
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 16 }}>
                {/* Report Content */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {/* Summary Cards */}
                    <div className="card" style={{ padding: 20 }}>
                        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16, color: '#e5e7eb' }}>📊 Event Summary</h2>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                            {isReal ? (
                                <>
                                    <div className="stat-card" style={{ padding: 12 }}>
                                        <span className="label" style={{ fontSize: 10 }}>Total Frames</span>
                                        <span className="value" style={{ fontSize: 22 }}>{summary.total_frames}</span>
                                    </div>
                                    <div className="stat-card" style={{ padding: 12 }}>
                                        <span className="label" style={{ fontSize: 10 }}>Peak Crowd</span>
                                        <span className="value" style={{ fontSize: 22, color: '#f97316' }}>{summary.peak_count}</span>
                                    </div>
                                    <div className="stat-card" style={{ padding: 12 }}>
                                        <span className="label" style={{ fontSize: 10 }}>Avg Count</span>
                                        <span className="value" style={{ fontSize: 22 }}>{summary.avg_count}</span>
                                    </div>
                                    <div className="stat-card" style={{ padding: 12 }}>
                                        <span className="label" style={{ fontSize: 10 }}>Total SD Violations</span>
                                        <span className="value" style={{ fontSize: 22, color: '#ef4444' }}>{summary.total_violations}</span>
                                    </div>
                                    <div className="stat-card" style={{ padding: 12 }}>
                                        <span className="label" style={{ fontSize: 10 }}>Abnormal Frames</span>
                                        <span className="value" style={{ fontSize: 22, color: summary.total_abnormal > 0 ? '#ef4444' : '#22c55e' }}>{summary.total_abnormal}</span>
                                    </div>
                                    <div className="stat-card" style={{ padding: 12 }}>
                                        <span className="label" style={{ fontSize: 10 }}>Processing FPS</span>
                                        <span className="value" style={{ fontSize: 22, color: '#3b82f6' }}>{summary.fps}</span>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="stat-card" style={{ padding: 12 }}>
                                        <span className="label" style={{ fontSize: 10 }}>Total Visitors</span>
                                        <span className="value" style={{ fontSize: 22 }}>{summary.total_visitors?.toLocaleString()}</span>
                                    </div>
                                    <div className="stat-card" style={{ padding: 12 }}>
                                        <span className="label" style={{ fontSize: 10 }}>Peak Count</span>
                                        <span className="value" style={{ fontSize: 22, color: '#f97316' }}>{summary.peak_count}</span>
                                    </div>
                                    <div className="stat-card" style={{ padding: 12 }}>
                                        <span className="label" style={{ fontSize: 10 }}>Total Alerts</span>
                                        <span className="value" style={{ fontSize: 22, color: '#ef4444' }}>{summary.total_alerts}</span>
                                    </div>
                                </>
                            )}
                        </div>
                        <div style={{ marginTop: 12, padding: 10, background: '#0a0e1a', borderRadius: 8, fontSize: 12, color: '#9ca3af' }}>
                            <strong style={{ color: '#e5e7eb' }}>Duration:</strong> {summary.start_time ? new Date(summary.start_time).toLocaleTimeString() : 'N/A'} — {summary.end_time ? new Date(summary.end_time).toLocaleTimeString() : 'N/A'}
                            {isReal && (
                                <>
                                    &nbsp;|&nbsp;
                                    <strong style={{ color: '#e5e7eb' }}>Source:</strong> {summary.video_source}
                                    &nbsp;|&nbsp;
                                    <strong style={{ color: '#e5e7eb' }}>Peak at Frame:</strong> <span style={{ color: '#f97316' }}>#{summary.peak_frame}</span>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Crowd Count Chart — only in Live mode with real data */}
                    {isReal && frameData.length > 0 && (
                        <div className="card" style={{ padding: 14 }}>
                            <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 12, color: '#e5e7eb' }}>📈 Crowd Count Over Time <span style={{ color: '#22c55e', fontSize: 11, fontWeight: 400 }}>(from CV analysis)</span></h3>
                            <ResponsiveContainer width="100%" height={180}>
                                <AreaChart data={frameData}>
                                    <defs>
                                        <linearGradient id="rg1" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} /><stop offset="95%" stopColor="#3b82f6" stopOpacity={0} /></linearGradient>
                                        <linearGradient id="rg2" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} /><stop offset="95%" stopColor="#ef4444" stopOpacity={0} /></linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                                    <XAxis dataKey="frame" tick={{ fontSize: 9, fill: '#6b7280' }} interval="preserveStartEnd" />
                                    <YAxis tick={{ fontSize: 9, fill: '#6b7280' }} width={30} />
                                    <Tooltip contentStyle={{ background: '#111827', border: '1px solid #1f2937', borderRadius: 8, fontSize: 12 }} />
                                    <Area type="monotone" dataKey="crowd_count" stroke="#3b82f6" fill="url(#rg1)" strokeWidth={2} dot={false} name="Crowd" />
                                    <Area type="monotone" dataKey="violations" stroke="#ef4444" fill="url(#rg2)" strokeWidth={2} dot={false} name="Violations" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    )}

                    {/* Peak Density Table */}
                    <div className="card" style={{ padding: 14 }}>
                        <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 12, color: '#e5e7eb' }}>
                            ⏱ {isReal ? 'Peak Density Frames' : 'Peak Density Timestamps'}
                        </h3>
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>{isReal ? 'Frame' : 'Time'}</th>
                                    <th>Count</th>
                                    <th>{isReal ? 'Violations' : 'Zone'}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {isReal ? (
                                    peaks.map((p, i) => (
                                        <tr key={i}>
                                            <td style={{ fontFamily: 'monospace' }}>#{p.frame}</td>
                                            <td style={{ fontWeight: 700, color: p.count > 7 ? '#ef4444' : '#eab308' }}>{p.count}</td>
                                            <td style={{ color: p.violations > 0 ? '#f97316' : '#22c55e' }}>{p.violations} violations</td>
                                        </tr>
                                    ))
                                ) : (
                                    (peaks || []).map((p, i) => (
                                        <tr key={i}>
                                            <td style={{ fontFamily: 'monospace' }}>{new Date(p.time).toLocaleTimeString()}</td>
                                            <td style={{ fontWeight: 700, color: p.count > 400 ? '#ef4444' : '#eab308' }}>{p.count}</td>
                                            <td>{p.zone}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Recommendations */}
                    <div className="card" style={{ padding: 14 }}>
                        <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 12, color: '#e5e7eb' }}>
                            💡 {isReal ? 'AI-Generated Recommendations' : 'Recommendations for Next Event'}
                        </h3>
                        {(recs || []).map((r, i) => (
                            <div key={i} style={{ display: 'flex', gap: 10, padding: '8px 0', borderBottom: '1px solid #1f2937', fontSize: 13, color: '#e5e7eb' }}>
                                <span style={{ color: '#3b82f6', fontWeight: 700, flexShrink: 0 }}>{i + 1}.</span>
                                <span>{r}</span>
                            </div>
                        ))}
                    </div>

                    {/* Alert History — demo mode only */}
                    {!isReal && (
                        <div className="card" style={{ padding: 14 }}>
                            <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 12, color: '#e5e7eb' }}>🚨 Alert History (Recent)</h3>
                            <table className="data-table">
                                <thead>
                                    <tr><th>Time</th><th>Zone</th><th>Type</th><th>Severity</th></tr>
                                </thead>
                                <tbody>
                                    {(mockAlerts.alerts || []).slice(0, 10).map((a, i) => (
                                        <tr key={i}>
                                            <td style={{ fontFamily: 'monospace', fontSize: 11 }}>{new Date(a.timestamp).toLocaleTimeString()}</td>
                                            <td>{a.zone_name?.split(' - ')[0]}</td>
                                            <td style={{ textTransform: 'capitalize' }}>{a.type?.replace('_', ' ')}</td>
                                            <td><span className={`badge badge-${a.severity}`}>{a.severity}</span></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Right Sidebar */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {isReal && (
                        <div className="card" style={{ padding: 14 }}>
                            <div style={{ fontSize: 12, fontWeight: 600, color: '#9ca3af', marginBottom: 10 }}>ANALYSIS METADATA</div>
                            {[
                                { label: 'Source', value: summary.video_source, color: '#3b82f6' },
                                { label: 'FPS', value: summary.fps, color: '#22c55e' },
                                { label: 'Frames', value: summary.total_frames, color: '#e5e7eb' },
                                { label: 'Peak', value: summary.peak_count, color: '#f97316' },
                                { label: 'Violations', value: summary.total_violations, color: '#ef4444' },
                                { label: 'Abnormal', value: summary.total_abnormal, color: summary.total_abnormal > 0 ? '#ef4444' : '#22c55e' },
                            ].map(m => (
                                <div key={m.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #1f2937', fontSize: 12 }}>
                                    <span style={{ color: '#9ca3af' }}>{m.label}</span>
                                    <span style={{ color: m.color, fontWeight: 700 }}>{m.value}</span>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="card" style={{ padding: 16, textAlign: 'center' }}>
                        <div style={{ fontSize: 48, marginBottom: 8 }}>📄</div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: '#e5e7eb', marginBottom: 4 }}>Generate PDF Report</div>
                        <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 12 }}>
                            {isReal
                                ? `Includes ${summary.total_frames} frames of analysis, peak data, and recommendations`
                                : 'Includes all analytics, heatmaps, and recommendations'}
                        </div>
                        <button
                            className="btn btn-primary"
                            style={{ width: '100%', justifyContent: 'center' }}
                            onClick={handleDownloadPDF}
                            disabled={downloading}
                        >
                            {downloading ? '⏳ Generating PDF...' : '📥 Download Report'}
                        </button>
                    </div>

                    {!isReal && (
                        <div className="card" style={{ padding: 14 }}>
                            <div style={{ fontSize: 12, fontWeight: 600, color: '#9ca3af', marginBottom: 12 }}>HISTORICAL EVENTS</div>
                            {[
                                { id: 'RPT-001', date: '27 Feb 2026', event: 'Evening Concert', alerts: 12, risk: 'Medium' },
                                { id: 'RPT-002', date: '26 Feb 2026', event: 'Political Rally', alerts: 28, risk: 'High' },
                                { id: 'RPT-003', date: '25 Feb 2026', event: 'Religious Festival', alerts: 45, risk: 'Critical' },
                            ].map(r => (
                                <div key={r.id} className="alert-item" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4, borderLeft: `3px solid ${r.risk === 'Critical' ? '#ef4444' : r.risk === 'High' ? '#f97316' : '#eab308'}`, paddingLeft: 12 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                                        <span style={{ fontSize: 13, fontWeight: 600, color: '#e5e7eb' }}>{r.event}</span>
                                        <span className={`badge ${r.risk === 'Critical' ? 'badge-critical' : r.risk === 'High' ? 'badge-high' : 'badge-warning'}`}>{r.risk}</span>
                                    </div>
                                    <div style={{ fontSize: 11, color: '#6b7280' }}>{r.date} | {r.alerts} alerts | {r.id}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
