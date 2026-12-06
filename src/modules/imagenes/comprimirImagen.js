// Reduce la foto a 1024 px como máximo y la pasa a JPEG (unos 100–200 KB)
export async function comprimirImagen(archivo, maximo = 1024) {
  const imagen = await createImageBitmap(archivo)
  const escala = Math.min(1, maximo / Math.max(imagen.width, imagen.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(imagen.width * escala)
  canvas.height = Math.round(imagen.height * escala)
  canvas.getContext('2d').drawImage(imagen, 0, 0, canvas.width, canvas.height)
  return new Promise((resolver) => canvas.toBlob(resolver, 'image/jpeg', 0.7))
}
