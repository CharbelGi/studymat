// src/config/cloudinary.js
// Cloudinary › Settings › Upload › Upload presets › modo "Unsigned"
export const CLOUD_NAME = 'q1k0ofxw';
export const UPLOAD_PRESET = 'study_mate';

export const imagenesActivas =
  Boolean(CLOUD_NAME) &&
  CLOUD_NAME !== 'TU_CLOUD_NAME' &&
  Boolean(UPLOAD_PRESET) &&
  UPLOAD_PRESET !== 'TU_PRESET_SIN_FIRMA';

export async function subirImagenACloudinary(archivoODataUrl) {
  if (!archivoODataUrl) return null;

  if (!imagenesActivas) {
    throw new Error(
      'Cloudinary no está configurado: revisa CLOUD_NAME y UPLOAD_PRESET en src/config/cloudinary.js.'
    );
  }

  const formData = new FormData();
  formData.append('file', archivoODataUrl);
  formData.append('upload_preset', UPLOAD_PRESET);

  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`;
  const respuesta = await fetch(endpoint, {
    method: 'POST',
    body: formData,
  });

  if (!respuesta.ok) {
    const detalle = await respuesta.text();
    throw new Error(`Error al subir imagen a Cloudinary: ${detalle}`);
  }

  const data = await respuesta.json();
  return data.secure_url || data.url || null;
}

export const CLOUD_NAME = 'q1k0ofxw'
export const UPLOAD_PRESET = 'study_mate'
 
export const imagenesActivas = CLOUD_NAME !== 'TU_CLOUD_NAME'

