import {
  collection,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import {
  guardarReporteEnIndexedDB,
  obtenerReportesLocales,
  sincronizarFotosYComentariosConFirebase,
} from './fotosComentariosIndexedDB';

const COLECCION_REPORTES = 'reportes_clima';

function aMillis(valor) {
  if (!valor) return 0;
  if (typeof valor === 'number' && !Number.isNaN(valor)) return valor;
  if (typeof valor?.toMillis === 'function') return valor.toMillis();
  const parsed = Date.parse(valor);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function suscribirReportesClimaFirebase(onCambio, onError) {
  const q = query(
    collection(db, COLECCION_REPORTES),
    orderBy('creadoEn', 'desc')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const lista = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() || {};
        const fechaMs = aMillis(data.creadoEn) || aMillis(data.fechaCreacion) || Date.now();
        const clave = data.keyUnica || docSnap.id;

        return {
          id: docSnap.id,
          firestoreId: docSnap.id,
          keyUnica: clave,
          ...data,
          fechaMs,
          sincronizado: true,
          leido: data.leido ?? true,
        };
      });

      onCambio?.(lista);
    },
    (error) => {
      console.error('Error en suscripción en tiempo real de reportes:', error);
      onError?.(error);
    }
  );
}

export async function crearReporteClima({
  estadoClima = 'mal',
  comentario = '',
  archivoFoto = null,
  usuario = null,
}) {
  const usuarioActual = usuario || auth.currentUser;

  // 1. Guardar siempre primero en IndexedDB (caché local)
  const guardadoLocal = await guardarReporteEnIndexedDB({
    estadoClima,
    comentario,
    archivoFoto,
    usuarioEmail: usuarioActual?.email || usuarioActual?.displayName || 'Invitado',
    usuarioUid: usuarioActual?.uid || null,
  });

  // 2. Si hay sesión activa y conexión, mandar a Firestore desde lo local
  let sincronizado = false;
  if (usuarioActual && (typeof navigator === 'undefined' || navigator.onLine)) {
    const resSync = await sincronizarFotosYComentariosConFirebase();
    sincronizado = (resSync?.sincronizados || 0) > 0;
  }

  return {
    ...guardadoLocal,
    sincronizado,
  };
}

export async function listarReportesClima() {
  return await obtenerReportesLocales();
}