import { MapPin, Search } from 'lucide-react';
import { LUGARES_RAPIDOS } from '../services/climaLugarService';

export default function SelectorLugarClima({
  lugarSeleccionado,
  lugarBusqueda,
  cargandoLugar,
  onCambiarBusqueda,
  onSeleccionRapida,
  onBuscarLugar,
}) {
  return (
    <div className="card border-0 shadow-sm rounded-4 px-4 py-3 bg-white">
      <div className="d-flex flex-column flex-lg-row justify-content-between align-items-start align-items-lg-center gap-3">
        <div className="d-flex flex-wrap align-items-center gap-2">
          <span
            className="d-inline-flex align-items-center gap-1.5 fw-semibold me-1"
            style={{ fontSize: '0.84rem', color: '#0f172a' }}
          >
            <MapPin size={15} className="flex-shrink-0 text-primary" />
            <span>Lugar:</span>
          </span>

          {LUGARES_RAPIDOS.map((item) => {
            const activo = lugarSeleccionado
              .toLowerCase()
              .startsWith(item.nombre.toLowerCase());
            return (
              <button
                key={item.nombre}
                type="button"
                onClick={() => onSeleccionRapida(item.nombre)}
                className="btn btn-sm rounded-pill px-3 py-1 fw-semibold"
                style={{
                  fontSize: '0.8rem',
                  backgroundColor: activo ? '#4f46e5' : '#f8fafc',
                  color: activo ? '#ffffff' : '#334155',
                  border: activo ? '1px solid #4f46e5' : '1px solid #e2e8f0',
                }}
              >
                {item.nombre}
              </button>
            );
          })}
        </div>

        <form
          onSubmit={onBuscarLugar}
          className="d-flex align-items-center w-100"
          style={{ maxWidth: '300px' }}
        >
          <div className="input-group input-group-sm">
            <input
              type="text"
              className="form-control rounded-start-3"
              style={{
                backgroundColor: '#f8fafc',
                borderColor: '#e2e8f0',
                fontSize: '0.83rem',
              }}
              placeholder="Otro lugar o ciudad..."
              value={lugarBusqueda}
              onChange={(e) => onCambiarBusqueda(e.target.value)}
            />
            <button
              type="submit"
              disabled={cargandoLugar}
              className="btn btn-primary rounded-end-3 px-3 fw-semibold d-inline-flex align-items-center gap-1.5"
              style={{
                backgroundColor: '#4f46e5',
                borderColor: '#4f46e5',
                fontSize: '0.82rem',
              }}
            >
              <Search size={13} className="flex-shrink-0" />
              <span>{cargandoLugar ? 'Buscando...' : 'Ver'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}