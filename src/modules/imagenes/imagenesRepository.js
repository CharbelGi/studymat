import { doc, updateDoc } from 'firebase/firestore'
import { CLOUD_NAME, UPLOAD_PRESET } from '../../config/cloudinary.js'
import { db } from '../../config/firebase.js'
import { dbLocal } from '../../db/local.js'
import { comprimirImagen } from './comprimirImagen.js'
 
// Bandeja de salida: la foto espera en IndexedDB hasta que haya red
export async function guardarImagenPendiente(comentarioId, archivo) {
  const blob = await comprimirImagen(archivo)
  const local = await dbLocal
  await local.put('imagenesPendientes', { id: comentarioId, blob, fecha: Date.now() })
  sincronizarImagenes()
}
 
export async function subirACloudinary(blob) {
  
  const datos = new FormData()
  datos.append('file', blob)
  datos.append('upload_preset', UPLOAD_PRESET)
  const url = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`
  const respuesta = await fetch(url, { method: 'POST', body: datos })
  if (!respuesta.ok) throw new Error(`Cloudinary respondió ${respuesta.status}`)
  return (await respuesta.json()).secure_url
}

let sincronizando = false // candado: evita subir la misma foto dos veces
 
export async function sincronizarImagenes() {
  if (sincronizando || !navigator.onLine) return
  sincronizando = true
  try {
    const local = await dbLocal
    for (const pendiente of await local.getAll('imagenesPendientes')) {
      const url = await subirACloudinary(pendiente.blob)
      updateDoc(doc(db, 'comentarios', pendiente.id), { imagen: 'subida', imagenUrl: url })
        .catch((error) => console.error('No se guardó la URL:', error.code))
      await local.delete('imagenesPendientes', pendiente.id)
    }
  } catch (error) {
    console.error('Fotos pendientes:', error.message) // se reintenta después
  } finally {
    sincronizando = false
  }
}
 
export function iniciarSincronizacionImagenes() {
  sincronizarImagenes() // al abrir la app
  window.addEventListener('online', sincronizarImagenes) // al volver la red
}
