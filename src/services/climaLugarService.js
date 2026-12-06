export const CLAVE_LUGAR = 'studymate_lugar_clima_seleccionado';

export const LUGARES_RAPIDOS = [
  { nombre: 'Rayón, Chiapas', lat: 17.206, lon: -93.008 },
  { nombre: 'Tapilula, Chiapas', lat: 17.253, lon: -93.004 },
  { nombre: 'Ixhuatán, Chiapas', lat: 17.287, lon: -93.007 },
  { nombre: 'Pueblo Nuevo Solistahuacán, Chiapas', lat: 17.167, lon: -92.893 },
  { nombre: 'Coapilla, Chiapas', lat: 17.139, lon: -93.149 },
];

export function obtenerLugarGuardado() {
  if (typeof window === 'undefined') return LUGARES_RAPIDOS[0].nombre;
  return localStorage.getItem(CLAVE_LUGAR) || LUGARES_RAPIDOS[0].nombre;
}

export function guardarLugarSeleccionado(nombreLugar) {
  if (typeof window !== 'undefined' && nombreLugar) {
    localStorage.setItem(CLAVE_LUGAR, nombreLugar);
  }
}

export function describirCodigoClima(codigo) {
  if (codigo === 0) return 'Despejado';
  if ([1, 2, 3].includes(codigo)) return 'Parcialmente nublado';
  if ([45, 48].includes(codigo)) return 'Neblina';
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(codigo)) return 'Lluvia';
  if ([71, 73, 75, 77, 85, 86].includes(codigo)) return 'Nieve o aguanieve';
  if ([95, 96, 99].includes(codigo)) return 'Tormenta eléctrica';
  return 'Condición variable';
}

export function obtenerTipoClimaVisual(codigo, tempMax = null) {
  if ([95, 96, 99].includes(codigo)) return 'tormenta';
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(codigo)) return 'lluvia';
  if (typeof tempMax === 'number' && !Number.isNaN(tempMax) && tempMax >= 30) {
    return 'calor';
  }
  if (codigo === 0) return 'sol';
  if ([1, 2, 3, 45, 48].includes(codigo)) return 'nublado';
  return 'variable';
}

export function obtenerMensajeComparacion(estadoClima, lugar) {
  const nombreLugar = lugar ? `en ${lugar}` : 'en este lugar';
  if (estadoClima === 'bien') {
    return `El pronóstico que aparece al lado coincide con el clima real ${nombreLugar}; confirma si todo va igual o agrega un detalle.`;
  }
  return `El pronóstico que aparece al lado no coincide con el clima que está pasando ${nombreLugar}; reporta qué pasa en realidad para señalar el fallo.`;
}

async function resolverCoordenadas(lugarObj) {
  if (lugarObj?.lat && lugarObj?.lon) {
    return lugarObj;
  }

  const geoRes = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      lugarObj.nombre
    )}&count=1&language=es&format=json`
  );
  const geoData = await geoRes.json();
  const primero = geoData?.results?.[0];

  if (!primero) {
    throw new Error('No se encontró ese lugar.');
  }

  return {
    nombre: primero.admin1 ? `${primero.name}, ${primero.admin1}` : primero.name,
    lat: primero.latitude,
    lon: primero.longitude,
  };
}

export async function obtenerPronosticoLugar(nombreLugar) {
  const limpio = (nombreLugar || '').trim();
  if (!limpio) {
    throw new Error('Escribe un lugar para consultar.');
  }

  const predefinido = LUGARES_RAPIDOS.find(
    (item) => item.nombre.toLowerCase() === limpio.toLowerCase()
  );
  const coords = await resolverCoordenadas(predefinido || { nombre: limpio });

  const weatherRes = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`
  );
  const weatherData = await weatherRes.json();
  const daily = weatherData?.daily;

  if (!daily?.time?.length) {
    throw new Error('No se pudo obtener el pronóstico.');
  }

  const tarjetas = daily.time.map((fecha, i) => {
    const max = daily.temperature_2m_max?.[i];
    const min = daily.temperature_2m_min?.[i];
    const code = daily.weather_code?.[i];
    const desc = describirCodigoClima(code);
    return {
      id: fecha,
      titulo: `${coords.nombre} · ${max !== undefined ? `${max}°C` : ''}`.trim(),
      descripcion: `${desc}${min !== undefined ? ` · Mín ${min}°C` : ''}`,
      imagen: '',
      tipoClima: obtenerTipoClimaVisual(code, max),
    };
  });

  return {
    nombreResuelto: coords.nombre,
    tarjetas,
  };
}