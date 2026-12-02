import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { dbLocal } from '../db/local';

const STORE_ACTIVIDADES = 'actividades';

const TIPO_LABEL = {
  tarea: 'Tarea',
  examen: 'Examen',
  practica: 'Práctica',
};

export async function guardarActividad({
  tipo,
  titulo,
  materia,
  fechaEntrega,
  modalidad,
  urgente,
  usuarioActual,
}) {
  const user = usuarioActual || auth.currentUser || null;
  const conectado = typeof navigator !== 'undefined' ? navigator.onLine : true;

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
  let registroFinal = { ...nuevaActividad };

  if (dbInst.objectStoreNames.contains(STORE_ACTIVIDADES)) {
    const idLocal = await dbInst.add(STORE_ACTIVIDADES, nuevaActividad);
    registroFinal.id = idLocal;
  }

  if (user && conectado) {
    const ref = await addDoc(collection(db, 'actividades'), {
      tipo: nuevaActividad.tipo,
      titulo: nuevaActividad.titulo,
      materia: nuevaActividad.materia,
      fechaEntrega: nuevaActividad.fechaEntrega,
      modalidad: nuevaActividad.modalidad,
      urgente: nuevaActividad.urgente,
      completada: nuevaActividad.completada,
      usuarioUid: user.uid,
      usuarioEmail: user.email,
      creadoEn: serverTimestamp(),
    });

    registroFinal = {
      ...registroFinal,
      firestoreId: ref.id,
      sincronizado: true,
    };

    if (dbInst.objectStoreNames.contains(STORE_ACTIVIDADES)) {
      await dbInst.put(STORE_ACTIVIDADES, registroFinal);
    }

    return {
      actividad: registroFinal,
      aviso: {
        tipo: 'success',
        texto: `${TIPO_LABEL[tipo]} guardado y sincronizado en Firestore.`,
      },
    };
  }

  if (!user) {
    return {
      actividad: registroFinal,
      aviso: {
        tipo: 'warning',
        texto: `${TIPO_LABEL[tipo]} guardado en local. Inicia sesión con Google para sincronizarlo.`,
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