import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  MapPin,
  Star,
  Trash2,
  Wind,
  Thermometer,
  Sparkles,
  Database,
  Globe,
  Calendar,
  RefreshCw,
  X,
  CheckSquare,
} from 'lucide-react';
import {
  buscarCiudadesPorNombre,
  listarCiudadesGuardadas,
  guardarCiudadFavorita,
  eliminarCiudadFavorita,
  obtenerClimaDeCiudad,
} from '../repositories/ciudadesRepository';

const FONT_VISTA = {
  fontFamily:
    "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  lineHeight: 1.5,
  WebkitFontSmoothing: 'antialiased',
  MozOsxFontSmoothing: 'grayscale',
};

const ETIQUETAS_RAPIDAS = ['Actual', 'Casa', 'Escuela'];
const SUGERENCIAS_RAPIDAS = [
  'Rayón',
  'Tapilula',
  'Chiapa de Corzo',
  'Tuxtla Gutiérrez',
];

function formatearDiaPronostico(fechaISO) {
  if (!fechaISO) return 'Día';
  const partes = String(fechaISO).split('-').map(Number);
  if (partes.length !== 3 || partes.some(Number.isNaN)) return String(fechaISO);

  const [anio, mes, dia] = partes;
  const fecha = new Date(anio, mes - 1, dia);
  if (Number.isNaN(fecha.getTime())) return String(fechaISO);

  const ahora = new Date();
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const diffDias = Math.round(
    (fecha.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDias === 0) return 'Hoy';
  if (diffDias === 1) return 'Mañana';

  return fecha.toLocaleDateString('es-MX', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export default function CiudadesClima() {
  const [busqueda, setBusqueda] = useState('');
  const [etiquetaSeleccionada, setEtiquetaSeleccionada] = useState('Casa');
  const [resultados, setResultados] = useState([]);
  const [buscando, setBuscando] = useState(false);
  const [errorBusqueda, setErrorBusqueda] = useState('');

  const [favoritas, setFavoritas] = useState([]);
  const [ciudadActiva, setCiudadActiva] = useState(null);
  const [climaActual, setClimaActual] = useState(null);
  const [origenClima, setOrigenClima] = useState('api');
  const [cargandoClima, setCargandoClima] = useState(false);

  const cargarClimaCiudad = useCallback(async (ciudad) => {
    if (!ciudad) return;
    setCiudadActiva(ciudad);
    setCargandoClima(true);

    try {
      const { pronostico, origen } = await obtenerClimaDeCiudad(ciudad);
      setClimaActual(pronostico);
      setOrigenClima(origen || 'api');
    } catch {
      setClimaActual(null);
    } finally {
      setCargandoClima(false);
    }
  }, []);

  useEffect(() => {
    let activo = true;

    (async () => {
      const guardadas = await listarCiudadesGuardadas();
      if (!activo) return;
      const listaSegura = Array.isArray(guardadas) ? guardadas : [];
      setFavoritas(listaSegura);

      if (listaSegura.length > 0) {
        cargarClimaCiudad(listaSegura[0]);
      }
    })();

    return () => {
      activo = false;
    };
  }, [cargarClimaCiudad]);

  const ejecutarBusqueda = async (textoConsulta) => {
    const limpio = String(textoConsulta || '').trim();
    setErrorBusqueda('');

    if (!limpio) {
      setResultados([]);
      return;
    }

    setBuscando(true);
    try {
      const encontrados = await buscarCiudadesPorNombre(limpio);
      const listaEncontrada = Array.isArray(encontrados) ? encontrados : [];
      setResultados(listaEncontrada);
      if (listaEncontrada.length === 0) {
        setErrorBusqueda('No encontramos ciudades con ese nombre. Intenta con otra.');
      }
    } catch {
      setErrorBusqueda('No se pudo consultar el buscador. Revisa tu conexión.');
    } finally {
      setBuscando(false);
    }
  };

  const handleBuscar = async (e) => {
    e.preventDefault();
    await ejecutarBusqueda(busqueda);
  };

  const handleLimpiarBusqueda = () => {
    setBusqueda('');
    setResultados([]);
    setErrorBusqueda('');
  };

  const handleAgregarFavorita = async (ciudad) => {
    const actualizadaLista = await guardarCiudadFavorita(
      ciudad,
      etiquetaSeleccionada
    );
    const listaSegura = Array.isArray(actualizadaLista) ? actualizadaLista : favoritas;
    setFavoritas(listaSegura);
    const guardada = listaSegura.find((c) => c.id === ciudad.id) || {
      ...ciudad,
      etiqueta: etiquetaSeleccionada,
    };
    cargarClimaCiudad(guardada);
  };

  const handleEliminarFavorita = async (id) => {
    const restanteRaw = await eliminarCiudadFavorita(id);
    const restante = Array.isArray(restanteRaw) ? restanteRaw : [];
    setFavoritas(restante);

    if (ciudadActiva?.id === id) {
      if (restante.length > 0) {
        cargarClimaCiudad(restante[0]);
      } else {
        setCiudadActiva(null);
        setClimaActual(null);
      }
    }
  };

  const diasSiguientes = Array.isArray(climaActual?.dias)
    ? climaActual.dias.slice(0, 6)
    : [];

  return (
    <div className="d-flex flex-column gap-4 pb-5" style={FONT_VISTA}>
      <style>{`
        .sm-banner-suave {
          background:
            radial-gradient(circle at 88% 20%, rgba(125, 211, 252, 0.42), transparent 48%),
            linear-gradient(110deg, #eef2ff 0%, #e0f2fe 58%, #dbeafe 100%);
          border: 1px solid #dbeafe;
        }
        .sm-campo-suave {
          background-color: #f8fafc !important;
          border: 1px solid #e2e8f0 !important;
          transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
        }
        .sm-campo-suave:focus {
          background-color: #ffffff !important;
          border-color: #6366f1 !important;
          box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.14) !important;
        }
        .sm-ciudad-pill {
          border: 1px solid #e2e8f0;
          background-color: #f8fafc;
          color: #334155;
          transition: all 0.15s ease;
        }
        .sm-ciudad-pill:hover {
          background-color: #f1f5f9;
          border-color: #cbd5e1;
        }
        .sm-ciudad-pill.activa {
          background-color: #4f46e5;
          border-color: #4f46e5;
          color: #ffffff;
          box-shadow: 0 6px 16px -6px rgba(79, 70, 229, 0.45);
        }
        .sm-carrusel-cel {
          display: flex;
          flex-wrap: nowrap;
          gap: 12px;
          overflow-x: auto;
          padding-bottom: 8px;
          scroll-snap-type: x mandatory;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
        }
        .sm-carrusel-cel::-webkit-scrollbar {
          display: none;
        }
        .sm-carrusel-cel-item {
          flex: 0 0 82%;
          max-width: 310px;
          scroll-snap-align: start;
        }
      `}</style>

      {/* Banner superior igual al de Recursos */}
      <div className="sm-banner-suave card border-0 shadow-sm rounded-4 overflow-hidden">
        <div className="card-body p-4 p-md-5">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <div className="d-flex flex-wrap align-items-center gap-2">
              <span
                className="badge rounded-pill px-3 py-1.5 d-inline-flex align-items-center gap-2 fw-semibold"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.88)',
                  color: '#1d4ed8',
                  border: '1px solid #bfdbfe',
                  fontSize: '0.78rem',
                }}
              >
                <Sparkles size={14} className="flex-shrink-0" />
                <span>Open-Meteo Geocoding + IndexedDB</span>
              </span>

              <span
                className="badge rounded-pill px-3 py-1.5 d-inline-flex align-items-center gap-2 fw-semibold"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.82)',
                  color: '#0369a1',
                  border: '1px solid #bae6fd',
                  fontSize: '0.78rem',
                }}
              >
                <MapPin size={13} className="flex-shrink-0" />
                <span>
                  {favoritas.length}{' '}
                  {favoritas.length === 1 ? 'ciudad fijada' : 'ciudades fijadas'}
                </span>
              </span>
            </div>
          </div>

          <h1
            className="fw-bold mb-1"
            style={{ fontSize: '1.65rem', lineHeight: 1.22, color: '#0f172a' }}
          >
            Ciudades y Favoritas
          </h1>
          <p
            className="mb-0"
            style={{ color: '#475569', fontSize: '0.94rem', maxWidth: '680px' }}
          >
            Busca cualquier ciudad, fíjala como Actual, Casa o Escuela y consulta su pronóstico al instante.
          </p>
        </div>
      </div>

      {/* Buscador y ciudades guardadas en dos columnas en escritorio */}
      <div className="row g-4 align-items-stretch">
        <div className="col-12 col-lg-7">
          <div className="card border-0 shadow-sm rounded-4 p-4 h-100 bg-white">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-3 mb-3 border-bottom">
              <div className="d-flex align-items-center gap-2.5">
                <div
                  className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                  style={{
                    width: '34px',
                    height: '34px',
                    backgroundColor: '#e0e7ff',
                    color: '#4338ca',
                  }}
                >
                  <Search size={17} className="flex-shrink-0" />
                </div>
                <div>
                  <h2
                    className="fw-bold text-dark mb-0"
                    style={{ fontSize: '1rem' }}
                  >
                    Buscar nueva ciudad
                  </h2>
                  <span
                    className="text-muted d-block"
                    style={{ fontSize: '0.78rem' }}
                  >
                    Elige una etiqueta y guarda tus lugares frecuentes
                  </span>
                </div>
              </div>
            </div>

            <div className="d-flex flex-wrap align-items-center gap-1.5 mb-3">
              <span
                className="text-muted fw-semibold me-1"
                style={{ fontSize: '0.78rem' }}
              >
                Rápidas:
              </span>
              {SUGERENCIAS_RAPIDAS.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => {
                    setBusqueda(sug);
                    ejecutarBusqueda(sug);
                  }}
                  className="btn btn-sm rounded-pill px-2.5 py-1 fw-semibold border-0"
                  style={{
                    backgroundColor: '#f1f5f9',
                    color: '#334155',
                    fontSize: '0.75rem',
                  }}
                >
                  {sug}
                </button>
              ))}
            </div>

            <form onSubmit={handleBuscar} className="row g-2 align-items-center">
              <div className="col-12 col-sm-6">
                <div className="position-relative">
                  <input
                    type="text"
                    className="form-control sm-campo-suave rounded-3 py-2 pe-5"
                    style={{ fontSize: '0.88rem' }}
                    placeholder="Ej. Guadalajara, Monterrey, CDMX..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                  />
                  {busqueda && (
                    <button
                      type="button"
                      onClick={handleLimpiarBusqueda}
                      aria-label="Limpiar búsqueda"
                      className="btn btn-sm position-absolute top-50 end-0 translate-middle-y me-1 text-muted border-0 bg-transparent p-1"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              </div>

              <div className="col-12 col-sm-6 col-md-3">
                <select
                  className="form-select sm-campo-suave rounded-3 py-2 fw-medium"
                  style={{ fontSize: '0.86rem' }}
                  value={etiquetaSeleccionada}
                  onChange={(e) => setEtiquetaSeleccionada(e.target.value)}
                  aria-label="Etiqueta de ciudad"
                >
                  {ETIQUETAS_RAPIDAS.map((etiq) => (
                    <option key={etiq} value={etiq}>
                      {etiq}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-12 col-md-3 d-grid">
                <button
                  type="submit"
                  disabled={buscando}
                  className="btn btn-primary rounded-3 py-2 fw-semibold d-inline-flex align-items-center justify-content-center gap-2 shadow-sm"
                  style={{
                    backgroundColor: '#4f46e5',
                    borderColor: '#4f46e5',
                    fontSize: '0.88rem',
                  }}
                >
                  <Search size={15} className="flex-shrink-0" />
                  <span>{buscando ? 'Buscando...' : 'Buscar'}</span>
                </button>
              </div>
            </form>

            {errorBusqueda && (
              <div
                className="alert alert-light border rounded-3 text-muted mt-3 mb-0"
                style={{ fontSize: '0.84rem' }}
              >
                {errorBusqueda}
              </div>
            )}

            {resultados.length > 0 && (
              <div className="mt-4 pt-3 border-top">
                <div
                  className="fw-semibold text-muted mb-2"
                  style={{ fontSize: '0.8rem' }}
                >
                  Resultados encontrados
                </div>
                <div className="row g-2">
                  {resultados.map((ciudad) => (
                    <div key={ciudad.id} className="col-12 col-sm-6">
                      <div
                        className="p-3 rounded-3 d-flex justify-content-between align-items-center gap-2 h-100"
                        style={{
                          backgroundColor: '#f8fafc',
                          border: '1px solid #e2e8f0',
                        }}
                      >
                        <div className="min-w-0">
                          <div
                            className="fw-bold text-dark text-truncate"
                            style={{ fontSize: '0.86rem' }}
                          >
                            {ciudad.nombre}
                            {ciudad.region ? `, ${ciudad.region}` : ''}
                          </div>
                          <div
                            className="text-muted"
                            style={{ fontSize: '0.74rem' }}
                          >
                            {ciudad.pais ? `${ciudad.pais} · ` : ''}
                            {Number(ciudad.latitude).toFixed(2)},{' '}
                            {Number(ciudad.longitude).toFixed(2)}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleAgregarFavorita(ciudad)}
                          className="btn btn-sm rounded-3 px-2.5 py-1.5 fw-semibold flex-shrink-0 d-inline-flex align-items-center gap-1 border-0"
                          style={{
                            backgroundColor: '#e0e7ff',
                            color: '#4338ca',
                            fontSize: '0.78rem',
                          }}
                        >
                          <Star size={13} />
                          <span>{etiquetaSeleccionada}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="col-12 col-lg-5">
          <div className="card border-0 shadow-sm rounded-4 p-4 h-100 bg-white d-flex flex-column justify-content-between">
            <div>
              <div className="d-flex justify-content-between align-items-center pb-3 mb-3 border-bottom">
                <div className="d-flex align-items-center gap-2.5">
                  <div
                    className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                    style={{
                      width: '34px',
                      height: '34px',
                      backgroundColor: '#e0e7ff',
                      color: '#4338ca',
                    }}
                  >
                    <MapPin size={17} className="flex-shrink-0" />
                  </div>
                  <h2
                    className="fw-bold text-dark mb-0"
                    style={{ fontSize: '1rem' }}
                  >
                    Mis ciudades guardadas
                  </h2>
                </div>

                <span
                  className="badge rounded-pill px-3 py-1.5 fw-semibold"
                  style={{
                    backgroundColor: '#e0e7ff',
                    color: '#4338ca',
                    fontSize: '0.78rem',
                  }}
                >
                  {favoritas.length}{' '}
                  {favoritas.length === 1 ? 'ciudad' : 'ciudades'}
                </span>
              </div>

              {favoritas.length === 0 ? (
                <div
                  className="text-center py-4 px-3 rounded-4"
                  style={{
                    backgroundColor: '#f8fafc',
                    border: '1px dashed #cbd5e1',
                  }}
                >
                  <div
                    className="fw-semibold text-dark mb-1"
                    style={{ fontSize: '0.88rem' }}
                  >
                    Aún no tienes ciudades fijadas
                  </div>
                  <div
                    className="text-muted"
                    style={{ fontSize: '0.82rem' }}
                  >
                    Busca una ciudad y guárdala para cambiar de pronóstico al instante.
                  </div>
                </div>
              ) : (
                <div className="d-flex flex-wrap gap-2">
                  {favoritas.map((ciudad) => {
                    const activa = ciudadActiva?.id === ciudad.id;
                    return (
                      <div
                        key={ciudad.id}
                        className={`sm-ciudad-pill d-inline-flex align-items-center gap-2 px-3 py-2 rounded-3 ${
                          activa ? 'activa' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => cargarClimaCiudad(ciudad)}
                          className={`btn btn-link p-0 text-decoration-none fw-semibold d-inline-flex align-items-center gap-2 ${
                            activa ? 'text-white' : 'text-dark'
                          }`}
                          style={{ fontSize: '0.84rem' }}
                        >
                          {ciudad.etiqueta && (
                            <span
                              className="badge rounded-pill px-2 py-0.5 fw-semibold"
                              style={
                                activa
                                  ? {
                                      backgroundColor: 'rgba(255,255,255,0.22)',
                                      color: '#fff',
                                      fontSize: '0.7rem',
                                    }
                                  : {
                                      backgroundColor: '#e0e7ff',
                                      color: '#4338ca',
                                      fontSize: '0.7rem',
                                    }
                              }
                            >
                              {ciudad.etiqueta}
                            </span>
                          )}
                          <span>{ciudad.nombre}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleEliminarFavorita(ciudad.id)}
                          className={`btn btn-sm p-0 ms-1 lh-1 border-0 bg-transparent ${
                            activa ? 'text-white-50' : 'text-muted'
                          }`}
                          title="Eliminar ciudad"
                          aria-label={`Eliminar ${ciudad.nombre}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div
              className="mt-4 pt-3"
              style={{ borderTop: '1px solid #f1f5f9' }}
            >
              <Link
                to="/"
                className="btn btn-outline-primary btn-sm rounded-3 py-2 w-100 fw-semibold d-inline-flex align-items-center justify-content-center gap-2 text-decoration-none"
                style={{ fontSize: '0.82rem' }}
              >
                <CheckSquare size={15} className="flex-shrink-0" />
                <span>Volver a mis actividades</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Pronóstico de la ciudad seleccionada */}
      {ciudadActiva && (
        <div className="card border-0 shadow-sm rounded-4 p-4 bg-white">
          {origenClima === 'cache' && climaActual && (
            <div
              className="card border-0 rounded-4 mb-4"
              style={{
                backgroundColor: '#fef3c7',
                borderLeft: '4px solid #d97706',
              }}
            >
              <div className="card-body px-3.5 py-2.5 d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2">
                <div
                  className="d-flex align-items-center gap-2"
                  style={{ color: '#92400e', fontSize: '0.86rem' }}
                >
                  <Database size={16} className="flex-shrink-0" />
                  <span>
                    <strong>Datos guardados:</strong> último pronóstico local de{' '}
                    <strong>{ciudadActiva.nombre}</strong>.
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => cargarClimaCiudad(ciudadActiva)}
                  className="btn btn-sm rounded-3 px-3 py-1 fw-semibold d-inline-flex align-items-center gap-1.5 flex-shrink-0"
                  style={{
                    backgroundColor: '#92400e',
                    color: '#fff',
                    fontSize: '0.8rem',
                  }}
                >
                  <RefreshCw size={13} />
                  <span>Actualizar</span>
                </button>
              </div>
            </div>
          )}

          {cargandoClima ? (
            <div className="d-flex align-items-center gap-3 py-3">
              <div
                className="spinner-border spinner-border-sm text-primary"
                role="status"
              />
              <span className="text-muted fw-medium" style={{ fontSize: '0.88rem' }}>
                Cargando pronóstico de {ciudadActiva.nombre}...
              </span>
            </div>
          ) : climaActual ? (
            <>
              <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-3 pb-3 mb-4 border-bottom">
                <div>
                  <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                    <span
                      className="badge rounded-pill px-3 py-1.5 fw-semibold d-inline-flex align-items-center gap-1.5"
                      style={{
                        backgroundColor:
                          origenClima === 'cache' ? '#fef3c7' : '#e0e7ff',
                        color: origenClima === 'cache' ? '#92400e' : '#4338ca',
                        fontSize: '0.76rem',
                      }}
                    >
                      {origenClima === 'cache' ? (
                        <Database size={12} />
                      ) : (
                        <Globe size={12} />
                      )}
                      <span>
                        {origenClima === 'cache' ? 'Caché local' : 'En vivo'}
                      </span>
                    </span>

                    {ciudadActiva.etiqueta && (
                      <span
                        className="badge rounded-pill px-2.5 py-1 fw-semibold"
                        style={{
                          backgroundColor: '#f1f5f9',
                          color: '#334155',
                          fontSize: '0.74rem',
                        }}
                      >
                        {ciudadActiva.etiqueta}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => cargarClimaCiudad(ciudadActiva)}
                      className="btn btn-sm rounded-pill px-2.5 py-1 fw-semibold d-inline-flex align-items-center gap-1 border-0"
                      style={{
                        backgroundColor: '#f1f5f9',
                        color: '#475569',
                        fontSize: '0.76rem',
                      }}
                    >
                      <RefreshCw size={12} />
                      <span>Actualizar</span>
                    </button>
                  </div>

                  <h2
                    className="fw-bold text-dark mb-1 mt-1"
                    style={{ fontSize: '1.2rem' }}
                  >
                    {ciudadActiva.nombre}
                    {ciudadActiva.region ? `, ${ciudadActiva.region}` : ''}
                  </h2>
                  <div
                    className="fw-bold text-dark lh-1"
                    style={{ fontSize: '2.25rem' }}
                  >
                    {climaActual.temperaturaActual !== null &&
                    climaActual.temperaturaActual !== undefined
                      ? `${climaActual.temperaturaActual}°C`
                      : 'Sin dato'}
                  </div>
                </div>

                <div className="d-flex flex-wrap gap-2">
                  {climaActual.vientoKmh !== null &&
                    climaActual.vientoKmh !== undefined && (
                      <div
                        className="p-3 rounded-4 d-flex align-items-center gap-2.5"
                        style={{
                          backgroundColor: '#f8fafc',
                          border: '1px solid #e2e8f0',
                        }}
                      >
                        <Wind size={18} style={{ color: '#4f46e5' }} />
                        <div>
                          <div
                            className="text-muted"
                            style={{ fontSize: '0.72rem' }}
                          >
                            Viento
                          </div>
                          <div
                            className="fw-bold text-dark"
                            style={{ fontSize: '0.86rem' }}
                          >
                            {climaActual.vientoKmh} km/h
                          </div>
                        </div>
                      </div>
                    )}

                  <div
                    className="p-3 rounded-4 d-flex align-items-center gap-2.5"
                    style={{
                      backgroundColor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <Thermometer size={18} style={{ color: '#4f46e5' }} />
                    <div>
                      <div
                        className="text-muted"
                        style={{ fontSize: '0.72rem' }}
                      >
                        Actual
                      </div>
                      <div
                        className="fw-bold text-dark"
                        style={{ fontSize: '0.86rem' }}
                      >
                        {climaActual.temperaturaActual !== null &&
                        climaActual.temperaturaActual !== undefined
                          ? `${climaActual.temperaturaActual}°C`
                          : '--'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {diasSiguientes.length > 0 && (
                <div>
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <div className="d-flex align-items-center gap-2">
                      <Calendar size={16} style={{ color: '#4f46e5' }} />
                      <h3
                        className="fw-bold text-dark mb-0"
                        style={{ fontSize: '0.96rem' }}
                      >
                        Próximos días · {ciudadActiva.nombre}
                      </h3>
                    </div>
                    <span
                      className="badge rounded-pill px-3 py-1 fw-semibold"
                      style={{
                        backgroundColor: '#e0e7ff',
                        color: '#4338ca',
                        fontSize: '0.76rem',
                      }}
                    >
                      {diasSiguientes.length}{' '}
                      {diasSiguientes.length === 1 ? 'día' : 'días'}
                    </span>
                  </div>

                  {/* Carrusel en celular */}
                  <div
                    className="sm-carrusel-cel d-md-none"
                    role="region"
                    aria-label="Próximos días en celular"
                  >
                    {diasSiguientes.map((dia) => (
                      <div key={dia.fecha} className="sm-carrusel-cel-item">
                        <div
                          className="p-3 rounded-4 h-100"
                          style={{
                            backgroundColor: '#f8fafc',
                            border: '1px solid #e2e8f0',
                          }}
                        >
                          <span
                            className="badge rounded-pill px-2.5 py-1 fw-semibold mb-2 d-inline-block text-capitalize"
                            style={{
                              backgroundColor: '#e0e7ff',
                              color: '#4338ca',
                              fontSize: '0.74rem',
                            }}
                          >
                            {formatearDiaPronostico(dia.fecha)}
                          </span>
                          <div
                            className="text-muted mb-1.5"
                            style={{ fontSize: '0.74rem' }}
                          >
                            {dia.fecha}
                          </div>
                          <div
                            className="fw-bold text-dark"
                            style={{ fontSize: '0.92rem' }}
                          >
                            Máx: {dia.tempMax ?? '--'}°C
                          </div>
                          <div
                            className="text-muted"
                            style={{ fontSize: '0.82rem' }}
                          >
                            Mín: {dia.tempMin ?? '--'}°C
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Cuadrícula en escritorio */}
                  <div className="row row-cols-2 row-cols-md-3 row-cols-lg-6 g-3 d-none d-md-flex">
                    {diasSiguientes.map((dia) => (
                      <div className="col" key={dia.fecha}>
                        <div
                          className="p-3 rounded-4 h-100"
                          style={{
                            backgroundColor: '#f8fafc',
                            border: '1px solid #e2e8f0',
                          }}
                        >
                          <span
                            className="badge rounded-pill px-2.5 py-1 fw-semibold mb-2 d-inline-block text-capitalize"
                            style={{
                              backgroundColor: '#e0e7ff',
                              color: '#4338ca',
                              fontSize: '0.74rem',
                            }}
                          >
                            {formatearDiaPronostico(dia.fecha)}
                          </span>
                          <div
                            className="text-muted mb-1.5"
                            style={{ fontSize: '0.74rem' }}
                          >
                            {dia.fecha}
                          </div>
                          <div
                            className="fw-bold text-dark"
                            style={{ fontSize: '0.92rem' }}
                          >
                            Máx: {dia.tempMax ?? '--'}°C
                          </div>
                          <div
                            className="text-muted"
                            style={{ fontSize: '0.82rem' }}
                          >
                            Mín: {dia.tempMin ?? '--'}°C
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-muted" style={{ fontSize: '0.88rem' }}>
              No hay pronóstico disponible para {ciudadActiva.nombre}.
            </div>
          )}
        </div>
      )}
    </div>
  );
}