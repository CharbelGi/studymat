import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Trash2,
  Calendar,
  MapPin,
  BookOpen,
  Sun,
  CloudRain,
  Cloud,
  CloudFog,
  CloudLightning,
  ClipboardList,
  Sparkles,
  BellRing,
} from 'lucide-react';
import { formatearEtiquetaDia } from '../services/climaZonaService';

const LOCAL_ACTIVIDADES_KEY = 'studymate_actividades_local';

export function leerActividadesLocales() {
  try {
    const raw = localStorage.getItem(LOCAL_ACTIVIDADES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function escribirActividadesLocales(lista) {
  try {
    localStorage.setItem(LOCAL_ACTIVIDADES_KEY, JSON.stringify(lista));
  } catch {
    // Ignorar si el navegador restringe localStorage
  }
}

function calcularDiasRestantes(fechaEntregaISO) {
  if (!fechaEntregaISO) return null;
  const partes = fechaEntregaISO.split('-').map(Number);
  if (partes.length !== 3 || partes.some(Number.isNaN)) return null;

  const [anio, mes, dia] = partes;
  const entrega = new Date(anio, mes - 1, dia);
  const ahora = new Date();
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());

  const diffMs = entrega.getTime() - hoy.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

function obtenerEstadoAviso(item) {
  if (item.completada) return null;
  const diasRestantes = calcularDiasRestantes(item.fechaEntrega);
  if (diasRestantes === null) return null;

  const diasAntes = Number.isFinite(Number(item.diasAviso)) ? Number(item.diasAviso) : 1;

  if (diasRestantes < 0) {
    return {
      texto: `Venció hace ${Math.abs(diasRestantes)} ${Math.abs(diasRestantes) === 1 ? 'día' : 'días'}`,
      fondo: '#ffe4e6',
      color: '#be123c',
      borde: '#fecdd3',
    };
  }

  if (diasRestantes <= diasAntes) {
    if (diasRestantes === 0) {
      return {
        texto: 'Aviso: entrega hoy',
        fondo: '#fef3c7',
        color: '#92400e',
        borde: '#fde68a',
      };
    }
    if (diasRestantes === 1) {
      return {
        texto: 'Aviso: vence mañana',
        fondo: '#fef3c7',
        color: '#92400e',
        borde: '#fde68a',
      };
    }
    return {
      texto: `Aviso: faltan ${diasRestantes} días`,
      fondo: '#e0e7ff',
      color: '#3730a3',
      borde: '#c7d2fe',
    };
  }

  return null;
}

function estiloCategoria(cat) {
  if (cat === 'examen') {
    return {
      etiqueta: 'Examen',
      acento: '#e11d48',
      fondoBanner: 'linear-gradient(135deg, #fff1f2 0%, #ffe4e6 100%)',
      fondoBadge: '#ffffff',
      colorBadge: '#be123c',
      bordeBadge: '#fecdd3',
    };
  }
  if (cat === 'practica') {
    return {
      etiqueta: 'Práctica',
      acento: '#0284c7',
      fondoBanner: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
      fondoBadge: '#ffffff',
      colorBadge: '#0369a1',
      bordeBadge: '#bae6fd',
    };
  }
  return {
    etiqueta: 'Tarea',
    acento: '#4f46e5',
    fondoBanner: 'linear-gradient(135deg, #eef2ff 0%, #e0e7ff 100%)',
    fondoBadge: '#ffffff',
    colorBadge: '#4338ca',
    bordeBadge: '#c7d2fe',
  };
}

function IconoClimaMini({ tipo }) {
  if (tipo === 'tormenta') return <CloudLightning size={16} style={{ color: '#4338ca' }} />;
  if (tipo === 'lluvia') return <CloudRain size={16} style={{ color: '#0284c7' }} />;
  if (tipo === 'niebla') return <CloudFog size={16} style={{ color: '#475569' }} />;
  if (tipo === 'soleado') return <Sun size={16} style={{ color: '#d97706' }} />;
  return <Cloud size={16} style={{ color: '#0369a1' }} />;
}

export function ListaActividades({ actividades = [], setActividades }) {
  const [filtro, setFiltro] = useState('todas');

  const listaUnica = useMemo(() => {
    const base = Array.isArray(actividades) ? actividades : [];
    return Array.from(
      new Map(base.filter(Boolean).map((item, idx) => [item.id || `item-${idx}`, item])).values()
    );
  }, [actividades]);

  const conteos = useMemo(() => {
    let tarea = 0;
    let practica = 0;
    let examen = 0;
    let avisosActivos = 0;

    for (const item of listaUnica) {
      const cat = item.categoria || item.tipo || 'tarea';
      if (cat === 'examen') examen += 1;
      else if (cat === 'practica') practica += 1;
      else tarea += 1;

      if (obtenerEstadoAviso(item)) {
        avisosActivos += 1;
      }
    }

    return {
      todas: listaUnica.length,
      tarea,
      practica,
      examen,
      avisosActivos,
    };
  }, [listaUnica]);

  const visibles = useMemo(() => {
    if (filtro === 'todas') return listaUnica;
    return listaUnica.filter((item) => (item.categoria || item.tipo || 'tarea') === filtro);
  }, [listaUnica, filtro]);

  const sincronizarLista = (nuevaLista) => {
    setActividades?.(nuevaLista);
    const localesActuales = leerActividadesLocales();
    const idsEnNueva = new Set(nuevaLista.map((x) => x.id));
    const localesFiltradas = localesActuales.filter((x) => idsEnNueva.has(x.id));

    const mapaLocal = new Map(localesFiltradas.map((x) => [x.id, x]));
    for (const item of nuevaLista) {
      if (String(item.id || '').startsWith('local-')) {
        mapaLocal.set(item.id, item);
      }
    }
    escribirActividadesLocales(Array.from(mapaLocal.values()));
  };

  const handleToggleCompletada = (id) => {
    const actualizada = listaUnica.map((item) =>
      item.id === id ? { ...item, completada: !item.completada } : item
    );
    sincronizarLista(actualizada);
  };

  const handleCambiarDiasAviso = (id, nuevosDias) => {
    const actualizada = listaUnica.map((item) =>
      item.id === id ? { ...item, diasAviso: Number(nuevosDias) } : item
    );
    sincronizarLista(actualizada);
  };

  const handleEliminar = (id) => {
    const filtrada = listaUnica.filter((item) => item.id !== id);
    sincronizarLista(filtrada);
  };

  return (
    <section className="mt-4" aria-label="Lista de actividades">
      <style>{`
        .lista-card-shell {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 20px;
          box-shadow: 0 8px 24px -12px rgba(15, 23, 42, 0.08);
        }
        .lista-filtros-wrap {
          background: #f1f5f9;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          padding: 4px;
        }
        .lista-filtro-btn {
          border: none;
          border-radius: 10px;
          transition: all 0.15s ease;
        }
        .actividad-item-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          overflow: hidden;
          transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
        }
        .actividad-item-card:hover {
          transform: translateY(-2px);
          border-color: #c7d2fe;
          box-shadow: 0 12px 22px -14px rgba(79, 70, 229, 0.25);
        }
      `}</style>

      <div className="lista-card-shell p-3 p-sm-4">
        {/* Cabecera limpia y alineada */}
        <div className="d-flex flex-column flex-xl-row align-items-start align-items-xl-center justify-content-between gap-3 pb-3 mb-4 border-bottom">
          <div className="d-flex align-items-center gap-3">
            <div
              className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
              style={{
                width: '42px',
                height: '42px',
                background: 'linear-gradient(135deg, #eef2ff 0%, #e0e7ff 100%)',
                color: '#4f46e5',
                border: '1px solid #c7d2fe',
              }}
            >
              <ClipboardList size={20} />
            </div>

            <div>
              <div className="d-flex flex-wrap align-items-center gap-2">
                <h5
                  className="fw-bold mb-0 text-nowrap"
                  style={{ color: '#0f172a', fontSize: '1.12rem', letterSpacing: '-0.01em' }}
                >
                  Mis actividades
                </h5>

                {conteos.avisosActivos > 0 && (
                  <span
                    className="badge rounded-pill px-2.5 py-1 fw-semibold d-inline-flex align-items-center gap-1"
                    style={{
                      backgroundColor: '#fef3c7',
                      color: '#92400e',
                      border: '1px solid #fde68a',
                      fontSize: '0.72rem',
                    }}
                  >
                    <BellRing size={12} />
                    <span>
                      {conteos.avisosActivos}{' '}
                      {conteos.avisosActivos === 1 ? 'aviso próximo' : 'avisos próximos'}
                    </span>
                  </span>
                )}
              </div>

              <span
                className="text-nowrap d-inline-block"
                style={{ color: '#64748b', fontSize: '0.82rem' }}
              >
                {conteos.todas === 1
                  ? '1 actividad registrada'
                  : `${conteos.todas} actividades registradas`}
              </span>
            </div>
          </div>

          {/* Barra de filtros integrada */}
          <div className="lista-filtros-wrap d-flex flex-wrap align-items-center gap-1 w-100 w-xl-auto">
            {[
              { id: 'todas', label: 'Todas', count: conteos.todas },
              { id: 'tarea', label: 'Tareas', count: conteos.tarea },
              { id: 'practica', label: 'Prácticas', count: conteos.practica },
              { id: 'examen', label: 'Exámenes', count: conteos.examen },
            ].map((tab) => {
              const activa = filtro === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFiltro(tab.id)}
                  className="btn btn-sm lista-filtro-btn px-3 py-1.5 fw-semibold d-inline-flex align-items-center gap-2 flex-fill flex-sm-grow-0 justify-content-center"
                  style={{
                    fontSize: '0.8rem',
                    backgroundColor: activa ? '#ffffff' : 'transparent',
                    color: activa ? '#4f46e5' : '#475569',
                    boxShadow: activa ? '0 2px 6px rgba(15, 23, 42, 0.08)' : 'none',
                  }}
                >
                  <span className="text-nowrap">{tab.label}</span>
                  <span
                    className="badge rounded-pill px-2 py-0.5 fw-bold"
                    style={{
                      backgroundColor: activa ? '#eef2ff' : '#e2e8f0',
                      color: activa ? '#4f46e5' : '#334155',
                      fontSize: '0.72rem',
                    }}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Estado vacío */}
        {visibles.length === 0 ? (
          <div
            className="rounded-4 p-4 p-sm-5 text-center"
            style={{
              backgroundColor: '#f8faff',
              border: '1px dashed #cbd5e1',
            }}
          >
            <div
              className="rounded-3 d-inline-flex align-items-center justify-content-center mb-2"
              style={{
                width: '42px',
                height: '42px',
                backgroundColor: '#eef2ff',
                color: '#4f46e5',
              }}
            >
              <Sparkles size={20} />
            </div>
            <div className="fw-bold mb-1" style={{ color: '#0f172a', fontSize: '0.96rem' }}>
              No hay actividades en este filtro
            </div>
            <p
              className="mb-0 mx-auto"
              style={{ color: '#64748b', fontSize: '0.84rem', maxWidth: '400px' }}
            >
              Crea una tarea, práctica o examen en el formulario de arriba para verlo aquí.
            </p>
          </div>
        ) : (
          <div className="row g-3">
            {visibles.map((item) => {
              const cat = item.categoria || item.tipo || 'tarea';
              const estilo = estiloCategoria(cat);
              const completada = Boolean(item.completada);
              const fechaTexto = item.fechaEntrega ? formatearEtiquetaDia(item.fechaEntrega) : null;
              const zonaTexto = item.zonaEstudio?.nombre || item.pronosticoZona?.zonaNombre || null;
              const clima = item.pronosticoZona;
              const avisoFecha = obtenerEstadoAviso(item);
              const diasAvisoActual = Number.isFinite(Number(item.diasAviso))
                ? Number(item.diasAviso)
                : 1;

              return (
                <div key={item.id} className="col-12 col-md-6">
                  <div
                    className="actividad-item-card h-100 d-flex flex-column justify-content-between"
                    style={{ opacity: completada ? 0.72 : 1 }}
                  >
                    {/* Cabecera de tarjeta */}
                    <div
                      className="px-3 py-2 d-flex align-items-center justify-content-between gap-2"
                      style={{
                        background: completada ? '#f1f5f9' : estilo.fondoBanner,
                        borderBottom: '1px solid #e2e8f0',
                      }}
                    >
                      <div className="d-flex flex-wrap align-items-center gap-1.5">
                        <span
                          className="badge rounded-pill px-2.5 py-1 fw-bold"
                          style={{
                            backgroundColor: estilo.fondoBadge,
                            color: completada ? '#64748b' : estilo.colorBadge,
                            border: `1px solid ${completada ? '#cbd5e1' : estilo.bordeBadge}`,
                            fontSize: '0.72rem',
                          }}
                        >
                          {estilo.etiqueta}
                        </span>

                        {fechaTexto && (
                          <span
                            className="badge rounded-pill px-2.5 py-1 fw-semibold d-inline-flex align-items-center gap-1"
                            style={{
                              backgroundColor: 'rgba(255, 255, 255, 0.88)',
                              color: '#334155',
                              border: '1px solid #e2e8f0',
                              fontSize: '0.72rem',
                            }}
                          >
                            <Calendar size={12} />
                            <span>{fechaTexto}</span>
                          </span>
                        )}

                        {avisoFecha && (
                          <span
                            className="badge rounded-pill px-2.5 py-1 fw-semibold d-inline-flex align-items-center gap-1"
                            style={{
                              backgroundColor: avisoFecha.fondo,
                              color: avisoFecha.color,
                              border: `1px solid ${avisoFecha.borde}`,
                              fontSize: '0.72rem',
                            }}
                          >
                            <BellRing size={12} />
                            <span>{avisoFecha.texto}</span>
                          </span>
                        )}
                      </div>

                      <div className="d-flex align-items-center gap-1 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleCompletada(item.id)}
                          title={completada ? 'Marcar pendiente' : 'Marcar completada'}
                          className="btn btn-sm rounded-circle border-0 d-inline-flex align-items-center justify-content-center p-0"
                          style={{
                            width: '30px',
                            height: '30px',
                            backgroundColor: completada ? '#dcfce7' : 'rgba(255, 255, 255, 0.92)',
                            color: completada ? '#15803d' : '#475569',
                          }}
                        >
                          {completada ? <CheckCircle2 size={17} /> : <Circle size={17} />}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleEliminar(item.id)}
                          title="Eliminar actividad"
                          className="btn btn-sm rounded-circle border-0 d-inline-flex align-items-center justify-content-center p-0"
                          style={{
                            width: '30px',
                            height: '30px',
                            backgroundColor: 'rgba(255, 255, 255, 0.92)',
                            color: '#dc2626',
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    {/* Contenido principal */}
                    <div className="p-3 d-flex flex-column justify-content-between flex-grow-1 gap-3">
                      <div>
                        <h6
                          className="fw-bold mb-2"
                          style={{
                            color: '#0f172a',
                            fontSize: '1rem',
                            textDecoration: completada ? 'line-through' : 'none',
                          }}
                        >
                          {item.titulo || item.nombre || 'Actividad'}
                        </h6>

                        <div className="d-flex flex-wrap align-items-center gap-2">
                          <span
                            className="d-inline-flex align-items-center gap-1.5 px-2.5 py-1 rounded-3 fw-medium"
                            style={{
                              backgroundColor: '#f8fafc',
                              border: '1px solid #e2e8f0',
                              color: '#334155',
                              fontSize: '0.8rem',
                            }}
                          >
                            <BookOpen size={14} style={{ color: estilo.acento }} />
                            <span>{item.materia || 'General'}</span>
                          </span>

                          {zonaTexto && (
                            <span
                              className="d-inline-flex align-items-center gap-1.5 px-2.5 py-1 rounded-3 fw-medium text-truncate"
                              style={{
                                backgroundColor: '#f8fafc',
                                border: '1px solid #e2e8f0',
                                color: '#334155',
                                fontSize: '0.8rem',
                                maxWidth: '100%',
                              }}
                            >
                              <MapPin size={14} style={{ color: '#0284c7' }} />
                              <span className="text-truncate">{zonaTexto}</span>
                            </span>
                          )}

                          {item.fechaEntrega && !completada && (
                            <label
                              className="d-inline-flex align-items-center gap-1 px-2 py-1 rounded-3"
                              style={{
                                backgroundColor: '#f8fafc',
                                border: '1px solid #e2e8f0',
                                color: '#475569',
                                fontSize: '0.76rem',
                              }}
                            >
                              <BellRing size={13} style={{ color: '#4f46e5' }} />
                              <select
                                aria-label="Días de aviso antes de la entrega"
                                value={diasAvisoActual}
                                onChange={(e) => handleCambiarDiasAviso(item.id, e.target.value)}
                                className="border-0 bg-transparent fw-semibold p-0"
                                style={{ color: '#334155', fontSize: '0.76rem', cursor: 'pointer' }}
                              >
                                <option value={0}>Mismo día</option>
                                <option value={1}>1d antes</option>
                                <option value={2}>2d antes</option>
                                <option value={3}>3d antes</option>
                                <option value={5}>5d antes</option>
                                <option value={7}>7d antes</option>
                              </select>
                            </label>
                          )}
                        </div>
                      </div>

                      {clima?.disponible && (
                        <div
                          className="rounded-3 px-3 py-2 d-flex align-items-center justify-content-between gap-2"
                          style={{
                            backgroundColor: '#f5f7ff',
                            border: '1px solid #e0e7ff',
                            fontSize: '0.78rem',
                            color: '#1e293b',
                          }}
                        >
                          <div className="d-flex align-items-center gap-1.5 min-w-0">
                            <IconoClimaMini tipo={clima.tipo} />
                            <span className="fw-medium text-truncate">{clima.estado}</span>
                          </div>

                          <div className="d-flex align-items-center gap-2 flex-shrink-0 fw-semibold">
                            <span>
                              {clima.tempMax}°/{clima.tempMin}°
                            </span>
                            <span
                              className="badge rounded-pill px-2 py-0.5"
                              style={{
                                backgroundColor: clima.estaLloviendo ? '#dbeafe' : '#dcfce7',
                                color: clima.estaLloviendo ? '#1d4ed8' : '#15803d',
                                fontSize: '0.7rem',
                              }}
                            >
                              {clima.estaLloviendo
                                ? `${clima.precipitacion} mm`
                                : `${clima.probLluvia}% lluvia`}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default ListaActividades;