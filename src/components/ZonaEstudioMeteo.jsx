import { useEffect, useState } from 'react';
import {
  MapPin,
  Navigation,
  CloudRain,
  Sun,
  Cloud,
  CloudFog,
  CloudLightning,
  Thermometer,
  Droplets,
  Wind,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  LUGARES_CLASE_RAPIDOS,
  buscarZonasPorNombre,
  obtenerUbicacionActual,
  obtenerMeteoDeZona,
} from '../services/climaZonaService';

function IconoPrincipal({ tipo }) {
  if (tipo === 'tormenta') return <CloudLightning size={20} style={{ color: '#4338ca' }} />;
  if (tipo === 'lluvia') return <CloudRain size={20} style={{ color: '#0284c7' }} />;
  if (tipo === 'niebla') return <CloudFog size={20} style={{ color: '#475569' }} />;
  if (tipo === 'soleado') return <Sun size={20} style={{ color: '#d97706' }} />;
  return <Cloud size={20} style={{ color: '#0369a1' }} />;
}

export function ZonaEstudioMeteo({ zonaSeleccionada, onCambiarZona }) {
  const [busqueda, setBusqueda] = useState('');
  const [resultados, setResultados] = useState([]);
  const [meteo, setMeteo] = useState(null);
  const [cargandoMeteo, setCargandoMeteo] = useState(false);
  const [buscandoLugar, setBuscandoLugar] = useState(false);
  const [detectandoGps, setDetectandoGps] = useState(false);
  const [errorLugar, setErrorLugar] = useState('');

  useEffect(() => {
    if (!zonaSeleccionada?.lat || !zonaSeleccionada?.lon) {
      setMeteo(null);
      return;
    }

    let activo = true;
    setCargandoMeteo(true);
    setErrorLugar('');

    obtenerMeteoDeZona(zonaSeleccionada).then((res) => {
      if (activo) {
        setMeteo(res);
        setCargandoMeteo(false);
      }
    });

    return () => {
      activo = false;
    };
  }, [zonaSeleccionada]);

  const handleBuscar = async (e) => {
    e.preventDefault();
    if (busqueda.trim().length < 2) {
      setErrorLugar('Escribe al menos 2 letras para buscar un lugar.');
      return;
    }
    setErrorLugar('');
    setBuscandoLugar(true);
    try {
      const encontrados = await buscarZonasPorNombre(busqueda);
      setResultados(encontrados);
      if (encontrados.length === 0) {
        setErrorLugar('No encontramos ese lugar, intenta con otro nombre.');
      }
    } finally {
      setBuscandoLugar(false);
    }
  };

  const handleUsarUbicacion = async () => {
    setErrorLugar('');
    setDetectandoGps(true);
    try {
      const lugarActual = await obtenerUbicacionActual();
      onCambiarZona(lugarActual);
      setResultados([]);
    } catch {
      setErrorLugar('No se pudo obtener tu ubicación. Elige un lugar o búscalo.');
    } finally {
      setDetectandoGps(false);
    }
  };

  return (
    <div
      className="rounded-4 p-3 p-md-4"
      style={{
        background: 'linear-gradient(180deg, #f8fbff 0%, #f1f6ff 100%)',
        border: '1px solid #cfe2ff',
      }}
    >
      {/* Encabezado */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="d-flex align-items-center gap-2">
          <span
            className="rounded-3 d-flex align-items-center justify-content-center"
            style={{
              width: '32px',
              height: '32px',
              backgroundColor: '#e0f2fe',
              color: '#0369a1',
            }}
          >
            <MapPin size={16} />
          </span>
          <div>
            <div className="fw-bold" style={{ fontSize: '0.92rem', color: '#0f172a' }}>
              Lugar de clase o estudio
            </div>
            <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
              Selecciona dónde irás para ver lluvia, clima y recomendaciones
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleUsarUbicacion}
          disabled={detectandoGps}
          className="btn btn-sm rounded-pill px-3 py-1.5 d-inline-flex align-items-center gap-1.5 fw-semibold"
          style={{
            backgroundColor: '#ffffff',
            color: '#0369a1',
            border: '1px solid #bae6fd',
            fontSize: '0.78rem',
          }}
        >
          <Navigation size={13} />
          <span>{detectandoGps ? 'Ubicando...' : 'Mi ubicación'}</span>
        </button>
      </div>

      {/* Accesos rápidos a lugares de clase */}
      <div className="d-flex flex-wrap gap-2 mb-3">
        {LUGARES_CLASE_RAPIDOS.map((lugar) => {
          const activa = zonaSeleccionada?.id === lugar.id;
          return (
            <button
              key={lugar.id}
              type="button"
              onClick={() => {
                onCambiarZona(lugar);
                setResultados([]);
              }}
              className="btn btn-sm rounded-pill px-3 py-1.5 fw-semibold"
              style={{
                fontSize: '0.8rem',
                backgroundColor: activa ? '#1d4ed8' : '#ffffff',
                color: activa ? '#ffffff' : '#1e293b',
                border: activa ? '1px solid #1d4ed8' : '1px solid #dbeafe',
              }}
            >
              {lugar.nombre}
            </button>
          );
        })}
      </div>

      {/* Buscador de cualquier municipio o ciudad */}
      <form onSubmit={handleBuscar} className="d-flex gap-2 mb-2">
        <div className="position-relative flex-grow-1">
          <input
            type="text"
            className="form-control form-control-sm rounded-3 ps-3"
            placeholder="Otro lugar de clase (ej. Rayón, Tapilula, Tuxtla...)"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            style={{ height: '38px', borderColor: '#bfdbfe', backgroundColor: '#ffffff' }}
          />
        </div>
        <button
          type="submit"
          disabled={buscandoLugar}
          className="btn btn-sm rounded-3 px-3 d-inline-flex align-items-center gap-1.5 fw-semibold text-nowrap"
          style={{
            height: '38px',
            backgroundColor: '#e0e7ff',
            color: '#3730a3',
            border: '1px solid #c7d2fe',
            fontSize: '0.82rem',
          }}
        >
          <Search size={14} />
          <span>{buscandoLugar ? 'Buscando...' : 'Buscar'}</span>
        </button>
      </form>

      {errorLugar && (
        <div className="small mt-2" style={{ color: '#b45309', fontSize: '0.78rem' }}>
          {errorLugar}
        </div>
      )}

      {resultados.length > 0 && (
        <div className="list-group rounded-3 overflow-hidden shadow-2xs mt-2 mb-3">
          {resultados.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onCambiarZona(item);
                setResultados([]);
                setBusqueda(item.nombre);
              }}
              className="list-group-item list-group-item-action py-2 px-3 d-flex justify-content-between align-items-center"
              style={{ fontSize: '0.82rem' }}
            >
              <span className="fw-medium text-dark">{item.nombre}</span>
              <span className="fw-semibold" style={{ color: '#0284c7', fontSize: '0.75rem' }}>
                Seleccionar
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Panel de clima y lluvia del lugar */}
      {cargandoMeteo && (
        <div
          className="rounded-3 p-3 mt-3 text-center small"
          style={{ backgroundColor: '#ffffff', border: '1px solid #e0f2fe', color: '#64748b' }}
        >
          Consultando el clima y lluvia de {zonaSeleccionada?.nombre}...
        </div>
      )}

      {!cargandoMeteo && meteo && (
        <div
          className="rounded-3 p-3 mt-3 bg-white"
          style={{ border: '1px solid #dbeafe' }}
        >
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-2 mb-3 border-bottom">
            <div className="d-flex align-items-center gap-2.5">
              <div
                className="rounded-3 d-flex align-items-center justify-content-center"
                style={{
                  width: '38px',
                  height: '38px',
                  backgroundColor: meteo.estaLloviendo ? '#e0f2fe' : '#fef9c3',
                }}
              >
                <IconoPrincipal tipo={meteo.tipo} />
              </div>
              <div>
                <div className="fw-bold" style={{ fontSize: '0.92rem', color: '#0f172a' }}>
                  {meteo.zonaNombre}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#475569' }}>
                  {meteo.estado} · {meteo.temperatura}°C (sensación {meteo.sensacion}°C)
                </div>
              </div>
            </div>

            <div className="d-flex align-items-center gap-1.5">
              <span
                className="badge rounded-pill px-2.5 py-1.5 fw-semibold"
                style={{
                  fontSize: '0.74rem',
                  backgroundColor: meteo.estaLloviendo ? '#dbeafe' : '#dcfce7',
                  color: meteo.estaLloviendo ? '#1d4ed8' : '#15803d',
                }}
              >
                {meteo.estaLloviendo ? 'Está lloviendo' : 'Sin lluvia ahorita'}
              </span>
              {meteo.offline && (
                <span className="badge rounded-pill bg-warning text-dark" style={{ fontSize: '0.7rem' }}>
                  Guardado
                </span>
              )}
            </div>
          </div>

          {/* Métricas útiles */}
          <div className="row g-2 mb-3" style={{ fontSize: '0.8rem', color: '#334155' }}>
            <div className="col-6 col-sm-3">
              <div className="p-2 rounded-3 h-100" style={{ backgroundColor: '#f8fafc' }}>
                <div className="d-flex align-items-center gap-1 text-muted mb-0.5" style={{ fontSize: '0.72rem' }}>
                  <Thermometer size={13} /> Temperatura
                </div>
                <div className="fw-bold">{meteo.temperatura}°C</div>
              </div>
            </div>

            <div className="col-6 col-sm-3">
              <div className="p-2 rounded-3 h-100" style={{ backgroundColor: '#f8fafc' }}>
                <div className="d-flex align-items-center gap-1 text-muted mb-0.5" style={{ fontSize: '0.72rem' }}>
                  <CloudRain size={13} /> Lluvia / Prob.
                </div>
                <div className="fw-bold">
                  {meteo.precipitacion} mm · {meteo.probLluvia}%
                </div>
              </div>
            </div>

            <div className="col-6 col-sm-3">
              <div className="p-2 rounded-3 h-100" style={{ backgroundColor: '#f8fafc' }}>
                <div className="d-flex align-items-center gap-1 text-muted mb-0.5" style={{ fontSize: '0.72rem' }}>
                  <Droplets size={13} /> Humedad
                </div>
                <div className="fw-bold">{meteo.humedad}%</div>
              </div>
            </div>

            <div className="col-6 col-sm-3">
              <div className="p-2 rounded-3 h-100" style={{ backgroundColor: '#f8fafc' }}>
                <div className="d-flex align-items-center gap-1 text-muted mb-0.5" style={{ fontSize: '0.72rem' }}>
                  <Wind size={13} /> Viento
                </div>
                <div className="fw-bold">{meteo.viento} km/h</div>
              </div>
            </div>
          </div>

          {/* Sugerencia práctica para tu clase */}
          {meteo.consejo && (
            <div
              className="rounded-3 px-3 py-2 d-flex align-items-center gap-2"
              style={{
                backgroundColor: '#eff6ff',
                color: '#1e3a8a',
                fontSize: '0.8rem',
              }}
            >
              <Sparkles size={15} className="flex-shrink-0" style={{ color: '#2563eb' }} />
              <span>{meteo.consejo}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}