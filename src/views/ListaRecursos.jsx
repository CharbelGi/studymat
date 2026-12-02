import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import {
  CloudSun,
  RefreshCw,
  Database,
  Globe,
  Calendar,
  Sparkles,
  MessageSquare,
  Compass,
  CheckCircle2,
  CloudRain,
  ImagePlus,
  Send,
  CheckSquare,
} from 'lucide-react';
import { auth } from '../config/firebase';
import { useListaRecursos } from '../hooks/useRecursos';
import TarjetaRecurso from '../components/TarjetaRecurso';
import SelectorLugarClima from '../components/SelectorLugarClima';
import { Cargando, ErrorCarga, Vacio } from '../components/Estados';
import {
  crearReporteClima,
  listarReportesClima,
  suscribirReportesClimaFirebase,
} from '../services/reportesClimaService';
import { sincronizarFotosYComentariosConFirebase } from '../services/fotosComentariosIndexedDB';
import {
  obtenerLugarGuardado,
  guardarLugarSeleccionado,
  obtenerMensajeComparacion,
  obtenerPronosticoLugar,
} from '../services/climaLugarService';

const FONT_VISTA = {
  fontFamily:
    "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  lineHeight: 1.5,
  WebkitFontSmoothing: 'antialiased',
  MozOsxFontSmoothing: 'grayscale',
};

function obtenerClaveReporte(item, idx = 0) {
  return String(item?.keyUnica || item?.firestoreId || item?.id || `rep-${idx}`);
}

function obtenerTimestampReporte(item) {
  if (typeof item?.fechaMs === 'number' && !Number.isNaN(item.fechaMs)) {
    return item.fechaMs;
  }
  if (item?.creadoEn?.toMillis) {
    return item.creadoEn.toMillis();
  }
  if (item?.creadoEn) {
    const parsed = Date.parse(item.creadoEn);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

function combinarReportesNubeYLocales(nubeLista = [], localesLista = []) {
  const mapa = new Map();

  for (const item of Array.isArray(nubeLista) ? nubeLista : []) {
    const clave = obtenerClaveReporte(item);
    mapa.set(clave, {
      ...item,
      sincronizado: true,
    });
  }

  for (const localItem of Array.isArray(localesLista) ? localesLista : []) {
    const clave = obtenerClaveReporte(localItem);
    const existente = mapa.get(clave);

    if (!existente) {
      mapa.set(clave, localItem);
    } else {
      mapa.set(clave, {
        ...existente,
        previewLocalUrl: existente.previewLocalUrl || localItem.previewLocalUrl || null,
        idLocal: localItem.id ?? existente.idLocal,
      });
    }
  }

  return Array.from(mapa.values()).sort(
    (a, b) => obtenerTimestampReporte(b) - obtenerTimestampReporte(a)
  );
}

export default function ListaRecursos({ onAviso }) {
  const { cargando, datos, origen, error, reintentar } = useListaRecursos();

  const [lugarSeleccionado, setLugarSeleccionado] = useState(obtenerLugarGuardado);
  const [lugarBusqueda, setLugarBusqueda] = useState('');
  const [datosLugar, setDatosLugar] = useState(null);
  const [cargandoLugar, setCargandoLugar] = useState(false);

  const [estadoClima, setEstadoClima] = useState('mal');
  const [comentario, setComentario] = useState('');
  const [archivoFoto, setArchivoFoto] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [mensajeEstado, setMensajeEstado] = useState(null);
  const [reportesNube, setReportesNube] = useState([]);
  const [reportesLocales, setReportesLocales] = useState([]);
  const [usuarioActual, setUsuarioActual] = useState(() => auth.currentUser);
  const [sinInternetActual, setSinInternetActual] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const formularioReporteRef = useRef(null);
  const textareaComentarioRef = useRef(null);

  const previewSeleccionFoto = useMemo(() => {
    if (!archivoFoto) return null;
    try {
      return URL.createObjectURL(archivoFoto);
    } catch {
      return null;
    }
  }, [archivoFoto]);

  useEffect(() => {
    return () => {
      if (previewSeleccionFoto) {
        URL.revokeObjectURL(previewSeleccionFoto);
      }
    };
  }, [previewSeleccionFoto]);

  const notificar = useCallback(
    (avisoObj) => {
      if (typeof onAviso === 'function') {
        onAviso(avisoObj);
      } else {
        setMensajeEstado({
          tipo:
            avisoObj.tipo === 'exito'
              ? 'success'
              : avisoObj.tipo === 'error'
              ? 'danger'
              : avisoObj.tipo || 'info',
          texto: avisoObj.texto,
        });
      }
    },
    [onAviso]
  );

  const cargarLugar = useCallback(
    async (nombreLugar) => {
      setCargandoLugar(true);
      try {
        const res = await obtenerPronosticoLugar(nombreLugar);
        setLugarSeleccionado(res.nombreResuelto);
        setDatosLugar(res.tarjetas);
        guardarLugarSeleccionado(res.nombreResuelto);
      } catch (err) {
        notificar({
          tipo: 'warning',
          titulo: 'Lugar no encontrado',
          texto: err?.message || 'Mostrando pronóstico disponible por defecto.',
        });
        setDatosLugar(null);
      } finally {
        setCargandoLugar(false);
      }
    },
    [notificar]
  );

  useEffect(() => {
    cargarLugar(lugarSeleccionado);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSeleccionRapida = (nombre) => {
    setLugarBusqueda('');
    cargarLugar(nombre);
  };

  const handleBuscarLugar = (e) => {
    e.preventDefault();
    if (!lugarBusqueda.trim()) return;
    cargarLugar(lugarBusqueda.trim());
  };

  const cargarReportesLocales = useCallback(async () => {
    try {
      const lista = await listarReportesClima();
      setReportesLocales(Array.isArray(lista) ? lista : []);
    } catch {
      // Mantener estado actual si falla lectura local
    }
  }, []);

  useEffect(() => {
    const actualizarRed = () => {
      if (typeof navigator !== 'undefined') {
        setSinInternetActual(!navigator.onLine);
      }
    };

    window.addEventListener('online', actualizarRed);
    window.addEventListener('offline', actualizarRed);

    return () => {
      window.removeEventListener('online', actualizarRed);
      window.removeEventListener('offline', actualizarRed);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUsuarioActual(user);
    });
    return () => unsubscribe();
  }, []);

  // Carga inicial de reportes locales/pendientes
  useEffect(() => {
    let activo = true;

    const inicializarReportes = async () => {
      const lista = await listarReportesClima();
      if (activo) {
        setReportesLocales(Array.isArray(lista) ? lista : []);
      }
    };

    inicializarReportes();

    return () => {
      activo = false;
    };
  }, []);

  // Escucha en tiempo real de todos los reportes/comentarios sin recargar
  useEffect(() => {
    const unsubscribe = suscribirReportesClimaFirebase(
      (docsNube) => {
        setReportesNube(docsNube);
      },
      (err) => {
        console.error('No se pudieron escuchar los reportes en tiempo real:', err);
      }
    );

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    let activo = true;

    const intentarSincronizar = async () => {
      const conectado = typeof navigator !== 'undefined' ? navigator.onLine : true;
      if (!conectado || !auth.currentUser) return;

      const res = await sincronizarFotosYComentariosConFirebase();
      const totalSubidos = res?.sincronizados ?? res?.subidos ?? 0;

      if (totalSubidos > 0 && activo) {
        notificar({
          tipo: 'exito',
          titulo: 'Reportes sincronizados',
          texto: `Se enviaron ${totalSubidos} registro(s) desde IndexedDB a Firestore.`,
        });
      }

      if (activo) {
        await cargarReportesLocales();
      }
    };

    window.addEventListener('online', intentarSincronizar);

    if (usuarioActual && (typeof navigator === 'undefined' || navigator.onLine)) {
      intentarSincronizar();
    }

    return () => {
      activo = false;
      window.removeEventListener('online', intentarSincronizar);
    };
  }, [cargarReportesLocales, usuarioActual, notificar]);

  const reportes = useMemo(
    () => combinarReportesNubeYLocales(reportesNube, reportesLocales),
    [reportesNube, reportesLocales]
  );

  const listaActiva =
    Array.isArray(datosLugar) && datosLugar.length > 0 ? datosLugar : datos;
  const tieneDatos = Array.isArray(listaActiva) && listaActiva.length > 0;

  if ((cargando || cargandoLugar) && !tieneDatos) return <Cargando />;
  if (!tieneDatos && error) return <ErrorCarga mensaje={error.message} onReintentar={reintentar} />;
  if (!tieneDatos) return <Vacio />;

  const hoyISO = new Date().toLocaleDateString('en-CA');
  const climaHoy =
    listaActiva.find((item) => JSON.stringify(item).includes(hoyISO)) || listaActiva[0];
  const otrosDias = listaActiva.filter((item) => item.id !== climaHoy.id);

  const handleAccionCache = async () => {
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
    setSinInternetActual(!online);

    if (!online) {
      notificar({
        tipo: 'warning',
        titulo: 'Sin conexión a internet',
        texto:
          'Sigues viendo los últimos datos guardados. Conéctate a internet para actualizar.',
      });
      return;
    }

    if (typeof reintentar === 'function') {
      await reintentar();
    }
    await cargarLugar(lugarSeleccionado);

    if (auth.currentUser || usuarioActual) {
      await sincronizarFotosYComentariosConFirebase();
    }
    await cargarReportesLocales();

    notificar({
      tipo: 'exito',
      titulo: 'Datos actualizados',
      texto: `Se consultó el pronóstico de ${lugarSeleccionado} y los reportes.`,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!comentario.trim() && !archivoFoto) {
      notificar({
        tipo: 'warning',
        titulo: 'Falta detalle',
        texto: 'Escribe un comentario o adjunta una foto del clima.',
      });
      return;
    }

    const sinConexionAlEnviar = typeof navigator !== 'undefined' && !navigator.onLine;
    const tieneUsuario = Boolean(auth.currentUser || usuarioActual);
    setEnviando(true);

    if (sinConexionAlEnviar && !onAviso) {
      setMensajeEstado({
        tipo: 'info',
        texto: 'Sin internet: guardando en base local (IndexedDB)...',
      });
    }

    const comentarioConLugar = comentario.trim()
      ? `[${lugarSeleccionado}] ${comentario.trim()}`
      : `[${lugarSeleccionado}] Reporte del clima`;

    try {
      const resultado = await crearReporteClima({
        estadoClima,
        comentario: comentarioConLugar,
        archivoFoto,
        usuario: auth.currentUser || usuarioActual,
      });

      setComentario('');
      setArchivoFoto(null);
      e.target.reset();

      if (resultado?.sincronizado) {
        notificar({
          tipo: 'exito',
          titulo: '¡Reporte enviado!',
          texto: `Guardado para ${lugarSeleccionado} y enviado a Firestore.`,
        });
      } else if (!tieneUsuario && sinConexionAlEnviar) {
        notificar({
          tipo: 'warning',
          titulo: 'Guardado sin conexión',
          texto: 'Guardado en local sin internet. Cuando quieras subirlo entra con Google.',
        });
      } else if (!tieneUsuario) {
        notificar({
          tipo: 'warning',
          titulo: 'Guardado en local',
          texto: 'Para enviarlo a la nube requiere acceder con Google. Quedó guardado en tu equipo.',
        });
      } else {
        notificar({
          tipo: 'info',
          titulo: 'Respaldado offline',
          texto: 'Sin conexión: guardado en IndexedDB. Se enviará al volver el internet.',
        });
      }

      await cargarReportesLocales();
    } catch (err) {
      notificar({
        tipo: 'error',
        titulo: 'No se pudo guardar',
        texto: err.message || 'Ocurrió un error al guardar o enviar el reporte.',
      });
    } finally {
      setEnviando(false);
    }
  };

  const haySesionGoogle = Boolean(usuarioActual || auth.currentUser);

  return (
    <div className="d-flex flex-column gap-4" style={FONT_VISTA}>
      <style>{`
        .sm-banner-suave {
          background:
            radial-gradient(circle at 88% 20%, rgba(125, 211, 252, 0.42), transparent 48%),
            linear-gradient(110deg, #eef2ff 0%, #e0f2fe 58%, #dbeafe 100%);
          border: 1px solid #dbeafe;
        }
        .sm-opcion-clima {
          height: 38px;
          transition: all 0.15s ease;
          border: 1px solid #e2e8f0;
          background-color: #ffffff;
          color: #475569;
        }
        .sm-opcion-clima:hover {
          background-color: #f8fafc;
          border-color: #cbd5e1;
          color: #0f172a;
        }
        .sm-opcion-clima.bien-activa {
          background-color: #ecfdf5;
          border-color: #34d399;
          color: #047857;
          box-shadow: 0 2px 8px -4px rgba(16, 185, 129, 0.45);
        }
        .sm-opcion-clima.mal-activa {
          background-color: #fff1f2;
          border-color: #fb7185;
          color: #be123c;
          box-shadow: 0 2px 8px -4px rgba(244, 63, 94, 0.4);
        }
        .sm-campo-reporte {
          background-color: #f8fafc !important;
          border: 1px solid #e2e8f0 !important;
          transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
        }
        .sm-campo-reporte:focus {
          background-color: #ffffff !important;
          border-color: #6366f1 !important;
          box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.14) !important;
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
        .sm-foto-comentario {
          width: 88px;
          height: 68px;
          object-fit: cover;
        }
        @media (min-width: 576px) {
          .sm-foto-comentario {
            width: 116px;
            height: 82px;
          }
        }
      `}</style>

      {/* Banner superior limpio */}
      <div className="sm-banner-suave card border-0 shadow-sm rounded-4 overflow-hidden">
        <div className="card-body p-4 p-md-5">
          <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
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
              <span>Open-Meteo · {lugarSeleccionado}</span>
            </span>

            {origen && (
              <span
                className="badge rounded-pill px-3 py-1.5 d-inline-flex align-items-center gap-2 fw-semibold"
                style={{
                  backgroundColor: origen === 'cache' ? '#fef3c7' : 'rgba(255, 255, 255, 0.82)',
                  color: origen === 'cache' ? '#92400e' : '#0369a1',
                  border: `1px solid ${origen === 'cache' ? '#fde68a' : '#bae6fd'}`,
                  fontSize: '0.78rem',
                }}
              >
                {origen === 'cache' ? (
                  <Database size={13} className="flex-shrink-0" />
                ) : (
                  <Globe size={13} className="flex-shrink-0" />
                )}
                <span>{origen === 'cache' ? 'Caché local' : 'En vivo'}</span>
              </span>
            )}
          </div>

          <h1
            className="fw-bold mb-1"
            style={{ fontSize: '1.65rem', lineHeight: 1.22, color: '#0f172a' }}
          >
            Clima y Reportes Comunitarios
          </h1>
          <p
            className="mb-0"
            style={{ color: '#475569', fontSize: '0.94rem', maxWidth: '680px' }}
          >
            Revisa el pronóstico actual y reporta si coincide o no con el clima que está pasando en este lugar.
          </p>
        </div>
      </div>

      {/* Selector de lugar separado */}
      <SelectorLugarClima
        lugarSeleccionado={lugarSeleccionado}
        lugarBusqueda={lugarBusqueda}
        cargandoLugar={cargandoLugar}
        onCambiarBusqueda={setLugarBusqueda}
        onSeleccionRapida={handleSeleccionRapida}
        onBuscarLugar={handleBuscarLugar}
      />

      {/* Aviso cuando se muestran datos guardados */}
      {origen === 'cache' && (
        <div
          className="card border-0 shadow-sm rounded-4"
          style={{ backgroundColor: '#fef3c7', borderLeft: '4px solid #d97706' }}
        >
          <div className="card-body px-4 py-3 d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-3">
            <div
              className="d-flex align-items-center gap-2.5"
              style={{ color: '#92400e', fontSize: '0.9rem' }}
            >
              <Database size={17} className="flex-shrink-0" />
              <span>
                <strong>Datos guardados:</strong> los últimos que se consultaron.
              </span>
            </div>

            <button
              type="button"
              onClick={handleAccionCache}
              className="btn btn-sm rounded-3 px-3 py-1.5 fw-semibold d-inline-flex align-items-center gap-2 flex-shrink-0"
              style={{ backgroundColor: '#92400e', color: '#fff', fontSize: '0.84rem' }}
            >
              <RefreshCw size={14} className="flex-shrink-0" />
              <span>{sinInternetActual ? 'Reintentar conexión' : 'Actualizar datos'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Clima de hoy + formulario de reporte */}
      <div className="row g-4 align-items-stretch">
        <div className="col-12 col-lg-4 d-flex flex-column">
          <div className="card border-0 shadow-sm rounded-4 p-4 h-100 bg-white d-flex flex-column justify-content-between">
            <div>
              <div className="d-flex justify-content-between align-items-center pb-3 mb-3 border-bottom">
                <div className="d-flex align-items-center gap-2.5">
                  <div
                    className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                    style={{ width: '34px', height: '34px', backgroundColor: '#e0e7ff', color: '#4338ca' }}
                  >
                    <CloudSun size={18} className="flex-shrink-0" />
                  </div>
                  <div className="min-w-0">
                    <span className="fw-bold text-dark d-block" style={{ fontSize: '0.96rem', lineHeight: 1.2 }}>
                      Clima de Hoy
                    </span>
                    <span className="text-muted text-truncate d-block" style={{ fontSize: '0.76rem' }}>
                      {lugarSeleccionado}
                    </span>
                  </div>
                </div>
                <span
                  className="badge rounded-pill px-3 py-1.5 fw-semibold flex-shrink-0"
                  style={{ backgroundColor: '#e0e7ff', color: '#4338ca', fontSize: '0.76rem' }}
                >
                  Actual
                </span>
              </div>

              <TarjetaRecurso recurso={climaHoy} />
            </div>

            <div
              className="mt-3 pt-3 d-flex flex-column gap-2"
              style={{ borderTop: '1px solid #f1f5f9' }}
            >
              <p className="text-muted mb-1" style={{ fontSize: '0.8rem' }}>
                Pronóstico de {lugarSeleccionado}; compáralo con el clima real antes de organizar tus entregas.
              </p>
              <Link
                to="/"
                className="btn btn-outline-primary btn-sm rounded-3 py-2 fw-semibold d-inline-flex align-items-center justify-content-center gap-2 text-decoration-none"
                style={{ fontSize: '0.82rem' }}
              >
                <CheckSquare size={15} className="flex-shrink-0" />
                <span>Volver a mis actividades</span>
              </Link>
            </div>
          </div>
        </div>

        <div ref={formularioReporteRef} className="col-12 col-lg-8">
          <div className="card border-0 shadow-sm rounded-4 p-4 h-100 bg-white">
            <div className="d-flex align-items-start justify-content-between gap-2 mb-3">
              <div>
                <h5 className="fw-bold mb-1 text-dark" style={{ fontSize: '1.12rem' }}>
                  Reportar si coincide con el clima real
                </h5>
                <p className="text-muted mb-0" style={{ fontSize: '0.88rem' }}>
                  Indica si el pronóstico de <strong>{lugarSeleccionado}</strong> coincide con lo que está pasando ahí en este momento.
                </p>
              </div>
            </div>

            <div
              className="p-3 rounded-3 mb-3 d-flex align-items-start gap-3"
              style={{
                backgroundColor: estadoClima === 'bien' ? '#eef2ff' : '#fff1f2',
                border: estadoClima === 'bien' ? '1px solid #c7d2fe' : '1px solid #fecdd3',
                color: estadoClima === 'bien' ? '#3730a3' : '#9f1239',
                fontSize: '0.84rem',
              }}
            >
              <Compass size={17} className="flex-shrink-0 mt-0.5" />
              <div>
                <strong>Comparación con el pronóstico:</strong>{' '}
                {obtenerMensajeComparacion(estadoClima, lugarSeleccionado)}
              </div>
            </div>

            {!haySesionGoogle && !sinInternetActual && (
              <div
                className="alert alert-warning border-0 py-2.5 px-3 rounded-3 mb-3"
                style={{ fontSize: '0.86rem', backgroundColor: '#fef3c7', color: '#92400e' }}
              >
                El comentario para que se envíe requiere acceder con Google. Abre el menú lateral para iniciar sesión.
              </div>
            )}

            {mensajeEstado && (
              <div
                className={`alert alert-${mensajeEstado.tipo} py-2.5 px-3 rounded-3 mb-3`}
                style={{ fontSize: '0.88rem' }}
              >
                {mensajeEstado.texto}
              </div>
            )}

            <form onSubmit={handleSubmit} className="row g-3">
              <div className="col-12 col-md-5">
                <label className="form-label fw-semibold text-dark mb-2" style={{ fontSize: '0.85rem' }}>
                  ¿Coincide con el clima en {lugarSeleccionado}?
                </label>
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <button
                    type="button"
                    className={`sm-opcion-clima rounded-3 px-3 fw-semibold d-inline-flex align-items-center gap-2 text-nowrap ${
                      estadoClima === 'bien' ? 'bien-activa' : ''
                    }`}
                    style={{ fontSize: '0.84rem' }}
                    onClick={() => setEstadoClima('bien')}
                  >
                    <CheckCircle2 size={15} className="flex-shrink-0" />
                    <span>Sí coincide</span>
                  </button>
                  <button
                    type="button"
                    className={`sm-opcion-clima rounded-3 px-3 fw-semibold d-inline-flex align-items-center gap-2 text-nowrap ${
                      estadoClima === 'mal' ? 'mal-activa' : ''
                    }`}
                    style={{ fontSize: '0.84rem' }}
                    onClick={() => setEstadoClima('mal')}
                  >
                    <CloudRain size={15} className="flex-shrink-0" />
                    <span>No coincide</span>
                  </button>
                </div>
              </div>

              <div className="col-12 col-md-7">
                <label
                  htmlFor="foto-reporte-clima"
                  className="form-label fw-semibold text-dark mb-2 d-inline-flex align-items-center gap-2"
                  style={{ fontSize: '0.85rem' }}
                >
                  <ImagePlus size={15} className="flex-shrink-0 text-primary" />
                  <span>Foto del lugar (opcional)</span>
                </label>
                <div className="d-flex align-items-center gap-2.5">
                  <input
                    id="foto-reporte-clima"
                    type="file"
                    accept="image/*"
                    className="form-control sm-campo-reporte rounded-3"
                    style={{ height: '38px', fontSize: '0.84rem', paddingTop: '6px' }}
                    onChange={(e) => setArchivoFoto(e.target.files?.[0] || null)}
                  />
                  {previewSeleccionFoto && (
                    <img
                      src={previewSeleccionFoto}
                      alt="Vista previa"
                      className="rounded-3 border flex-shrink-0"
                      style={{ width: '38px', height: '38px', objectFit: 'cover' }}
                    />
                  )}
                </div>
              </div>

              <div className="col-12">
                <label
                  htmlFor="comentario-reporte-clima"
                  className="form-label fw-semibold text-dark mb-1.5"
                  style={{ fontSize: '0.85rem' }}
                >
                  Comentario
                </label>
                <textarea
                  id="comentario-reporte-clima"
                  ref={textareaComentarioRef}
                  rows="2"
                  className="form-control sm-campo-reporte rounded-3"
                  style={{ fontSize: '0.92rem' }}
                  placeholder={`Ej. Marca soleado al lado en ${lugarSeleccionado}, pero está lloviendo o nublado...`}
                  value={comentario}
                  onChange={(e) => setComentario(e.target.value)}
                />
              </div>

              <div className="col-12 d-flex justify-content-end pt-1">
                <button
                  type="submit"
                  disabled={enviando}
                  className="btn btn-primary px-4 py-2 rounded-3 fw-semibold shadow-sm d-inline-flex align-items-center gap-2"
                  style={{ backgroundColor: '#4f46e5', borderColor: '#4f46e5', fontSize: '0.9rem' }}
                >
                  {enviando ? (
                    <>
                      <span className="spinner-border spinner-border-sm" role="status" />
                      <span>
                        {sinInternetActual ? 'Cargando sin internet...' : 'Cargando...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Send size={15} className="flex-shrink-0" />
                      <span>Guardar y enviar</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Cuadros de pronóstico de los demás días */}
      {otrosDias.length > 0 && (
        <div className="card border-0 shadow-sm rounded-4 p-4 bg-white">
          <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
            <div className="d-flex align-items-center gap-2.5">
              <div
                className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                style={{ width: '34px', height: '34px', backgroundColor: '#e0e7ff', color: '#4338ca' }}
              >
                <Calendar size={17} className="flex-shrink-0" />
              </div>
              <h6 className="fw-bold mb-0 text-dark" style={{ fontSize: '1rem' }}>
                Pronóstico de los demás días · {lugarSeleccionado}
              </h6>
            </div>
            <span
              className="badge rounded-pill px-3 py-1.5 fw-semibold"
              style={{ backgroundColor: '#e0e7ff', color: '#4338ca', fontSize: '0.8rem' }}
            >
              {otrosDias.length} {otrosDias.length === 1 ? 'día' : 'días'}
            </span>
          </div>

          {/* Solo en celular: carrusel deslizable */}
          <div
            className="sm-carrusel-cel d-md-none"
            role="region"
            aria-label="Pronóstico de los demás días en celular"
          >
            {otrosDias.map((recurso) => (
              <div key={recurso.id} className="sm-carrusel-cel-item">
                <div
                  className="h-100 rounded-4 p-3"
                  style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }}
                >
                  <TarjetaRecurso recurso={recurso} />
                </div>
              </div>
            ))}
          </div>

          {/* En web / escritorio: cuadrícula normal */}
          <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-6 g-3 d-none d-md-flex">
            {otrosDias.map((recurso) => (
              <div className="col" key={recurso.id}>
                <div
                  className="h-100 rounded-4 p-3"
                  style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }}
                >
                  <TarjetaRecurso recurso={recurso} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Historial en tiempo real */}
      <div className="card border-0 shadow-sm rounded-4 p-4 bg-white">
        <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
          <div className="d-flex align-items-center gap-2.5">
            <div
              className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
              style={{ width: '34px', height: '34px', backgroundColor: '#e0e7ff', color: '#4338ca' }}
            >
              <MessageSquare size={17} className="flex-shrink-0" />
            </div>
            <h6 className="fw-bold mb-0 text-dark" style={{ fontSize: '1rem' }}>
              Comentarios y fotos de la comunidad
            </h6>
          </div>

          <span
            className="badge rounded-pill px-3 py-1.5 fw-semibold"
            style={{ backgroundColor: '#e0e7ff', color: '#4338ca', fontSize: '0.8rem' }}
          >
            {reportes.length}
          </span>
        </div>

        {reportes.length === 0 ? (
          <div
            className="text-center py-4 text-muted rounded-4"
            style={{ fontSize: '0.9rem', backgroundColor: '#f8fafc', border: '1px dashed #cbd5e1' }}
          >
            Aún no hay registros guardados.
          </div>
        ) : (
          <div className="d-flex flex-column gap-3">
            {reportes.map((rep, idx) => {
              const srcImg = rep.fotoUrl || rep.previewLocalUrl;
              const estaSincronizado = Boolean(rep.sincronizado);
              const estaLeido = Boolean(rep.leido);
              const esMio = Boolean(
                (usuarioActual?.uid && rep.usuarioUid === usuarioActual.uid) ||
                  (usuarioActual?.email && rep.usuarioEmail === usuarioActual.email)
              );
              const esInvitadoSinSesion =
                !estaSincronizado &&
                (!haySesionGoogle || !rep.usuarioEmail || rep.usuarioEmail === 'Invitado');

              return (
                <div
                  key={obtenerClaveReporte(rep, idx)}
                  className="rounded-4 p-3 p-sm-3.5 d-flex justify-content-between align-items-start align-items-sm-center gap-3"
                  style={{
                    backgroundColor: estaSincronizado ? '#f8fafc' : '#fffbeb',
                    border: estaSincronizado ? '1px solid #e2e8f0' : '1px solid #fde68a',
                  }}
                >
                  <div className="flex-grow-1 min-w-0">
                    <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                      <span
                        className={`badge rounded-pill px-3 py-1.5 d-inline-flex align-items-center gap-1.5 ${
                          rep.estadoClima === 'bien' ? 'bg-success' : 'bg-danger'
                        }`}
                        style={{ fontSize: '0.78rem' }}
                      >
                        {rep.estadoClima === 'bien' ? (
                          <CheckCircle2 size={13} className="flex-shrink-0" />
                        ) : (
                          <CloudRain size={13} className="flex-shrink-0" />
                        )}
                        <span>
                          {rep.estadoClima === 'bien' ? 'Sí coincide' : 'No coincide'}
                        </span>
                      </span>

                      <span className="text-muted fw-medium text-truncate" style={{ fontSize: '0.84rem' }}>
                        {rep.usuarioEmail || 'Invitado'}
                      </span>

                      {esMio && (
                        <span
                          className="badge rounded-pill px-2.5 py-1 fw-semibold"
                          style={{
                            backgroundColor: '#e0e7ff',
                            color: '#4338ca',
                            fontSize: '0.72rem',
                          }}
                        >
                          Tú
                        </span>
                      )}
                    </div>

                    <p className="mb-2 text-dark" style={{ fontSize: '0.94rem', wordBreak: 'break-word' }}>
                      {rep.comentario || 'Sin comentario'}
                    </p>

                    <div className="d-flex align-items-center justify-content-between">
                      {!estaSincronizado ? (
                        esInvitadoSinSesion ? (
                          <span className="fw-semibold text-danger" style={{ fontSize: '0.84rem' }}>
                            El comentario para que se envíe requiere acceder con Google.
                          </span>
                        ) : (
                          <span
                            className="d-inline-flex align-items-center gap-2 fw-semibold text-warning-emphasis"
                            style={{ fontSize: '0.84rem' }}
                          >
                            <span
                              className="spinner-border spinner-border-sm text-warning"
                              role="status"
                            />
                            <span>
                              {sinInternetActual
                                ? 'Cargando sin internet...'
                                : 'Cargando...'}
                            </span>
                          </span>
                        )
                      ) : estaLeido ? (
                        <span
                          className="d-inline-flex align-items-center gap-1.5 fw-bold"
                          style={{ color: '#16a34a', fontSize: '0.85rem' }}
                          title="Confirmado"
                        >
                          <span style={{ fontSize: '1.02rem', letterSpacing: '-1px' }}>✓✓</span>
                          <span>Confirmado</span>
                        </span>
                      ) : (
                        <span className="text-muted" style={{ fontSize: '0.82rem' }}>
                          Enviado
                        </span>
                      )}
                    </div>
                  </div>

                  {srcImg && (
                    <img
                      src={srcImg}
                      alt="Foto del reporte"
                      className="sm-foto-comentario rounded-3 border flex-shrink-0"
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}