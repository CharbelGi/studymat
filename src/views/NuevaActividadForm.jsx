import { useEffect, useState } from 'react';
import {
  Sun,
  CloudRain,
  Cloud,
  CloudFog,
  CloudLightning,
  Plus,
  Sparkles,
} from 'lucide-react';
import { auth } from '../config/firebase';
import {
  LUGARES_CLASE_RAPIDOS,
  aFechaISO,
  formatearEtiquetaDia,
  buscarZonasPorNombre,
  obtenerUbicacionActual,
  obtenerPronosticoPorFecha,
} from '../services/climaZonaService';
import { guardarActividad } from '../services/actividadesService';

const LOCAL_ACTIVIDADES_KEY = 'studymate_actividades_local';

// Puedes cambiar esta URL por tu propia imagen local (ej. '/img/estudio-panel.jpg')
const IMAGEN_PANEL_ESTUDIO =
  'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=900&q=80';

function calcularFechaAviso(fechaEntregaISO, diasAntes) {
  if (!fechaEntregaISO) return null;
  const partes = fechaEntregaISO.split('-').map(Number);
  if (partes.length !== 3 || partes.some(Number.isNaN)) return null;
  const [anio, mes, dia] = partes;
  const fecha = new Date(anio, mes - 1, dia);
  fecha.setDate(fecha.getDate() - Number(diasAntes || 0));
  return aFechaISO(fecha);
}

function guardarActividadLocal(nuevaActividad) {
  try {
    const raw = localStorage.getItem(LOCAL_ACTIVIDADES_KEY);
    const actuales = raw ? JSON.parse(raw) : [];
    const lista = Array.isArray(actuales) ? actuales : [];
    const clave =
      nuevaActividad.keyUnica ||
      nuevaActividad.firestoreId ||
      nuevaActividad.id ||
      `local-${Date.now()}`;

    const registro = {
      ...nuevaActividad,
      id: nuevaActividad.id || clave,
      keyUnica: clave,
      creadaEn: nuevaActividad.creadaEn || new Date().toISOString(),
    };

    const sinDuplicado = lista.filter(
      (item) => (item.keyUnica || item.firestoreId || item.id) !== clave
    );
    sinDuplicado.unshift(registro);
    localStorage.setItem(LOCAL_ACTIVIDADES_KEY, JSON.stringify(sinDuplicado));
    return registro;
  } catch {
    return {
      ...nuevaActividad,
      id: nuevaActividad.id || `local-${Date.now()}`,
      creadaEn: new Date().toISOString(),
    };
  }
}

function crearPronosticoRespaldo(lugar, fechaISO) {
  return {
    zonaNombre: lugar?.nombre || 'Rayón, Chiapas',
    fecha: fechaISO || aFechaISO(new Date()),
    etiquetaDia: formatearEtiquetaDia(fechaISO),
    disponible: true,
    estado: 'Parcialmente nublado',
    tipo: 'parcial',
    estaSoleado: false,
    estaLloviendo: false,
    probLluvia: 20,
    precipitacion: 0,
    tempMax: 24,
    tempMin: 15,
  };
}

function IconoClima({ tipo }) {
  if (tipo === 'tormenta') return <CloudLightning size={18} style={{ color: '#4338ca' }} />;
  if (tipo === 'lluvia') return <CloudRain size={18} style={{ color: '#0284c7' }} />;
  if (tipo === 'niebla') return <CloudFog size={18} style={{ color: '#475569' }} />;
  if (tipo === 'soleado') return <Sun size={18} style={{ color: '#d97706' }} />;
  return <Cloud size={18} style={{ color: '#0369a1' }} />;
}

export function NuevaActividadForm({ usuarioActual, onAviso, onGuardado }) {
  const fechaInicial = aFechaISO(new Date());

  const [categoria, setCategoria] = useState('tarea'); // 'tarea' | 'practica' | 'examen'
  const [nombre, setNombre] = useState('');
  const [materia, setMateria] = useState('');
  const [fechaEntrega, setFechaEntrega] = useState(fechaInicial);
  const [diasAviso, setDiasAviso] = useState(1);

  const [lugarSeleccionado, setLugarSeleccionado] = useState(LUGARES_CLASE_RAPIDOS[0]);
  const [busqueda, setBusqueda] = useState('');
  const [sugerencias, setSugerencias] = useState([]);
  const [pronostico, setPronostico] = useState(() =>
    crearPronosticoRespaldo(LUGARES_CLASE_RAPIDOS[0], fechaInicial)
  );
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorImagen, setErrorImagen] = useState(false);

  const esExamen = categoria === 'examen';

  useEffect(() => {
    if (!lugarSeleccionado?.lat || !lugarSeleccionado?.lon) return;

    let activo = true;
    setCargando(true);

    obtenerPronosticoPorFecha(lugarSeleccionado, fechaEntrega)
      .then((res) => {
        if (!activo) return;
        setPronostico(res || crearPronosticoRespaldo(lugarSeleccionado, fechaEntrega));
      })
      .catch(() => {
        if (!activo) return;
        setPronostico(crearPronosticoRespaldo(lugarSeleccionado, fechaEntrega));
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [lugarSeleccionado, fechaEntrega]);

  const handleLugarChange = async (e) => {
    const val = e.target.value;
    setSugerencias([]);

    if (val === 'ubicacion') {
      setCargando(true);
      try {
        const actual = await obtenerUbicacionActual();
        setLugarSeleccionado(actual);
      } catch {
        setCargando(false);
        onAviso?.({ tipo: 'warning', texto: 'No se pudo obtener tu ubicación actual.' });
      }
      return;
    }

    if (val === 'buscar') {
      if (busqueda.trim().length >= 2) {
        const encontrados = await buscarZonasPorNombre(busqueda);
        setSugerencias(encontrados);
      }
      return;
    }

    const rapido = LUGARES_CLASE_RAPIDOS.find((l) => l.id === val);
    if (rapido) setLugarSeleccionado(rapido);
  };

  const handleBuscarTexto = async () => {
    if (busqueda.trim().length < 2) return;
    const encontrados = await buscarZonasPorNombre(busqueda);
    setSugerencias(encontrados);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (guardando) return;

    const materiaLimpia = materia.trim();
    const nombreLimpio = nombre.trim();

    if (esExamen) {
      if (!materiaLimpia) {
        onAviso?.({ tipo: 'warning', texto: 'Escribe la materia del examen.' });
        return;
      }
    } else {
      if (!nombreLimpio) {
        onAviso?.({
          tipo: 'warning',
          texto:
            categoria === 'practica'
              ? 'Escribe el nombre de la práctica.'
              : 'Escribe el nombre de la tarea.',
        });
        return;
      }
      if (!materiaLimpia) {
        onAviso?.({ tipo: 'warning', texto: 'Escribe la materia.' });
        return;
      }
    }

    const tituloFinal = esExamen ? `Examen de ${materiaLimpia}` : nombreLimpio;
    const diasAntesNum = Number(diasAviso) || 0;
    const usuarioActivo = usuarioActual || auth.currentUser || null;

    setGuardando(true);
    try {
      const payloadExtra = {
        categoria,
        nombre: esExamen ? tituloFinal : nombreLimpio,
        diasAviso: diasAntesNum,
        fechaAviso: calcularFechaAviso(fechaEntrega, diasAntesNum),
        prioridad: 'media',
        zonaEstudio: lugarSeleccionado || null,
        pronosticoZona: pronostico || null,
      };

      const resultado = await guardarActividad({
        tipo: categoria,
        titulo: tituloFinal,
        materia: materiaLimpia || 'General',
        fechaEntrega: fechaEntrega || null,
        modalidad: lugarSeleccionado?.nombre || 'Presencial',
        urgente: categoria === 'examen' || diasAntesNum <= 1,
        usuarioActual: usuarioActivo,
        ...payloadExtra,
      });

      const registroGuardado = guardarActividadLocal({
        ...payloadExtra,
        ...(resultado?.actividad || {}),
        tipo: categoria,
        titulo: tituloFinal,
        materia: materiaLimpia || 'General',
        fechaEntrega: fechaEntrega || null,
        usuarioUid: usuarioActivo?.uid || null,
        usuarioEmail: usuarioActivo?.email || 'Invitado',
      });

      setNombre('');
      setMateria('');
      setDiasAviso(1);

      const detalleAviso =
        diasAntesNum > 0
          ? `Te avisará ${diasAntesNum} ${diasAntesNum === 1 ? 'día' : 'días'} antes.`
          : 'Aviso el mismo día.';

      onAviso?.({
        tipo: resultado?.aviso?.tipo || 'success',
        texto: `${resultado?.aviso?.texto || 'Actividad guardada.'} · ${detalleAviso}`,
      });
      onGuardado?.(registroGuardado);
    } catch {
      const respaldo = guardarActividadLocal({
        tipo: categoria,
        categoria,
        titulo: tituloFinal,
        nombre: esExamen ? tituloFinal : nombreLimpio,
        materia: materiaLimpia || 'General',
        fechaEntrega: fechaEntrega || null,
        diasAviso: diasAntesNum,
        fechaAviso: calcularFechaAviso(fechaEntrega, diasAntesNum),
        prioridad: 'media',
        zonaEstudio: lugarSeleccionado || null,
        pronosticoZona: pronostico || null,
        completada: false,
        sincronizado: false,
        usuarioUid: usuarioActivo?.uid || null,
        usuarioEmail: usuarioActivo?.email || 'Invitado',
      });
      setNombre('');
      setMateria('');
      setDiasAviso(1);
      onAviso?.({ tipo: 'warning', texto: 'Guardado en local. Se sincronizará cuando haya conexión.' });
      onGuardado?.(respaldo);
    } finally {
      setGuardando(false);
    }
  };

  const etiquetaDiaActual = formatearEtiquetaDia(fechaEntrega);
  const datosMostrar = pronostico || crearPronosticoRespaldo(lugarSeleccionado, fechaEntrega);

  return (
    <div className="row g-3 g-lg-4 align-items-stretch">
      {/* Contenedor 1: Formulario de actividades */}
      <div className="col-12 col-lg-7">
        <form
          onSubmit={handleSubmit}
          className="card border-0 shadow-sm rounded-4 p-3 p-sm-4 bg-white h-100"
          style={{ border: '1px solid #e2e8f0' }}
        >
          {/* Encabezado */}
          <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
            <h5 className="fw-bold mb-0" style={{ color: '#0f172a', fontSize: '1.1rem' }}>
              Agregar nueva actividad
            </h5>

            <span
              className="badge rounded-pill px-3 py-1.5 fw-semibold text-nowrap"
              style={{ backgroundColor: '#eef2ff', color: '#4f46e5', fontSize: '0.75rem' }}
            >
              {etiquetaDiaActual}
            </span>
          </div>

          {/* Selector de tipo: Tarea / Práctica / Examen */}
          <div className="d-flex gap-2 mb-3">
            {[
              { id: 'tarea', label: 'Tarea' },
              { id: 'practica', label: 'Práctica' },
              { id: 'examen', label: 'Examen' },
            ].map((op) => {
              const activa = categoria === op.id;
              return (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => {
                    setCategoria(op.id);
                    if (op.id === 'examen') setNombre('');
                  }}
                  className="btn btn-sm rounded-pill px-3 py-1.5 fw-semibold flex-fill flex-sm-grow-0"
                  style={{
                    fontSize: '0.82rem',
                    backgroundColor: activa ? '#4f46e5' : '#f1f5f9',
                    color: activa ? '#ffffff' : '#334155',
                    border: activa ? '1px solid #4f46e5' : '1px solid #cbd5e1',
                  }}
                >
                  {op.label}
                </button>
              );
            })}
          </div>

          {/* Campos dinámicos */}
          <div className="row g-3 mb-3">
            {!esExamen && (
              <div className="col-12 col-md-6">
                <label
                  className="form-label fw-semibold text-uppercase mb-1"
                  style={{ fontSize: '0.7rem', letterSpacing: '0.04em', color: '#475569' }}
                >
                  {categoria === 'practica' ? 'Nombre de la práctica' : 'Nombre de la tarea'}
                </label>
                <input
                  type="text"
                  className="form-control rounded-3 py-2"
                  placeholder={
                    categoria === 'practica' ? 'Ej. Práctica de laboratorio' : 'Ej. Resumen o guía'
                  }
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  style={{ borderColor: '#cbd5e1', fontSize: '0.9rem' }}
                />
              </div>
            )}

            <div className={esExamen ? 'col-12' : 'col-12 col-md-6'}>
              <label
                className="form-label fw-semibold text-uppercase mb-1"
                style={{ fontSize: '0.7rem', letterSpacing: '0.04em', color: '#475569' }}
              >
                Materia
              </label>
              <input
                type="text"
                className="form-control rounded-3 py-2"
                placeholder={esExamen ? 'Ej. Cálculo, Redes...' : 'Ej. Arquitectura'}
                value={materia}
                onChange={(e) => setMateria(e.target.value)}
                style={{ borderColor: '#cbd5e1', fontSize: '0.9rem' }}
              />
            </div>
          </div>

          {/* Fecha de entrega + Avisar antes + Lugar de clase */}
          <div className="row g-3 mb-3">
            <div className="col-12 col-sm-6 col-md-4">
              <label
                className="form-label fw-semibold text-uppercase mb-1"
                style={{ fontSize: '0.7rem', letterSpacing: '0.04em', color: '#475569' }}
              >
                Fecha de entrega
              </label>
              <input
                type="date"
                className="form-control rounded-3 py-2"
                value={fechaEntrega}
                onChange={(e) => setFechaEntrega(e.target.value)}
                style={{ borderColor: '#cbd5e1', fontSize: '0.9rem' }}
              />
            </div>

            <div className="col-12 col-sm-6 col-md-4">
              <label
                className="form-label fw-semibold text-uppercase mb-1"
                style={{ fontSize: '0.7rem', letterSpacing: '0.04em', color: '#475569' }}
              >
                Avisar antes
              </label>
              <select
                className="form-select rounded-3 py-2"
                value={diasAviso}
                onChange={(e) => setDiasAviso(Number(e.target.value))}
                style={{ borderColor: '#cbd5e1', fontSize: '0.9rem' }}
              >
                <option value={0}>Mismo día</option>
                <option value={1}>1 día antes</option>
                <option value={2}>2 días antes</option>
                <option value={3}>3 días antes</option>
                <option value={5}>5 días antes</option>
                <option value={7}>7 días antes</option>
              </select>
            </div>

            <div className="col-12 col-md-4">
              <label
                className="form-label fw-semibold text-uppercase mb-1"
                style={{ fontSize: '0.7rem', letterSpacing: '0.04em', color: '#475569' }}
              >
                Lugar de clase
              </label>
              <select
                className="form-select rounded-3 py-2"
                value={
                  LUGARES_CLASE_RAPIDOS.some((l) => l.id === lugarSeleccionado?.id)
                    ? lugarSeleccionado.id
                    : 'custom'
                }
                onChange={handleLugarChange}
                style={{ borderColor: '#cbd5e1', fontSize: '0.9rem' }}
              >
                {LUGARES_CLASE_RAPIDOS.map((lugar) => (
                  <option key={lugar.id} value={lugar.id}>
                    {lugar.nombre}
                  </option>
                ))}
                {lugarSeleccionado &&
                  !LUGARES_CLASE_RAPIDOS.some((l) => l.id === lugarSeleccionado.id) && (
                    <option value="custom">{lugarSeleccionado.nombre}</option>
                  )}
                <option value="ubicacion">Usar mi ubicación actual</option>
                <option value="buscar">Buscar otro lugar...</option>
              </select>
            </div>
          </div>

          {/* Buscador rápido */}
          <div className="d-flex gap-2 mb-3">
            <input
              type="text"
              className="form-control form-control-sm rounded-3"
              placeholder="Buscar otro lugar (Rayón, Tapilula...)"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleBuscarTexto();
                }
              }}
              style={{ borderColor: '#e2e8f0', fontSize: '0.85rem' }}
            />
            <button
              type="button"
              onClick={handleBuscarTexto}
              className="btn btn-sm rounded-3 px-3 fw-semibold text-nowrap"
              style={{ backgroundColor: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1' }}
            >
              Buscar
            </button>
          </div>

          {sugerencias.length > 0 && (
            <div className="list-group rounded-3 overflow-hidden mb-3">
              {sugerencias.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setLugarSeleccionado(item);
                    setSugerencias([]);
                  }}
                  className="list-group-item list-group-item-action py-1.5 px-3 d-flex justify-content-between align-items-center"
                  style={{ fontSize: '0.82rem' }}
                >
                  <span>{item.nombre}</span>
                  <span className="fw-semibold" style={{ color: '#4f46e5', fontSize: '0.75rem' }}>
                    Elegir
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Tarjeta de pronóstico ligera y legible en móvil */}
          <div
            className="rounded-4 p-3 mb-3"
            style={{
              backgroundColor: '#f5f7ff',
              border: '1px solid #c7d2fe',
              color: '#0f172a',
            }}
          >
            {cargando ? (
              <div className="text-muted" style={{ fontSize: '0.88rem' }}>
                Actualizando pronóstico...
              </div>
            ) : !datosMostrar.disponible ? (
              <div style={{ color: '#b45309', fontSize: '0.86rem' }}>
                {datosMostrar.mensajeSinPronostico}
              </div>
            ) : (
              <div className="d-flex flex-column gap-2">
                <div className="d-flex align-items-center justify-content-between gap-2">
                  <div className="d-flex align-items-center gap-2 min-w-0">
                    <IconoClima tipo={datosMostrar.tipo} />
                    <div className="text-truncate">
                      <strong style={{ fontSize: '0.92rem' }}>
                        {datosMostrar.etiquetaDia} · {datosMostrar.zonaNombre}
                      </strong>
                    </div>
                  </div>

                  <span className="fw-bold text-nowrap" style={{ fontSize: '0.92rem' }}>
                    {datosMostrar.tempMax}° / {datosMostrar.tempMin}°
                  </span>
                </div>

                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                  <span style={{ fontSize: '0.84rem', color: '#475569' }}>
                    {datosMostrar.estado}
                  </span>

                  <div className="d-flex flex-wrap gap-1.5">
                    <span
                      className="badge rounded-pill px-2.5 py-1 fw-semibold"
                      style={{
                        fontSize: '0.75rem',
                        backgroundColor: datosMostrar.estaSoleado ? '#fef08a' : '#e2e8f0',
                        color: datosMostrar.estaSoleado ? '#854d0e' : '#334155',
                      }}
                    >
                      {datosMostrar.estaSoleado ? 'Soleado' : 'No soleado'}
                    </span>

                    <span
                      className="badge rounded-pill px-2.5 py-1 fw-semibold"
                      style={{
                        fontSize: '0.75rem',
                        backgroundColor: datosMostrar.estaLloviendo ? '#dbeafe' : '#dcfce7',
                        color: datosMostrar.estaLloviendo ? '#1d4ed8' : '#15803d',
                      }}
                    >
                      {datosMostrar.estaLloviendo
                        ? `Lluvia ${datosMostrar.precipitacion} mm`
                        : `Lluvia ${datosMostrar.probLluvia}%`}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Botón guardar compactado y alineado a la derecha */}
          <div className="d-flex justify-content-end mt-auto pt-1">
            <button
              type="submit"
              disabled={guardando}
              className="btn btn-sm rounded-3 px-3 py-2 fw-semibold text-white d-inline-flex align-items-center justify-content-center gap-1.5 w-auto"
              style={{
                background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                border: 'none',
                fontSize: '0.85rem',
              }}
            >
              <Plus size={15} />
              <span>
                {guardando
                  ? 'Guardando...'
                  : esExamen
                    ? 'Guardar examen'
                    : categoria === 'practica'
                      ? 'Guardar práctica'
                      : 'Guardar tarea'}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Contenedor 2: Imagen oculta en teléfonos, visible en escritorio */}
      <div className="d-none d-lg-block col-lg-5">
        <div
          className="card border-0 shadow-sm rounded-4 overflow-hidden bg-white h-100 d-flex flex-column justify-content-between"
          style={{ border: '1px solid #e2e8f0' }}
        >
          <div
            className="position-relative w-100"
            style={{
              minHeight: '230px',
              height: '100%',
              background: 'linear-gradient(135deg, #eef2ff 0%, #e0f2fe 100%)',
            }}
          >
            {!errorImagen ? (
              <img
                src={IMAGEN_PANEL_ESTUDIO}
                alt="Espacio de estudio y planificación"
                onError={() => setErrorImagen(true)}
                className="w-100 h-100"
                style={{
                  objectFit: 'cover',
                  minHeight: '230px',
                  display: 'block',
                }}
              />
            ) : (
              <div className="w-100 h-100 d-flex flex-column align-items-center justify-content-center p-4 text-center">
                <Sparkles size={32} style={{ color: '#4f46e5' }} className="mb-2" />
                <div className="fw-bold" style={{ color: '#0f172a', fontSize: '0.95rem' }}>
                  Tu espacio de estudio
                </div>
                <small style={{ color: '#64748b' }}>
                  Registra tus entregas con su clima y ubicación
                </small>
              </div>
            )}
          </div>

          <div
            className="p-3 p-sm-4"
            style={{
              backgroundColor: '#f8fafc',
              borderTop: '1px solid #e2e8f0',
            }}
          >
            <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
              <span
                className="fw-bold"
                style={{ color: '#0f172a', fontSize: '0.95rem' }}
              >
                Planifica con calma
              </span>
              <span
                className="badge rounded-pill px-2.5 py-1 fw-semibold"
                style={{
                  backgroundColor: '#e0e7ff',
                  color: '#4338ca',
                  fontSize: '0.72rem',
                }}
              >
                {lugarSeleccionado?.nombre || 'Zona de estudio'}
              </span>
            </div>

            <p className="mb-0" style={{ color: '#64748b', fontSize: '0.84rem' }}>
              Cada actividad guarda su fecha y pronóstico para que sepas cómo estará el día de tu entrega o clase.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default NuevaActividadForm;