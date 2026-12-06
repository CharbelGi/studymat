import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  LogOut,
  LogIn,
  Download,
  Wifi,
  WifiOff,
  Sun,
} from 'lucide-react';

const FONT_BASE = {
  fontFamily:
    "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  WebkitFontSmoothing: 'antialiased',
  MozOsxFontSmoothing: 'grayscale',
};

export function Header({
  onLoginGoogle,
  onLogout,
  isAuthenticated = false,
  username = 'Invitado',
  userRole = 'Estudiante',
  cargandoAuth = false,
}) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      alert(
        'Para instalar la app: abre el menú de tu navegador (⋮) y selecciona "Instalar aplicación" o "Agregar a pantalla de inicio".'
      );
      return;
    }

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const userInitial = userName ? userName.charAt(0).toUpperCase() : 'I';

  const handleAuthAction = async () => {
    if (isAuthenticated) {
      if (onLogout) await onLogout();
    } else if (onLoginGoogle) {
      await onLoginGoogle();
    }
  };

  return (
    <>
      <style>{`
        .sm-weather-header {
          background:
            radial-gradient(circle at 82% 0%, rgba(125, 211, 252, 0.24), transparent 45%),
            linear-gradient(180deg, #ffffff 0%, #f4f8ff 100%);
          border-bottom: 1px solid #dbeafe;
          box-shadow: 0 6px 22px -12px rgba(2, 132, 199, 0.22);
        }
        .sm-sky-strip {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 3px;
          background: linear-gradient(90deg, #0284c7 0%, #38bdf8 48%, #4f46e5 100%);
        }
        .sm-install-pill {
          height: 34px;
          background-color: #eff6ff;
          color: #1d4ed8;
          border: 1px solid #bfdbfe;
          transition: all 0.15s ease;
        }
        .sm-install-pill:hover {
          background-color: #dbeafe;
          border-color: #93c5fd;
          color: #1e40af;
        }
      `}</style>

      <header
        className="sm-weather-header fixed-top w-100 d-flex align-items-center justify-content-between gap-2 px-2 px-sm-3 px-md-4"
        style={{ height: '64px', zIndex: 1030, ...FONT_BASE }}
      >
        <div className="sm-sky-strip" />

        <div className="d-flex align-items-center gap-2 gap-sm-3 flex-shrink-0">
          <Link
            to="/"
            className="d-flex align-items-center text-decoration-none"
            style={{ columnGap: '10px' }}
          >
            <div
              className="rounded-3 d-flex align-items-center justify-content-center shadow-sm flex-shrink-0"
              style={{
                width: '34px',
                height: '34px',
                background: 'linear-gradient(135deg, #2563eb 0%, #4338ca 100%)',
                color: '#ffffff',
              }}
            >
              <GraduationCap size={18} />
            </div>

            <div style={{ lineHeight: 1.18 }}>
              <span
                className="fw-bold d-block text-nowrap"
                style={{ fontSize: '1.05rem', letterSpacing: '-0.02em', color: '#0f172a' }}
              >
                StudyMate
              </span>
              <span
                className="d-none d-md-inline-flex align-items-center gap-1 fw-semibold text-nowrap"
                style={{ fontSize: '0.68rem', color: '#0284c7' }}
              >
                Tareas y Estudio
              </span>
            </div>
          </Link>
        </div>

        <div className="d-flex align-items-center gap-1.5 gap-sm-2 flex-shrink-0">
          <div
            className="d-inline-flex align-items-center justify-content-center gap-1 px-2 px-sm-2.5 rounded-pill fw-semibold flex-shrink-0 text-nowrap"
            style={{
              height: '32px',
              fontSize: '0.75rem',
              lineHeight: 1.2,
              backgroundColor: isOnline ? '#dcfce7' : '#fee2e2',
              color: isOnline ? '#15803d' : '#b91c1c',
              border: `1px solid ${isOnline ? '#86efac' : '#fca5a5'}`,
            }}
            title={isOnline ? 'Conectado a internet' : 'Sin conexión a internet'}
          >
            {isOnline ? (
              <Wifi size={13} className="flex-shrink-0" />
            ) : (
              <WifiOff size={13} className="flex-shrink-0" />
            )}
            <span>{isOnline ? 'En línea' : 'Sin conexión'}</span>
          </div>

          <button
            type="button"
            onClick={handleInstallClick}
            className="sm-install-pill btn btn-sm rounded-3 px-2 px-sm-3 d-inline-flex align-items-center justify-content-center gap-1.5 fw-semibold flex-shrink-0 text-nowrap"
            style={{ fontSize: '0.78rem' }}
            title="Instalar aplicación"
          >
            <Download size={14} className="flex-shrink-0" />
            <span className="d-none d-md-inline">Instalar</span>
          </button>

          <div
            className="d-flex align-items-center gap-1.5 gap-sm-2 ps-1.5 ps-sm-2 flex-shrink-0"
            style={{ height: '34px', borderLeft: '1px solid #dbeafe' }}
          >
            <div
              className="rounded-3 d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
              style={{
                width: '32px',
                height: '32px',
                background: 'linear-gradient(135deg, #e0f2fe 0%, #e0e7ff 100%)',
                color: '#0369a1',
                border: '1px solid #bae6fd',
                fontSize: '0.82rem',
              }}
            >
              {userInitial}
            </div>

            <div className="d-none d-lg-block" style={{ lineHeight: 1.2, maxWidth: '140px' }}>
              <div
                className="fw-semibold text-truncate"
                style={{ fontSize: '0.82rem', color: '#0f172a' }}
                title={userName}
              >
                {userName}
              </div>
              <div
                className="d-flex align-items-center gap-1 text-truncate"
                style={{ fontSize: '0.7rem', color: '#64748b' }}
              >
                <Sun size={10} className="flex-shrink-0" style={{ color: '#f59e0b' }} />
                <span className="text-truncate">
                  {isAuthenticated ? userRole : 'Invitado'}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={cargandoAuth}
              onClick={handleAuthAction}
              className={`btn btn-sm rounded-3 px-2 px-sm-2.5 py-1.5 fw-semibold d-inline-flex align-items-center gap-1 text-nowrap ${
                isAuthenticated ? 'btn-outline-danger' : 'btn-primary text-white'
              }`}
              style={{
                fontSize: '0.76rem',
                ...(!isAuthenticated
                  ? {
                      background: 'linear-gradient(135deg, #0284c7 0%, #4338ca 100%)',
                      border: 'none',
                    }
                  : {}),
              }}
            >
              {isAuthenticated ? (
                <>
                  <LogOut size={13} className="flex-shrink-0" />
                  <span className="d-none d-sm-inline">Salir</span>
                </>
              ) : (
                <>
                  <LogIn size={13} className="flex-shrink-0" />
                  <span className="d-none d-sm-inline">
                    {cargandoAuth ? 'Entrando...' : 'Iniciar sesión'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Espaciador de 64px para que la barra fija no tape el inicio del contenido */}
      <div style={{ height: '64px' }} aria-hidden="true" />
    </>
  );
}