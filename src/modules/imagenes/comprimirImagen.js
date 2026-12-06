// src/modules/imagenes/comprimirImagen.js

function cargarImagenFallback(archivo) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

// Reduce la foto a 1024 px como máximo y la pasa a JPEG (unos 100–200 KB)
export async function comprimirImagen(archivo, maximo = 1024) {
  if (!archivo) return null;

  let origen;
  let ancho;
  let alto;

  if (typeof createImageBitmap === 'function') {
    origen = await createImageBitmap(archivo);
    ancho = origen.width;
    alto = origen.height;
  } else {
    origen = await cargarImagenFallback(archivo);
    ancho = origen.naturalWidth || origen.width;
    alto = origen.naturalHeight || origen.height;
  }

  const escala = Math.min(1, maximo / Math.max(ancho, alto));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(ancho * escala));
  canvas.height = Math.max(1, Math.round(alto * escala));

  const ctx = canvas.getContext('2d');
  ctx.drawImage(origen, 0, 0, canvas.width, canvas.height);

  if (typeof origen.close === 'function') {
    origen.close();
  }

  return new Promise((resolver, rechazar) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          rechazar(new Error('No se pudo comprimir la imagen'));
          return;
        }
        resolver(blob);
      },
      'image/jpeg',
      0.7
    );
  });
}