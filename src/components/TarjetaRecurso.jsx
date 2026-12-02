import { Link } from 'react-router-dom';
import { Calendar } from 'lucide-react';

function IlustracionClima({ tipo = 'variable' }) {
  const esCalor = tipo === 'calor';

  const fondoCaja = esCalor
    ? 'linear-gradient(120deg, rgba(254, 243, 199, 0.9) 0%, rgba(255, 237, 213, 0.85) 100%)'
    : 'linear-gradient(120deg, rgba(224, 231, 255, 0.7) 0%, rgba(186, 230, 253, 0.7) 100%)';

  const bordeCaja = esCalor ? '1px solid #fed7aa' : '1px solid #dbeafe';

  return (
    <div
      className="rounded-3 mb-2 d-flex align-items-center justify-content-center"
      style={{
        height: '72px',
        background: fondoCaja,
        border: bordeCaja,
      }}
    >
      <svg
        width="74"
        height="54"
        viewBox="0 0 110 76"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {esCalor ? (
          <g>
            <circle cx="55" cy="38" r="16" fill="#f97316" />
            <circle
              cx="55"
              cy="38"
              r="22"
              stroke="#fb923c"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
            <g stroke="#ea580c" strokeWidth="2.4" strokeLinecap="round">
              <line x1="55" y1="6" x2="55" y2="12" />
              <line x1="55" y1="64" x2="55" y2="70" />
              <line x1="23" y1="38" x2="29" y2="38" />
              <line x1="81" y1="38" x2="87" y2="38" />
              <line x1="32" y1="15" x2="36" y2="19" />
              <line x1="74" y1="57" x2="78" y2="61" />
              <line x1="78" y1="15" x2="74" y2="19" />
              <line x1="36" y1="57" x2="32" y2="61" />
            </g>
          </g>
        ) : (
          <>
            {(tipo === 'sol' || tipo === 'variable') && (
              <circle cx="76" cy="24" r="13" fill="#fbbf24" />
            )}
            <path
              d="M34 48H72C79.732 48 86 41.732 86 34C86 26.641 80.324 20.613 73.112 20.044C70.484 12.463 63.307 7 54.85 7C44.279 7 35.714 15.565 35.714 26.136C35.714 26.86 35.755 27.575 35.834 28.278C29.556 29.367 24.75 34.865 24.75 41.5C24.75 45.09 28.89 48 34 48Z"
              fill="#ffffff"
              stroke="#93c5fd"
              strokeWidth="2.4"
            />
            {(tipo === 'lluvia' || tipo === 'tormenta') && (
              <g stroke="#3b82f6" strokeWidth="2.8" strokeLinecap="round">
                <line x1="40" y1="54" x2="36" y2="64" />
                <line x1="53" y1="54" x2="49" y2="66" />
                <line x1="66" y1="54" x2="62" y2="64" />
              </g>
            )}
            {tipo === 'tormenta' && (
              <path
                d="M55 46L48 57H54L50 67L61 54H54L58 46H55Z"
                fill="#f59e0b"
              />
            )}
          </>
        )}
      </svg>
    </div>
  );
}

// Recibe el MODELO: { id, titulo, descripcion, imagen }
export default function TarjetaRecurso({ recurso }) {
  if (!recurso) return null;

  return (
    <Link
      to={`/recursos/${recurso.id}`}
      className="card text-decoration-none border-0 rounded-4 overflow-hidden shadow-none position-relative"
      style={{
        background: 'linear-gradient(145deg, #f8faff 0%, #eff6ff 100%)',
        border: '1px solid #dbeafe',
      }}
    >
      <div className="card-body p-3">
        {recurso.imagen ? (
          <img
            src={recurso.imagen}
            alt={recurso.titulo || 'Pronóstico del clima'}
            className="w-100 rounded-3 mb-2"
            style={{ height: '72px', objectFit: 'cover' }}
            loading="lazy"
          />
        ) : (
          <IlustracionClima tipo={recurso.tipoClima || 'variable'} />
        )}

        <span
          className="badge rounded-pill px-2.5 py-1 mb-2 d-inline-flex align-items-center gap-1.5 fw-semibold"
          style={{
            backgroundColor: '#ffffff',
            color: '#1d4ed8',
            border: '1px solid #bfdbfe',
            fontSize: '0.75rem',
          }}
        >
          <Calendar size={12} className="flex-shrink-0" />
          <span>{recurso.id}</span>
        </span>

        <h2
          className="fw-bold mb-1"
          style={{ fontSize: '1.05rem', lineHeight: 1.25, color: '#0f172a' }}
        >
          {recurso.titulo}
        </h2>

        <p
          className="mb-0"
          style={{ fontSize: '0.84rem', lineHeight: 1.4, color: '#475569' }}
        >
          {recurso.descripcion}
        </p>
      </div>
    </Link>
  );
}