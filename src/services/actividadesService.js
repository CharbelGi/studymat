import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { dbLocal } from '../db/local';

const STORE_ACTIVIDADES = 'actividades';
const COLECCION_FIRESTORE = 'actividades';
const LOCAL_ACTIVIDADES_KEY = 'studymate_actividades_local';

const TIPO_LABEL = {
  tarea: 'Tarea',
  examen: 'Examen',
  practica: 'Práctica',
};

function resolverUsuario(usuarioActual) {
  return usuarioActual || auth.currentUser || null;
}

function estaConectado() {
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}

async function leerLocales(dbInst) {
  if (!dbInst?.objectStoreNames?.contains(STORE_ACTIVIDADES)) {
    return [];
  }
  const rows = await dbInst.getAll(STORE_ACTIVIDADES);
  return Array.isArray(rows) ? rows : [];
}

async function guardarEnLocal(dbInst, registro) {
  if (!dbInst?.objectStoreNames?.contains(STORE_ACTIVIDADES)) {
    return registro;
  }
  if (registro.id !== undefined && registro.id !== null) {
    await dbInst.put(STORE_ACTIVIDADES, registro);
    return registro;
  }
  const idLocal = await dbInst.add(STORE_ACTIVIDADES, registro);
  return { ...registro, id: idLocal };
}

function borrarDeLocalStoragePorClave(claveObjetivo) {
  if (typeof window === 'undefined' || !claveObjetivo) return;
  try {
    const raw = localStorage.getItem(LOCAL_ACTIVIDADES_KEY);
    const actuales = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(actuales)) return;
    const filtrada = actuales.filter((item) => {
      const claveItem = String(item?.keyUnica || item?.firestoreId || item?.id || '');
      return claveItem !== String(claveObjetivo);
    });
    localStorage.setItem(LOCAL_ACTIVIDADES_KEY, JSON.stringify(filtrada));
  } catch {
    // Ignorar error de localStorage
  }
}

export async function guardarActividad({
  tipo,
  titulo,
  materia,
  fechaEntrega,
  modalidad,
  urgente,
  usuarioActual,
}) {
  const user = resolverUsuario(usuarioActual);
  const conectado = estaConectado();

  const nuevaActividad = {
    keyUnica: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    tipo,
    titulo: titulo.trim(),
    materia: materia.trim() || 'General',
    fechaEntrega,
    modalidad,
    urgente,
    completada: false,
    sincronizado: false,
    usuarioUid: user?.uid || null,
    usuarioEmail: user?.email || 'Invitado',
    creadoEn: new Date().toISOString(),
  };

  const dbInst = await dbLocal;
  let registroFinal = await guardarEnLocal(dbInst, nuevaActividad);

  if (user && conectado) {
    try {
      const ref = await addDoc(collection(db, COLECCION_FIRESTORE), {
        keyUnica: nuevaActividad.keyUnica,
        tipo: nuevaActividad.tipo,
        titulo: nuevaActividad.titulo,
        materia: nuevaActividad.materia,
        fechaEntrega: nuevaActividad.fechaEntrega,
        modalidad: nuevaActividad.modalidad,
        urgente: nuevaActividad.urgente,
        completada: nuevaActividad.completada,
        usuarioUid: user.uid,
        usuarioEmail: user.email || 'Sin correo',
        creadoEn: serverTimestamp(),
      });

      registroFinal = await guardarEnLocal(dbInst, {
        ...registroFinal,
        firestoreId: ref.id,
        sincronizado: true,
      });

      return {
        actividad: registroFinal,
        aviso: {
          tipo: 'success',
          texto: `${TIPO_LABEL[tipo] || 'Actividad'} guardada y sincronizada en Firestore.`,
        },
      };
    } catch {
      return {
        actividad: registroFinal,
        aviso: {
          tipo: 'info',
          texto: `${TIPO_LABEL[tipo] || 'Actividad'} guardada en local. Se sincronizará en cuanto haya conexión.`,
        },
      };
    }
  }

  if (!user) {
    return {
      actividad: registroFinal,
      aviso: {
        tipo: 'warning',
        texto: `${TIPO_LABEL[tipo] || 'Actividad'} guardada en local. Inicia sesión con Google para sincronizarla.`,
      },
    };
  }

  return {
    actividad: registroFinal,
    aviso: {
      tipo: 'info',
      texto: 'Sin conexión: guardado en local. Se enviará al volver el internet.',
    },
  };
}

export async function sincronizarActividadesPendientes(usuarioActual) {
  const user = resolverUsuario(usuarioActual);
  if (!user?.uid || !estaConectado()) {
    return { sincronizados: 0 };
  }

  const dbInst = await dbLocal;
  const locales = await leerLocales(dbInst);

  const pendientes = locales.filter(
    (item) =>
      !item.sincronizado &&
      (!item.usuarioUid || item.usuarioUid === user.uid)
  );

  let sincronizados = 0;

  for (const item of pendientes) {
    try {
      const ref = await addDoc(collection(db, COLECCION_FIRESTORE), {
        keyUnica: item.keyUnica,
        tipo: item.tipo,
        titulo: item.titulo,
        materia: item.materia,
        fechaEntrega: item.fechaEntrega,
        modalidad: item.modalidad,
        urgente: item.urgente,
        completada: Boolean(item.completada),
        usuarioUid: user.uid,
        usuarioEmail: user.email || item.usuarioEmail || 'Sin correo',
        creadoEn: serverTimestamp(),
      });

      await guardarEnLocal(dbInst, {
        ...item,
        firestoreId: ref.id,
        usuarioUid: user.uid,
        usuarioEmail: user.email || item.usuarioEmail || 'Sin correo',
        sincronizado: true,
      });

      sincronizados += 1;
    } catch {
      // Si falla uno, sigue con los demás
    }
  }

  return { sincronizados };
}

export async function listarActividades({ usuarioActual } = {}) {
  const user = resolverUsuario(usuarioActual);
  const dbInst = await dbLocal;
  const locales = await leerLocales(dbInst);

  if (!user?.uid) {
    return locales.filter((item) => !item.usuarioUid);
  }

  await sincronizarActividadesPendientes(user);

  const localesActualizados = await leerLocales(dbInst);
  const localesDelUsuario = localesActualizados.filter(
    (item) => item.usuarioUid === user.uid
  );

  if (!estaConectado()) {
    return localesDelUsuario;
  }

  try {
    const q = query(
      collection(db, COLECCION_FIRESTORE),
      where('usuarioUid', '==', user.uid)
    );
    const snapshot = await getDocs(q);

    const mapaPorClave = new Map();

    for (const docSnap of snapshot.docs) {
      const data = docSnap.data() || {};
      const clave = data.keyUnica || docSnap.id;
      const creadoIso = data.creadoEn?.toDate
        ? data.creadoEn.toDate().toISOString()
        : data.creadoEn || new Date().toISOString();

      mapaPorClave.set(clave, {
        ...data,
        firestoreId: docSnap.id,
        keyUnica: clave,
        creadoEn: creadoIso,
        sincronizado: true,
      });
    }

    for (const localItem of localesDelUsuario) {
      const clave = localItem.keyUnica || localItem.firestoreId || String(localItem.id);
      if (!localItem.sincronizado) {
        mapaPorClave.set(clave, localItem);
      } else if (!mapaPorClave.has(clave)) {
        mapaPorClave.set(clave, localItem);
      } else {
        const nube = mapaPorClave.get(clave);
        mapaPorClave.set(clave, {
          ...nube,
          id: localItem.id ?? nube.id,
        });
      }
    }

    const combinadas = Array.from(mapaPorClave.values()).sort((a, b) =>
      String(b.creadoEn || '').localeCompare(String(a.creadoEn || ''))
    );

    for (const item of combinadas) {
      await guardarEnLocal(dbInst, item);
    }

    return combinadas;
  } catch {
    return localesDelUsuario;
  }
}

export async function eliminarActividad(actividad) {
  if (!actividad) return;

  const clave = String(
    actividad.keyUnica || actividad.firestoreId || actividad.id || ''
  );

  let firestoreIdObjetivo = actividad.firestoreId || null;

  // Si no trae firestoreId en memoria pero sí keyUnica, lo buscamos en Firestore
  if (!firestoreIdObjetivo && clave && estaConectado()) {
    try {
      const q = query(
        collection(db, COLECCION_FIRESTORE),
        where('keyUnica', '==', clave)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        firestoreIdObjetivo = snap.docs[0].id;
      }
    } catch {
      // Ignorar si no se puede consultar
    }
  }

  if (firestoreIdObjetivo && estaConectado()) {
    try {
      await deleteDoc(doc(db, COLECCION_FIRESTORE, firestoreIdObjetivo));
    } catch (error) {
      console.error('Error al borrar actividad en Firestore:', error);
    }
  }

  try {
    const dbInst = await dbLocal;
    if (dbInst?.objectStoreNames?.contains(STORE_ACTIVIDADES)) {
      if (actividad.id !== undefined && actividad.id !== null) {
        await dbInst.delete(STORE_ACTIVIDADES, actividad.id);
      }
      if (clave) {
        const todosLocales = await leerLocales(dbInst);
        for (const row of todosLocales) {
          const claveRow = String(row?.keyUnica || row?.firestoreId || row?.id || '');
          if (claveRow === clave && row.id !== undefined && row.id !== null) {
            await dbInst.delete(STORE_ACTIVIDADES, row.id);
          }
        }
      }
    }
  } catch {
    // Ignorar si no existe en IndexedDB
  }

  if (clave) {
    borrarDeLocalStoragePorClave(clave);
  }
}