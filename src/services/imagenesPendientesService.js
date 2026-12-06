// src/services/imagenesPendientesService.js
import { comprimirImagen } from '../modules/imagenes/comprimirImagen';
import { subirImagenACloudinary, imagenesActivas } from '../config/cloudinary';

const STORE_IMAGENES = 'imagenesPendientes';

function blobADataUrl(blob) {
  return new Promise((resolve, reject) => {
    if (!blob) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function guardarImagenPendienteEnDB(
  db,
  { reporteLocalId, keyUnica, archivoFoto, usuarioUid = null }
) {
  if (!archivoFoto) {
    return {
      previewLocalUrl: null,
      nombreFotoLocal: null,
      tieneFotoLocal: false,
      imagenPendienteId: null,
    };
  }

  let blobComprimido = archivoFoto;
  try {
    const comprimida = await comprimirImagen(archivoFoto, 1024);
    if (comprimida) {
      blobComprimido = comprimida;
    }
  } catch {
    blobComprimido = archivoFoto;
  }

  const nombreBase = (archivoFoto.name || 'foto').replace(/\.[^/.]+$/, '');
  const nombreFotoLocal = `${nombreBase}.jpg`;
  const archivoFinal = new File([blobComprimido], nombreFotoLocal, {
    type: 'image/jpeg',
  });
  const previewLocalUrl = await blobADataUrl(archivoFinal);

  let imagenPendienteId = null;
  if (db.objectStoreNames.contains(STORE_IMAGENES)) {
    imagenPendienteId = await db.add(STORE_IMAGENES, {
      reporteLocalId,
      keyUnica,
      usuarioUid,
      nombreFotoLocal,
      previewLocalUrl,
      creadoEn: new Date().toISOString(),
    });
  }

  return {
    previewLocalUrl,
    nombreFotoLocal,
    tieneFotoLocal: true,
    imagenPendienteId,
  };
}

export async function obtenerImagenPendientePorReporte(db, reporteLocalId) {
  if (!db.objectStoreNames.contains(STORE_IMAGENES)) return null;
  const todas = await db.getAll(STORE_IMAGENES);
  return todas.find((img) => img.reporteLocalId === reporteLocalId) || null;
}

export async function eliminarImagenPendientePorReporte(db, reporteLocalId) {
  if (!db.objectStoreNames.contains(STORE_IMAGENES)) return;
  const todas = await db.getAll(STORE_IMAGENES);
  const coinciden = todas.filter((img) => img.reporteLocalId === reporteLocalId);
  for (const img of coinciden) {
    await db.delete(STORE_IMAGENES, img.id);
  }
}

export async function subirImagenPendiente(previewLocalUrl) {
  if (!previewLocalUrl || !imagenesActivas) return null;
  return await subirImagenACloudinary(previewLocalUrl);
}