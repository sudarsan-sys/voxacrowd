import { useState, useEffect } from 'react';
import { getEvacuationRoutes } from '../data/mockData';

const ZONE_NODES = [
    { id: 'zone_a', label: 'Zone A', x: 140, y: 250, r: 45 },
    { id: 'zone_b', label: 'Zone B', x: 350, y: 200, r: 55 },
    { id: 'zone_c', label: 'Zone C', x: 540, y: 100, r: 40 },
    { id: 'zone_d', label: 'Zone D', x: 540, y: 320, r: 40 },
];

const GATE_NODES = [
    { id: 'gate_1', label: 'Gate 1', x: 50, y: 380, r: 28 },
    { id: 'gate_2', label: 'Gate 2', x: 700, y: 200, r: 28 },
    { id: 'gate_3', label: 'Gate 3', x: 650, y: 50, r: 28 },
    { id: 'gate_4', label: 'Gate 4', x: 650, y: 380, r: 28 },
];

const EDGES = [
    { from: 'zone_b', to: 'zone_a' }, { from: 'zone_b', to: 'zone_c' },
    { from: 'zone_b', to: 'zone_d' }, { from: 'zone_a', to: 'gate_1' },
    { from: 'zone_b', to: 'gate_2' }, { from: 'zone_c', to: 'gate_3' },
    { from: 'zone_d', to: 'gate_4' },
];

function getNode(id) {
    return [...ZONE_NODES, ...GATE_NODES].find(n => n.id === id);
}

export default function Evacuation() {
    const [data, setData] = useState(getEvacuationRoutes());

    useEffect(() => {
        const t = setInterval(() => setData(getEvacuationRoutes()), 2000);
        return () => clearInterval(t);
    }, []);

    function routeStatus(fromId, toId) {
        const route = data.routes.find(r => {
            const p = r.path.map(s => s.toLowerCase().replace(/ /g, '_'));
            return p.includes(fromId) && p.includes(toId);
        });
        if (!route) return 'clear';
        return route.status;
    }

    return (
        <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="section-header">
                <div>
                    <h1 className="section-title">Evacuation Planner</h1>
                    <p className="section-sub">Real-time evacuation route optimization</p>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 16 }}>
                {/* Venue Graph */}
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    <svg viewBox="0 0 760 440" style={{ width: '100%', background: 'linear-gradient(135deg, #0a0e1a, #111827)' }}>
                        {/* Edges */}
                        {EDGES.map((e, i) => {
                            const from = getNode(e.from);
                            const to = getNode(e.to);
                            if (!from || !to) return null;
                            const status = routeStatus(e.from, e.to);
                            const color = status === 'blocked' ? '#ef4444' : status === 'recommended' ? '#22c55e' : '#374151';
                            const width = status === 'recommended' ? 4 : status === 'blocked' ? 3 : 2;
                            return (
                                <g key={i}>
                                    <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={color} strokeWidth={width}
                                        strokeDasharray={status === 'blocked' ? '8 4' : 'none'}
                                        style={{ filter: status === 'recommended' ? 'drop-shadow(0 0 4px rgba(34,197,94,0.4))' : 'none' }} />
                                    {status === 'recommended' && (
                                        <polygon points={`${(from.x + to.x) / 2 - 4},${(from.y + to.y) / 2 - 4} ${(from.x + to.x) / 2 + 4},${(from.y + to.y) / 2} ${(from.x + to.x) / 2 - 4},${(from.y + to.y) / 2 + 4}`}
                                            fill="#22c55e" transform={`rotate(${Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI}, ${(from.x + to.x) / 2}, ${(from.y + to.y) / 2})`} />
                                    )}
                                    {status === 'blocked' && (
                                        <text x={(from.x + to.x) / 2} y={(from.y + to.y) / 2 - 10} textAnchor="middle" fill="#ef4444" fontSize="11" fontWeight="700">BLOCKED</text>
                                    )}
                                </g>
                            );
                        })}
                        {/* Zone Nodes */}
                        {ZONE_NODES.map(z => (
                            <g key={z.id}>
                                <circle cx={z.x} cy={z.y} r={z.r} fill="rgba(59,130,246,0.15)" stroke="#3b82f6" strokeWidth={2} />
                                <text x={z.x} y={z.y - 5} textAnchor="middle" fill="#e5e7eb" fontSize="13" fontWeight="700">{z.label}</text>
                                <text x={z.x} y={z.y + 12} textAnchor="middle" fill="#6b7280" fontSize="9">ZONE</text>
                            </g>
                        ))}
                        {/* Gate Nodes */}
                        {GATE_NODES.map((g, i) => {
                            const gate = data.gates[i];
                            const flowPct = gate ? Math.round(gate.current_flow / gate.capacity * 100) : 0;
                            const gateColor = gate?.status === 'blocked' ? '#ef4444' : flowPct > 80 ? '#f97316' : '#22c55e';
                            return (
                                <g key={g.id}>
                                    <rect x={g.x - g.r} y={g.y - g.r} width={g.r * 2} height={g.r * 2} rx={8} fill="rgba(34,197,94,0.1)" stroke={gateColor} strokeWidth={2} />
                                    <text x={g.x} y={g.y - 4} textAnchor="middle" fill="#e5e7eb" fontSize="11" fontWeight="700">{g.label}</text>
                                    <text x={g.x} y={g.y + 10} textAnchor="middle" fill={gateColor} fontSize="9" fontWeight="600">
                                        {gate?.status === 'blocked' ? '🚫 BLOCKED' : `${flowPct}%`}
                                    </text>
                                </g>
                            );
                        })}
                    </svg>
                </div>

                {/* Right panel */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {/* Suggested Actions */}
                    <div className="card" style={{ padding: 14 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: '#9ca3af', marginBottom: 10 }}>SUGGESTED ACTIONS</div>
                        {data.suggested_actions.map((a, i) => (
                            <div key={i} className="slide-in" style={{
                                padding: '10px 12px', marginBottom: 8, borderRadius: 8, fontSize: 12,
                                background: a.priority === 'critical' ? 'rgba(239,68,68,0.1)' : a.priority === 'high' ? 'rgba(249,115,22,0.1)' : 'rgba(34,197,94,0.1)',
                                border: `1px solid ${a.priority === 'critical' ? 'rgba(239,68,68,0.3)' : a.priority === 'high' ? 'rgba(249,115,22,0.3)' : 'rgba(34,197,94,0.3)'}`,
                                color: '#e5e7eb',
                            }}>
                                <span style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: 10, color: a.priority === 'critical' ? '#ef4444' : a.priority === 'high' ? '#f97316' : '#22c55e', marginRight: 6 }}>
                                    {a.priority}:
                                </span>
                                {a.action}
                            </div>
                        ))}
                    </div>

                    {/* Gate Capacity */}
                    <div className="card" style={{ padding: 14 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: '#9ca3af', marginBottom: 10 }}>EXIT GATE CAPACITY</div>
                        {data.gates.map(g => {
                            const pct = Math.round(g.current_flow / g.capacity * 100);
                            const color = g.status === 'blocked' ? '#ef4444' : pct > 80 ? '#f97316' : '#22c55e';
                            return (
                                <div key={g.id} style={{ marginBottom: 10 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                                        <span style={{ color: '#e5e7eb', fontWeight: 600 }}>{g.name}</span>
                                        <span style={{ color }}>{g.status === 'blocked' ? '🚫 BLOCKED' : `${g.current_flow}/${g.capacity}`}</span>
                                    </div>
                                    <div style={{ height: 6, background: '#1f2937', borderRadius: 3, overflow: 'hidden' }}>
                                        <div style={{ height: '100%', width: `${Math.min(100, pct)}%`, background: color, borderRadius: 3, transition: 'width 0.5s' }} />
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Route Status */}
                    <div className="card" style={{ padding: 14 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: '#9ca3af', marginBottom: 10 }}>ROUTE STATUS</div>
                        {data.routes.map((r, i) => {
                            const color = r.status === 'blocked' ? '#ef4444' : r.status === 'recommended' ? '#22c55e' : '#6b7280';
                            return (
                                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid #1f2937', fontSize: 12 }}>
                                    <span style={{ color: '#e5e7eb' }}>{r.path.join(' → ')}</span>
                                    <span className={`badge ${r.status === 'blocked' ? 'badge-emergency' : r.status === 'recommended' ? 'badge-safe' : ''}`} style={{ color, borderColor: color }}>
                                        {r.status}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
