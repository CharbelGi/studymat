import { useState, useEffect, useCallback, lazy, Suspense, useMemo } from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import { CloudSun, ArrowRight, Home, MapPin } from 'lucide-react';
import { auth } from './config/firebase';
import { Header } from './components/shell/Header';
import BarraNavegacionInferior from './components/BarraNavegacionInferior';
import { DashboardHeader, DashboardHeaderSkeleton } from './views/DashboardHeader';
import { NuevaActividadForm } from './views/NuevaActividadForm';
import { ListaActividades, leerActividadesLocales } from './views/ListaActividades';
import {
  listarActividades,
  sincronizarActividadesPendientes,
} from './services/actividadesService';
import NotificationFloating from './components/NotificationFloating';
import NotFound from './views/NotFound';
import { Cargando } from './components/Estados';

const ListaRecursos = lazy(() => import('./views/ListaRecursos'));
const DetalleRecurso = lazy(() => import('./views/DetalleRecurso'));
const CiudadesClima = lazy(() => import('./views/CiudadesClima'));

const DATOS_VACIOS = {
  urgentCount: 0,
  listaActividades: [],
};

const RUTAS_INFERIORES = [
  { to: '/', label: 'Inicio y Panel', icon: Home, end: true },
  { to: '/recursos', label: 'Clima y Reportes', icon: CloudSun, end: false },
  { to: '/ciudades', label: 'Ciudades y Favoritas', icon: MapPin, end: false },
];

function calcularDiasRestantes(fechaEntregaISO) {
  if (!fechaEntregaISO) return null;
  const partes = fechaEntregaISO.split('-').map(Number);
  if (partes.length !== 3 || partes.some(Number.isNaN)) return null;

  const [anio, mes, dia] = partes;
  const entrega = new Date(anio, mes - 1, dia);
  const ahora = new Date();
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());

  return Math.round((entrega.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
}

function obtenerAvisosProximos(lista = []) {
  if (!Array.isArray(lista)) return [];

  return lista
    .filter((item) => !item?.completada && item?.fechaEntrega)
    .map((item) => {
      const diasRestantes = calcularDiasRestantes(item.fechaEntrega);
      if (diasRestantes === null) return null;

      const diasAntes = Number.isFinite(Number(item.diasAviso)) ? Number(item.diasAviso) : 1;
      if (diasRestantes > diasAntes) return null;

      let mensaje = `Faltan ${diasRestantes} días`;
      if (diasRestantes < 0) {
        const atraso = Math.abs(diasRestantes);
        mensaje = `Venció hace ${atraso} ${atraso === 1 ? 'día' : 'días'}`;
      } else if (diasRestantes === 0) {
        mensaje = 'Entrega hoy';
      } else if (diasRestantes === 1) {
        mensaje = 'Vence mañana';
      }

      return {
        id: item.keyUnica || item.firestoreId || item.id,
        titulo: item.titulo || item.nombre || 'Actividad',
        materia: item.materia || 'General',
        categoria: item.categoria || item.tipo || 'tarea',
        fechaEntrega: item.fechaEntrega,
        diasRestantes,
        mensaje,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.diasRestantes - b.diasRestantes);
}

export default function App() {
  const [usuario, setUsuario] = useState(() => auth.currentUser);
  const [estado, setEstado] = useState(() => {
    const localesIniciales = leerActividadesLocales().filter((a) => !a.usuarioUid);
    const urgentesIniciales = localesIniciales.filter(
      (a) => !a.completada && (a.urgente || a.tipo === 'examen' || a.tipo === 'tarea')
    ).length;

    return {
      fase: 'listo',
      datos: {
        urgentCount: urgentesIniciales,
        listaActividades: localesIniciales,
      },
    };
  });

  const [cargandoAuth, setCargandoAuth] = useState(false);
  const [aviso, setAviso] = useState(null);

  const actualizarEstadoLista = useCallback((nuevaLista) => {
    const listaSegura = Array.isArray(nuevaLista) ? nuevaLista : [];
    const urgentes = listaSegura.filter(
      (a) => !a.completada && (a.urgente || a.tipo === 'examen' || a.tipo === 'tarea')
    ).length;

    setEstado({
      fase: 'listo',
      datos: {
        urgentCount: urgentes,
        listaActividades: listaSegura,
      },
    });
  }, []);

  const cargarActividadesDeUsuario = useCallback(
    async (userOverride) => {
      const user = userOverride !== undefined ? userOverride : usuario || auth.currentUser || null;
      try {
        if (user?.uid) {
          await sincronizarActividadesPendientes(user);
        }
        const lista = await listarActividades({ usuarioActual: user });
        actualizarEstadoLista(Array.isArray(lista) ? lista : DATOS_VACIOS.listaActividades);
      } catch (error) {
        console.error('Error al cargar actividades:', error);
        const locales = leerActividadesLocales();
        const filtradas = user?.uid
          ? locales.filter((a) => a.usuarioUid === user.uid)
          : locales.filter((a) => !a.usuarioUid);
        actualizarEstadoLista(filtradas);
      }
    },
    [usuario, actualizarEstadoLista]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      const usuarioLimpio = user || null;
      setUsuario(usuarioLimpio);
      cargarActividadesDeUsuario(usuarioLimpio);
    });
    return () => unsubscribe();
  }, [cargarActividadesDeUsuario]);

  useEffect(() => {
    if (!aviso) return;
    const timer = setTimeout(() => {
      setAviso(null);
    }, 4000);
    return () => clearTimeout(timer);
  }, [aviso]);

  const handleLoginGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    setCargandoAuth(true);

    try {
      const cred = await signInWithPopup(auth, provider);
      setUsuario(cred.user);
      await cargarActividadesDeUsuario(cred.user);
    } catch (error) {
      if (error?.code === 'auth/popup-closed-by-user') {
        return;
      }

      if (
        error?.code === 'auth/popup-blocked' ||
        error?.code === 'auth/cancelled-popup-request'
      ) {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectError) {
          console.error('Error al redirigir a Google:', redirectError);
        }
      }

      console.error('Error al iniciar sesión con Google:', error);
      setAviso({
        tipo: 'error',
        titulo: 'Error al iniciar sesión',
        texto: error?.message || 'No se pudo iniciar sesión con Google.',
      });
    } finally {
      setCargandoAuth(false);
    }
  }, [cargarActividadesDeUsuario]);

  const handleLogout = useCallback(async () => {
    setCargandoAuth(true);
    try {
      await signOut(auth);
      setUsuario(null);
      await cargarActividadesDeUsuario(null);
    } catch (error) {
      console.error('Error al cerrar sesión:', error);
    } finally {
      setCargandoAuth(false);
    }
  }, [cargarActividadesDeUsuario]);

  const handleGuardadoActividad = useCallback(() => {
    cargarActividadesDeUsuario(usuario || auth.currentUser || null);
  }, [cargarActividadesDeUsuario, usuario]);

  const nombreUsuario = usuario?.displayName || usuario?.email || 'Invitado';
  const avisosProximos = useMemo(
    () => obtenerAvisosProximos(estado.datos?.listaActividades),
    [estado.datos?.listaActividades]
  );

  const vistaPanel = (
    <main className="container-fluid py-4 px-3 px-sm-4 pb-5" aria-live="polite">
      {estado.fase === 'cargando' && <DashboardHeaderSkeleton />}

      {estado.fase === 'listo' && (
        <DashboardHeader
          userName={nombreUsuario}
          urgentCount={avisosProximos.length || estado.datos.urgentCount}
        />
      )}

      <div
        className="card border-0 shadow-sm rounded-4 p-3 p-sm-4 mt-3 bg-white"
        style={{ borderLeft: '4px solid #4f46e5' }}
      >
        <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-3">
          <div className="d-flex align-items-center gap-3">
            <div
              className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
              style={{
                width: '40px',
                height: '40px',
                backgroundColor: '#e0e7ff',
                color: '#4338ca',
              }}
            >
              <CloudSun size={20} className="flex-shrink-0" />
            </div>

            <div>
              <div className="fw-bold text-dark mb-0.5" style={{ fontSize: '0.96rem' }}>
                También puedes hacer reportes del clima
              </div>
              <div className="text-muted" style={{ fontSize: '0.84rem' }}>
                En Clima y Reportes puedes indicar si el pronóstico acertó o falló, agregar comentario o foto y planear mejor tus salidas y entregas.
              </div>
            </div>
          </div>

          <Link
            to="/recursos"
            className="btn btn-primary rounded-3 px-3 py-2 fw-semibold d-inline-flex align-items-center gap-2 flex-shrink-0"
            style={{
              backgroundColor: '#4f46e5',
              borderColor: '#4f46e5',
              fontSize: '0.85rem',
            }}
          >
            <span>Ir a reportes</span>
            <ArrowRight size={16} className="flex-shrink-0" />
          </Link>
        </div>
      </div>

      <section className="mt-3" aria-label="Agregar nueva actividad">
        <NuevaActividadForm
          usuarioActual={usuario}
          onAviso={setAviso}
          onGuardado={handleGuardadoActividad}
        />
      </section>

      <ListaActividades
        actividades={estado.datos.listaActividades}
        setActividades={actualizarEstadoLista}
        usuarioActual={usuario}
      />
    </main>
  );

  return (
    <div className="w-100 min-vh-100 bg-light text-dark m-0 p-0 d-flex flex-column position-relative">
      <Header
        onLoginGoogle={handleLoginGoogle}
        onLogout={handleLogout}
        isAuthenticated={Boolean(usuario)}
        userName={nombreUsuario}
        userRole="Estudiante"
        cargandoAuth={cargandoAuth}
      />

      {aviso && (
        <div
          className="position-fixed top-0 end-0 p-3 p-sm-4"
          style={{ zIndex: 1060, maxWidth: 'min(390px, calc(100vw - 2rem))' }}
          role="status"
          aria-live="polite"
        >
          <style>{`
            .aviso-toast-chido {
              background: #ffffff;
              border: 1px solid #e2e8f0;
              border-radius: 18px;
              box-shadow: 0 18px 38px -12px rgba(15, 23, 42, 0.22);
              animation: avisoSlideIn 0.22s cubic-bezier(0.22, 1, 0.36, 1);
              overflow: hidden;
            }
            .aviso-toast-chido.exito {
              border-left: 4px solid #4f46e5;
              background: linear-gradient(135deg, #ffffff 0%, #f5f7ff 100%);
            }
            .aviso-toast-chido.error,
            .aviso-toast-chido.danger {
              border-left: 4px solid #e11d48;
              background: linear-gradient(135deg, #ffffff 0%, #fff1f2 100%);
            }
            .aviso-toast-chido.info,
            .aviso-toast-chido.warning {
              border-left: 4px solid #d97706;
              background: linear-gradient(135deg, #ffffff 0%, #fffbeb 100%);
            }
            @keyframes avisoSlideIn {
              from {
                opacity: 0;
                transform: translateY(-12px) scale(0.96);
              }
              to {
                opacity: 1;
                transform: translateY(0) scale(1);
              }
            }
          `}</style>

          {(() => {
            const variante =
              aviso.tipo === 'success' || aviso.tipo === 'exito'
                ? 'exito'
                : aviso.tipo === 'danger' || aviso.tipo === 'error'
                ? 'error'
                : aviso.tipo || 'exito';

            const esError = variante === 'error';
            const esAlerta = variante === 'warning' || variante === 'info';

            const badgeBg = esError ? '#ffe4e6' : esAlerta ? '#fef3c7' : '#e0e7ff';
            const badgeColor = esError ? '#be123c' : esAlerta ? '#b45309' : '#4f46e5';
            const tituloDefault = esError
              ? 'No se pudo completar'
              : esAlerta
              ? 'Aviso'
              : '¡Listo!';

            return (
              <div className={`aviso-toast-chido p-3 d-flex align-items-start gap-2.5 ${variante}`}>
                <span
                  className="rounded-circle d-inline-flex align-items-center justify-content-center flex-shrink-0 fw-bold mt-0.5"
                  style={{
                    width: '30px',
                    height: '30px',
                    backgroundColor: badgeBg,
                    color: badgeColor,
                    fontSize: '0.9rem',
                  }}
                >
                  {esError ? '!' : esAlerta ? 'i' : '✓'}
                </span>

                <div className="flex-grow-1 min-w-0">
                  <div
                    className="fw-bold"
                    style={{ color: '#0f172a', fontSize: '0.88rem', lineHeight: 1.25 }}
                  >
                    {aviso.titulo || tituloDefault}
                  </div>
                  <div
                    className="mt-0.5"
                    style={{ color: '#475569', fontSize: '0.8rem', lineHeight: 1.38 }}
                  >
                    {aviso.texto}
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-sm btn-light rounded-circle p-0 border-0 d-inline-flex align-items-center justify-content-center flex-shrink-0"
                  style={{ width: '24px', height: '24px', color: '#64748b' }}
                  aria-label="Cerrar aviso"
                  onClick={() => setAviso(null)}
                >
                  ×
                </button>
              </div>
            );
          })()}
        </div>
      )}

      <div className="flex-grow-1 pb-5">
        <Suspense fallback={<Cargando />}>
          <Routes>
            <Route path="/" element={vistaPanel} />
            <Route path="/panel" element={vistaPanel} />

            <Route
              path="/ciudades"
              element={
                <main className="container-fluid py-4 px-3 px-sm-4">
                  <CiudadesClima onAviso={setAviso} />
                </main>
              }
            />

            <Route
              path="/recursos"
              element={
                <main className="container-fluid py-4 px-3 px-sm-4">
                  <ListaRecursos onAviso={setAviso} />
                </main>
              }
            />

            <Route
              path="/recursos/:id"
              element={
                <main className="container-fluid py-4 px-3 px-sm-4">
                  <DetalleRecurso />
                </main>
              }
            />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </div>

      <NotificationFloating
        pendingUrgentCount={avisosProximos.length || estado.datos?.urgentCount || 0}
        avisos={avisosProximos}
      />

      <BarraNavegacionInferior items={RUTAS_INFERIORES} />
    </div>
  );
}