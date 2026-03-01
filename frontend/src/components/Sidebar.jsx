import { useContext } from 'react';
import { NavLink } from 'react-router-dom';
import { AppContext } from '../App';

const NAV_ITEMS = [
    { path: '/', label: 'Dashboard', icon: '📊' },
    { path: '/heatmap', label: 'Heatmap', icon: '🗺️' },
    { path: '/predictions', label: 'Predictions', icon: '🔮' },
    { path: '/alerts', label: 'Alerts', icon: '🚨' },
    { path: '/vulnerability', label: 'Vulnerability', icon: '🛡️' },
    { path: '/evacuation', label: 'Evacuation', icon: '🚪' },
    { path: '/reports', label: 'Reports', icon: '📋' },
    { path: '/settings', label: 'Settings', icon: '⚙️' },
];

const ZONES = [
    { id: 'zone_a', label: 'Zone A — Main Gate' },
    { id: 'zone_b', label: 'Zone B — Central Arena' },
    { id: 'zone_c', label: 'Zone C — Exit North' },
    { id: 'zone_d', label: 'Zone D — Exit South' },
];

const CAMERAS = ['CAM-01', 'CAM-02', 'CAM-03', 'CAM-04'];

export default function Sidebar() {
    const { selectedZone, setSelectedZone, selectedCamera, setSelectedCamera } = useContext(AppContext);

    return (
        <aside className="sidebar">
            <div style={{ padding: '16px 16px 8px', borderBottom: '1px solid #1f2937' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <span style={{ fontSize: 24 }}>⬡</span>
                    <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>CROWDSHIELD</div>
                        <div style={{ fontSize: 10, color: '#6b7280' }}>Surveillance System v2.0</div>
                    </div>
                </div>
            </div>

            <nav style={{ padding: '8px 0', flex: 1 }}>
                <div style={{ padding: '4px 16px', fontSize: 10, color: '#4b5563', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginTop: 8 }}>
                    Navigation
                </div>
                {NAV_ITEMS.map(item => (
                    <NavLink key={item.path} to={item.path} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} end={item.path === '/'}>
                        <span style={{ fontSize: 16, width: 20, textAlign: 'center' }}>{item.icon}</span>
                        <span>{item.label}</span>
                    </NavLink>
                ))}
            </nav>

            <div style={{ borderTop: '1px solid #1f2937', padding: 12 }}>
                <div style={{ fontSize: 10, color: '#4b5563', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
                    Zone
                </div>
                <select
                    value={selectedZone}
                    onChange={e => setSelectedZone(e.target.value)}
                    style={{
                        width: '100%', padding: '6px 8px', borderRadius: 6,
                        background: '#111827', border: '1px solid #1f2937',
                        color: '#e5e7eb', fontSize: 12, cursor: 'pointer',
                    }}
                >
                    {ZONES.map(z => <option key={z.id} value={z.id}>{z.label}</option>)}
                </select>

                <div style={{ fontSize: 10, color: '#4b5563', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8, marginTop: 12 }}>
                    Camera
                </div>
                <select
                    value={selectedCamera}
                    onChange={e => setSelectedCamera(e.target.value)}
                    style={{
                        width: '100%', padding: '6px 8px', borderRadius: 6,
                        background: '#111827', border: '1px solid #1f2937',
                        color: '#e5e7eb', fontSize: 12, cursor: 'pointer',
                    }}
                >
                    {CAMERAS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
            </div>
        </aside>
    );
}
