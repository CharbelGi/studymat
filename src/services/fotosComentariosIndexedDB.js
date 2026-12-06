import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { dbLocal } from '../db/local';
import {
  guardarImagenPendienteEnDB,
  obtenerImagenPendientePorReporte,
  eliminarImagenPendientePorReporte,
  subirImagenPendiente,
} from './imagenesPendientesService';

const STORE_REPORTES = 'reportes';
const COLECCION_FIRESTORE = 'reportes_clima';

export async function guardarReporteEnIndexedDB({
  estadoClima = 'mal',
  comentario = '',
  archivoFoto = null,
  usuarioEmail = 'Invitado',
  usuarioUid = null,
}) {
  const database = await dbLocal;
  const keyUnica = `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const creadoEn = new Date().toISOString();

  // 1. Guarda primero el reporte en `reportes` para obtener su `id` local
  const registroBase = {
    keyUnica,
    estadoClima,
    comentario: (comentario || '').trim(),
    tieneFotoLocal: Boolean(archivoFoto),
    nombreFotoLocal: archivoFoto?.name || null,
    previewLocalUrl: null,
    imagenUrl: null,
    fotoPendiente: Boolean(archivoFoto),
    usuarioEmail,
    usuarioUid,
    sincronizado: false,
    firestoreId: null,
    creadoEn,
  };

  const id = await database.add(STORE_REPORTES, registroBase);

  // 2. Si lleva foto, la comprime y la guarda en `imagenesPendientes` ligada al `id` del reporte
  let registroFinal = { ...registroBase, id };
  if (archivoFoto) {
    const fotoGuardada = await guardarImagenPendienteEnDB(database, {
      reporteLocalId: id,
      keyUnica,
      archivoFoto,
      usuarioUid,
    });

    registroFinal = {
      ...registroFinal,
      nombreFotoLocal: fotoGuardada.nombreFotoLocal,
      previewLocalUrl: fotoGuardada.previewLocalUrl,
      tieneFotoLocal: fotoGuardada.tieneFotoLocal,
    };
    await database.put(STORE_REPORTES, registroFinal);
  }

  return registroFinal;
}

export async function obtenerReportesLocales() {
  const database = await dbLocal;
  const lista = await database.getAll(STORE_REPORTES);
  return lista.sort((a, b) => (b.creadoEn || '').localeCompare(a.creadoEn || ''));
}

export async function marcarReporteSincronizado(
  idLocal,
  firestoreId,
  imagenUrl = null
) {
  const database = await dbLocal;
  const actual = await database.get(STORE_REPORTES, idLocal);
  if (!actual) return null;

  const actualizado = {
    ...actual,
    sincronizado: true,
    firestoreId,
    imagenUrl: imagenUrl || actual.imagenUrl || null,
    fotoPendiente: false,
    usuarioEmail: auth.currentUser?.email || actual.usuarioEmail || 'Invitado',
    usuarioUid: auth.currentUser?.uid || actual.usuarioUid || null,
  };

  await database.put(STORE_REPORTES, actualizado);
  return actualizado;
}

let sincronizandoReportes = false;

export async function sincronizarFotosYComentariosConFirebase() {
  const usuario = auth.currentUser;

  if (!usuario) {
    return { sincronizados: 0, motivo: 'sin_sesion' };
  }

  if (!navigator.onLine) {
    return { sincronizados: 0, motivo: 'sin_conexion' };
  }

  const database = await dbLocal;
  const locales = await obtenerReportesLocales();
  const pendientes = locales.filter((item) => !item.sincronizado);
  let sincronizados = 0;

  for (const item of pendientes) {
    try {
      const pendienteImg = await obtenerImagenPendientePorReporte(database, item.id);
      const dataUrlParaSubir =
        pendienteImg?.previewLocalUrl || item.previewLocalUrl || null;

      let imagenUrl = item.imagenUrl || null;
      if (!imagenUrl && dataUrlParaSubir) {
        imagenUrl = await subirImagenPendiente(dataUrlParaSubir);
      }

      let firestoreId = item.firestoreId || null;

      if (!firestoreId) {
        const docRef = await addDoc(collection(db, COLECCION_FIRESTORE), {
          estadoClima: item.estadoClima === 'bien' ? 'bien' : 'mal',
          comentario: item.comentario || '',
          tieneFotoLocal: Boolean(item.tieneFotoLocal),
          nombreFotoLocal: item.nombreFotoLocal || null,
          imagenUrl,
          fotoUrl: imagenUrl,
          autorUid: usuario.uid,
          autorEmail: usuario.email || null,
          autorNombre: usuario.displayName || usuario.email || 'Usuario',
          idLocal: item.id,
          keyUnica: item.keyUnica,
          creadoEnLocal: item.creadoEn,
          creadoEnFirestore: serverTimestamp(),
        });
        firestoreId = docRef.id;
      }

      await marcarReporteSincronizado(item.id, firestoreId, imagenUrl);
      await eliminarImagenPendientePorReporte(database, item.id);
      sincronizados += 1;
    } catch (error) {
      console.error('Error al sincronizar reporte o imagen:', error);
    }

    return { sincronizados, motivo: 'ok' };

  } finally {
    sincronizandoReportes = false;
  }
}
