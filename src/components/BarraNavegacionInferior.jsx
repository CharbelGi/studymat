import { NavLink } from 'react-router-dom';
import { Home, CloudSun, MapPin } from 'lucide-react';

const ENLACES_POR_DEFECTO = [
  { to: '/', label: 'Inicio y Panel', icon: Home, end: true },
  { to: '/recursos', label: 'Clima y Reportes', icon: CloudSun, end: false },
  { to: '/ciudades', label: 'Ciudades y Favoritas', icon: MapPin, end: false },
];

export default function BarraNavegacionInferior({ items = ENLACES_POR_DEFECTO }) {
  return (
    <>
      <style>{`
        .sm-bottom-bar {
          height: 64px;
          background: linear-gradient(180deg, #ffffff 0%, #f4f8ff 100%);
          border-top: 1px solid #dbeafe;
          box-shadow: 0 -6px 22px -12px rgba(2, 132, 199, 0.2);
        }
        .sm-bottom-tab {
          height: 44px;
          border-radius: 10px;
          transition: all 0.15s ease;
        }
        .sm-bottom-tab:hover {
          background-color: #f0f9ff;
          color: #0369a1 !important;
        }
      `}</style>

      <nav
        aria-label="Navegación inferior"
        className="sm-bottom-bar fixed-bottom px-2 px-sm-4 d-flex align-items-center"
        style={{ zIndex: 1020 }}
      >
        <div
          className="w-100 mx-auto d-flex justify-content-around align-items-center gap-1 gap-sm-3"
          style={{ maxWidth: '720px' }}
        >
          {items.map((item) => {
            const Icono = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className="sm-bottom-tab text-decoration-none px-2 px-sm-3 d-flex flex-column flex-sm-row align-items-center justify-content-center gap-0.5 gap-sm-2 fw-semibold flex-fill text-nowrap"
                style={({ isActive }) => ({
                  fontSize: '0.84rem',
                  lineHeight: 1.15,
                  color: isActive ? '#1d4ed8' : '#475569',
                  backgroundColor: isActive ? '#e0f2fe' : 'transparent',
                })}
              >
                {Icono && <Icono size={18} className="flex-shrink-0" />}
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </>
  );
}