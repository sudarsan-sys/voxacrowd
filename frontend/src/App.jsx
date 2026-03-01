import { useState, createContext } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Heatmap from './pages/Heatmap';
import Predictions from './pages/Predictions';
import Alerts from './pages/Alerts';
import Vulnerability from './pages/Vulnerability';
import Evacuation from './pages/Evacuation';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import './index.css';

export const AppContext = createContext();

function App() {
  const [isLive, setIsLive] = useState(false);
  const [selectedZone, setSelectedZone] = useState('zone_b');
  const [selectedCamera, setSelectedCamera] = useState('CAM-01');

  return (
    <AppContext.Provider value={{ isLive, setIsLive, selectedZone, setSelectedZone, selectedCamera, setSelectedCamera }}>
      <BrowserRouter>
        <div className="app-layout">
          <Sidebar />
          <div className="main-area">
            <Navbar />
            <div className="page-content">
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/heatmap" element={<Heatmap />} />
                <Route path="/predictions" element={<Predictions />} />
                <Route path="/alerts" element={<Alerts />} />
                <Route path="/vulnerability" element={<Vulnerability />} />
                <Route path="/evacuation" element={<Evacuation />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/settings" element={<Settings />} />
              </Routes>
            </div>
          </div>
        </div>
      </BrowserRouter>
    </AppContext.Provider>
  );
}

export default App;
