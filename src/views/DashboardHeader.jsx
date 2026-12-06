import { BookOpen, CloudSun } from 'lucide-react';

const FONT_STACK = {
  fontFamily:
    "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  lineHeight: 1.5,
  WebkitFontSmoothing: 'antialiased',
  MozOsxFontSmoothing: 'grayscale',
};

export const DashboardHeaderSkeleton = () => (
  <div className="w-100 placeholder-glow" style={FONT_STACK}>
    <div
      className="rounded-4 p-4 p-md-5 mb-3 bg-white border"
      style={{ minHeight: '155px', borderColor: '#e2e8f0' }}
    >
      <span className="placeholder rounded-pill col-3 mb-3 d-block" style={{ height: '22px' }} />
      <span className="placeholder col-6 mb-2 d-block" style={{ height: '30px' }} />
      <span className="placeholder col-5 d-block" style={{ height: '18px' }} />
    </div>
  </div>
);

export const DashboardHeader = ({
  userName = 'Fernando',
  urgentCount = 0,
}) => {
  const nombreCorto = userName?.includes('@')
    ? userName.split('@')[0]
    : userName || 'Fernando';

  return (
    <div className="w-100 d-flex flex-column gap-3" style={FONT_STACK}>
      <style>{`
        .study-weather-banner {
          background:
            radial-gradient(circle at 88% 20%, rgba(125, 211, 252, 0.38), transparent 42%),
            radial-gradient(circle at 15% 85%, rgba(199, 210, 254, 0.45), transparent 45%),
            linear-gradient(135deg, #f8faff 0%, #eef2ff 55%, #e0f2fe 100%);
          border: 1px solid #dbeafe;
          box-shadow: 0 10px 25px -12px rgba(30, 58, 138, 0.14);
        }
      `}</style>

      <section className="study-weather-banner rounded-4 p-4 p-md-5 d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-4">
        <div>
          <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
            <span
              className="badge rounded-pill px-3 py-1.5 fw-semibold d-inline-flex align-items-center gap-1.5"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.85)',
                color: '#1e3a8a',
                border: '1px solid #bfdbfe',
                fontSize: '0.76rem',
              }}
            >
              <CloudSun size={14} className="text-primary" />
              <span>Día fresco · Modo estudio</span>
            </span>

            <span
              className="badge rounded-pill px-3 py-1.5 fw-semibold d-inline-flex align-items-center gap-1.5"
              style={{
                backgroundColor: urgentCount > 0 ? '#fef3c7' : 'rgba(255, 255, 255, 0.75)',
                color: urgentCount > 0 ? '#92400e' : '#475569',
                fontSize: '0.76rem',
              }}
            >
              <BookOpen size={13} />
              <span>{urgentCount} pendientes urgentes</span>
            </span>
          </div>

          <h1
            className="fw-bold mb-1"
            style={{
              color: '#0f172a',
              fontSize: 'clamp(1.45rem, 2.4vw, 1.85rem)',
              letterSpacing: '-0.02em',
            }}
          >
            ¡Hola, {nombreCorto}!
          </h1>

          <p className="mb-0" style={{ color: '#475569', fontSize: '0.94rem' }}>
            Buen momento para avanzar en tus tareas, exámenes y prácticas con calma.
          </p>
        </div>
      </section>
    </div>
  );
};