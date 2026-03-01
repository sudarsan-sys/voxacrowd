import { useContext, useState, useEffect } from 'react';
import { AppContext } from '../App';

export default function Navbar() {
    const { isLive, setIsLive } = useContext(AppContext);
    const [clock, setClock] = useState(new Date());

    useEffect(() => {
        const t = setInterval(() => setClock(new Date()), 1000);
        return () => clearInterval(t);
    }, []);

    return (
        <nav className="navbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 18, fontWeight: 800, letterSpacing: 1, color: '#fff' }}>
                    <span style={{ color: '#ef4444' }}>⬡</span> CROWDSHIELD AI
                </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 13 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#9ca3af' }}>
                    <span style={{ fontFamily: 'monospace', fontSize: 14, color: '#e5e7eb' }}>
                        {clock.toLocaleTimeString('en-IN', { hour12: false })}
                    </span>
                    <span style={{ fontSize: 11 }}>
                        {clock.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className={`live-dot ${isLive ? 'active' : 'active'}`}></span>
                    <span style={{ color: '#22c55e', fontWeight: 600, fontSize: 12 }}>
                        {isLive ? 'LIVE' : 'DEMO'}
                    </span>
                </div>

                <div className="toggle-container" onClick={() => setIsLive(!isLive)}>
                    <span style={{ color: isLive ? '#9ca3af' : '#22c55e' }}>Demo</span>
                    <div className={`toggle ${isLive ? 'active' : ''}`}></div>
                    <span style={{ color: isLive ? '#22c55e' : '#9ca3af' }}>Live</span>
                </div>
            </div>
        </nav>
    );
}
