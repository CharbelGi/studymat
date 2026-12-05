import { useState, useEffect, useCallback } from 'react';
import { Bell, X, Sparkles, Calendar, BookOpen } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

const NOTIF_MOSTRADAS_KEY = 'studymate_notifs_lap_mostradas';

function describirTiempo(diasRestantes) {
  if (diasRestantes < 0) {
    const atraso = Math.abs(diasRestantes);
    return atraso === 1 ? 'Venció ayer' : `Venció hace ${atraso} días`;
  }
  if (diasRestantes === 0) return 'Se entrega hoy';
  if (diasRestantes === 1) return 'Se entrega mañana';
  return `Faltan ${diasRestantes} días`;
}

function leerMostradasHoy() {
  try {
    const raw = sessionStorage.getItem(NOTIF_MOSTRADAS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function guardarMostradasHoy(setIds) {
  try {
    sessionStorage.setItem(NOTIF_MOSTRADAS_KEY, JSON.stringify(Array.from(setIds)));
  } catch {
    // Ignorar si el navegador restringe storage
  }
}

export default function NotificationFloating({ pendingUrgentCount = 0, avisos = [] }) {
  const [mostrarPanel, setMostrarPanel] = useState(false);
  const [actualizando, setActualizando] = useState(false);
  const [permisoLap, setPermisoLap] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'denied'
  );

  const {
    needRefresh: [hayVersionNueva],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    if (hayVersionNueva) {
      setMostrarPanel(true);
    }
  }, [hayVersionNueva]);

  const pedirPermisoAlEntrar = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'default') {
      setPermisoLap(Notification.permission);
      return;
    }

    try {
      const resultado = await Notification.requestPermission();
      setPermisoLap(resultado);
    } catch {
      // Si el navegador exige gesto del usuario, se intentará en la primera interacción
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'default') {
      setPermisoLap(Notification.permission);
      return;
    }

    pedirPermisoAlEntrar();

    const onPrimeraInteraccion = () => {
      pedirPermisoAlEntrar();
    };

    window.addEventListener('pointerdown', onPrimeraInteraccion, { once: true });
    window.addEventListener('keydown', onPrimeraInteraccion, { once: true });

    return () => {
      window.removeEventListener('pointerdown', onPrimeraInteraccion);
      window.removeEventListener('keydown', onPrimeraInteraccion);
    };
  }, [pedirPermisoAlEntrar]);

  // Dispara notificación en tu laptop cuando haya avisos próximos y permiso concedido
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      permisoLap !== 'granted' ||
      !Array.isArray(avisos) ||
      avisos.length === 0
    ) {
      return;
    }

    const mostradas = leerMostradasHoy();
    let huboCambio = false;

    for (const aviso of avisos) {
      const clave = `${aviso.id}-${aviso.fechaEntrega}-${aviso.diasRestantes}`;
      if (mostradas.has(clave)) continue;

      try {
        new Notification(`StudyMate · ${describirTiempo(aviso.diasRestantes)}`, {
          body: `${aviso.titulo} (${aviso.materia})${aviso.fechaEntrega ? ` · ${aviso.fechaEntrega}` : ''}`,
          tag: clave,
        });
        mostradas.add(clave);
        huboCambio = true;
      } catch (error) {
        console.error('Error al mostrar notificación en laptop:', error);
      }
    }

    if (huboCambio) {
      guardarMostradasHoy(mostradas);
    }
  }, [avisos, permisoLap]);

  const handleActualizarVersion = useCallback(async () => {
    if (actualizando) return;
    setActualizando(true);

    let recargado = false;
    const recargarUnaVez = () => {
      if (recargado) return;
      recargado = true;
      window.location.reload();
    };

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', recargarUnaVez, {
        once: true,
      });

      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg?.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      } catch {
        // Continuar con updateServiceWorker
      }
    }

    try {
      await updateServiceWorker(true);
    } catch (error) {
      console.error('Error al actualizar el Service Worker:', error);
    }

    // Respaldo por si controllerchange no se dispara automáticamente en algún navegador
    setTimeout(() => {
      recargarUnaVez();
    }, 1200);
  }, [actualizando, updateServiceWorker]);

  const cantidadUrgentes = avisos.length > 0 ? avisos.length : pendingUrgentCount;
  const totalAvisos = cantidadUrgentes + (hayVersionNueva ? 1 : 0);

  return (
    <div
      className="position-fixed px-3"
      style={{
        bottom: '76px',
        right: '4px',
        zIndex: 1050,
      }}
    >
      {mostrarPanel && (
        <div
          className="card border-0 rounded-4 mb-2 bg-white overflow-hidden"
          style={{
            width: 'min(295px, calc(100vw - 2.5rem))',
            border: '1px solid #e2e8f0',
            boxShadow: '0 14px 32px -12px rgba(15, 23, 42, 0.18)',
          }}
        >
          {/* Encabezado */}
          <div
            className="px-3 py-2 d-flex align-items-center justify-content-between"
            style={{
              backgroundColor: '#f8fafc',
              borderBottom: '1px solid #e2e8f0',
            }}
          >
            <div className="d-flex align-items-center gap-1.5">
              <Bell size={15} style={{ color: '#4f46e5' }} />
              <span className="fw-bold" style={{ color: '#0f172a', fontSize: '0.88rem' }}>
                Notificaciones
              </span>
            </div>

            <button
              type="button"
              className="btn btn-sm btn-light rounded-circle p-1 border-0 d-inline-flex align-items-center justify-content-center"
              style={{ width: '26px', height: '26px', color: '#475569' }}
              onClick={() => setMostrarPanel(false)}
              aria-label="Cerrar notificaciones"
            >
              <X size={14} />
            </button>
          </div>

          {/* Cuerpo */}
          <div className="p-2.5 d-flex flex-column gap-2">
            {hayVersionNueva && (
              <div
                className="p-2 rounded-3"
                style={{
                  backgroundColor: '#eef2ff',
                  border: '1px solid #c7d2fe',
                }}
              >
                <div
                  className="d-flex align-items-center gap-1.5 fw-semibold mb-1"
                  style={{ color: '#3730a3', fontSize: '0.78rem' }}
                >
                  <Sparkles size={13} />
                  <span>Nueva versión disponible</span>
                </div>
                <p
                  className="mb-2"
                  style={{ color: '#475569', fontSize: '0.74rem', lineHeight: 1.35 }}
                >
                  Actualiza para cargar los cambios más recientes.
                </p>
                <div className="d-flex justify-content-end gap-1.5">
                  <button
                    type="button"
                    disabled={actualizando}
                    className="btn btn-sm bg-white border py-1 px-2 fw-medium"
                    style={{ fontSize: '0.72rem', borderRadius: '8px', color: '#475569' }}
                    onClick={() => setMostrarPanel(false)}
                  >
                    Después
                  </button>
                  <button
                    type="button"
                    disabled={actualizando}
                    className="btn btn-sm text-white fw-semibold py-1 px-2.5 border-0 d-inline-flex align-items-center gap-1"
                    style={{
                      fontSize: '0.72rem',
                      borderRadius: '8px',
                      backgroundColor: '#4f46e5',
                    }}
                    onClick={handleActualizarVersion}
                  >
                    {actualizando && (
                      <span className="spinner-border spinner-border-sm" role="status" />
                    )}
                    <span>{actualizando ? 'Actualizando...' : 'Actualizar'}</span>
                  </button>
                </div>
              </div>
            )}

            {cantidadUrgentes > 0 ? (
              <>
                <div style={{ color: '#475569', fontSize: '0.76rem' }}>
                  {cantidadUrgentes === 1
                    ? '1 actividad próxima a vencer:'
                    : `${cantidadUrgentes} actividades próximas a vencer:`}
                </div>

                {avisos.length > 0 && (
                  <div
                    className="d-flex flex-column gap-2"
                    style={{ maxHeight: '190px', overflowY: 'auto' }}
                  >
                    {avisos.map((aviso) => {
                      const urgente = aviso.diasRestantes <= 1;
                      return (
                        <div
                          key={aviso.id}
                          className="p-2.5 rounded-3"
                          style={{
                            backgroundColor: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            borderLeft: `3px solid ${urgente ? '#d97706' : '#4f46e5'}`,
                          }}
                        >
                          <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
                            <span
                              className="badge rounded-pill px-2 py-0.5 fw-semibold text-nowrap"
                              style={{
                                backgroundColor: urgente ? '#fef3c7' : '#e0e7ff',
                                color: urgente ? '#92400e' : '#3730a3',
                                fontSize: '0.68rem',
                              }}
                            >
                              {describirTiempo(aviso.diasRestantes)}
                            </span>

                            {aviso.fechaEntrega && (
                              <span
                                className="d-inline-flex align-items-center gap-1 text-nowrap"
                                style={{ color: '#64748b', fontSize: '0.7rem' }}
                              >
                                <Calendar size={11} />
                                <span>{aviso.fechaEntrega}</span>
                              </span>
                            )}
                          </div>

                          <div
                            className="fw-bold mb-0.5"
                            style={{ color: '#0f172a', fontSize: '0.84rem', wordBreak: 'break-word' }}
                          >
                            {aviso.titulo}
                          </div>

                          <div
                            className="d-inline-flex align-items-center gap-1"
                            style={{ color: '#64748b', fontSize: '0.74rem', wordBreak: 'break-word' }}
                          >
                            <BookOpen size={12} style={{ color: '#4f46e5', flexShrink: 0 }} />
                            <span>{aviso.materia}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <div
                className="p-2.5 rounded-3 text-center"
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  color: '#64748b',
                  fontSize: '0.78rem',
                }}
              >
                No tienes entregas próximas pendientes.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Botón Flotante de la Campanita Morada */}
      <div className="d-flex justify-content-end">
        <button
          type="button"
          onClick={() => setMostrarPanel(!mostrarPanel)}
          className="btn btn-primary rounded-circle shadow-lg d-flex align-items-center justify-content-center p-0 position-relative border-0"
          style={{
            width: '54px',
            height: '54px',
            backgroundColor: '#4f46e5',
            boxShadow: '0px 6px 18px rgba(79, 70, 229, 0.35)',
          }}
          title="Ver notificaciones"
        >
          <Bell size={23} className="text-white" />

          {totalAvisos > 0 && (
            <span
              className="position-absolute top-0 start-100 translate-middle badge rounded-circle bg-danger border border-2 border-white d-flex align-items-center justify-content-center"
              style={{ width: '22px', height: '22px', fontSize: '0.7rem' }}
            >
              {totalAvisos}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}