const CACHE_PREFIX = 'studymate_dia_pronostico_v4_';

export const LUGARES_CLASE_RAPIDOS = [
  { id: 'rayon', nombre: 'Rayón, Chiapas', lat: 17.2067, lon: -93.0053 },
  { id: 'tapilula', nombre: 'Tapilula, Chiapas', lat: 17.2667, lon: -93.0089 },
];

export function interpretarCondicionMeteo(code) {
  if (code === 0) {
    return { estado: 'Soleado', llueve: false, soleado: true, tipo: 'soleado' };
  }
  if (code === 1) {
    return { estado: 'Mayormente soleado', llueve: false, soleado: true, tipo: 'soleado' };
  }
  if (code === 2) {
    return { estado: 'Parcialmente nublado', llueve: false, soleado: false, tipo: 'parcial' };
  }
  if (code === 3) {
    return { estado: 'Nublado', llueve: false, soleado: false, tipo: 'nublado' };
  }
  if ([45, 48].includes(code)) {
    return { estado: 'Neblina', llueve: false, soleado: false, tipo: 'niebla' };
  }
  if ([51, 53, 55, 56, 57].includes(code)) {
    return { estado: 'Llovizna', llueve: true, soleado: false, tipo: 'lluvia' };
  }
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    return { estado: 'Lluvia', llueve: true, soleado: false, tipo: 'lluvia' };
  }
  if ([95, 96, 99].includes(code)) {
    return { estado: 'Tormenta', llueve: true, soleado: false, tipo: 'tormenta' };
  }
  return { estado: 'Variable', llueve: false, soleado: false, tipo: 'parcial' };
}

export function aFechaISO(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatearEtiquetaDia(fechaISO) {
  if (!fechaISO) return 'Hoy';
  const hoyISO = aFechaISO(new Date());
  const manana = new Date();
  manana.setDate(manana.getDate() + 1);
  const mananaISO = aFechaISO(manana);

  if (fechaISO === hoyISO) return 'Hoy';
  if (fechaISO === mananaISO) return 'Mañana';

  const partes = fechaISO.split('-').map(Number);
  if (partes.length !== 3) return fechaISO;
  const [y, m, d] = partes;
  const fechaLocal = new Date(y, m - 1, d);
  const texto = fechaLocal.toLocaleDateString('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export async function buscarZonasPorNombre(query) {
  if (!query || query.trim().length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    query.trim()
  )}&count=6&language=es&format=json`;

  const res = await fetch(url);
  if (!res.ok) return [];
  const data = await res.json();

  return (data.results || []).map((item) => ({
    id: `${item.id}`,
    nombre: [item.name, item.admin1, item.country].filter(Boolean).join(', '),
    lat: item.latitude,
    lon: item.longitude,
  }));
}

export function obtenerUbicacionActual() {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocalización no disponible'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        let nombreLugar = 'Mi ubicación actual';

        try {
          const geoUrl = `https://geocoding-api.open-meteo.com/v1/reverse?latitude=${latitude}&longitude=${longitude}&count=1&language=es&format=json`;
          const geoRes = await fetch(geoUrl);
          if (geoRes.ok) {
            const geoData = await geoRes.json();
            const lugar = geoData.results?.[0];
            if (lugar) {
              nombreLugar = [lugar.name, lugar.admin1].filter(Boolean).join(', ');
            }
          }
        } catch {
          // Conserva nombre por defecto si falla el inverso
        }

        resolve({
          id: `gps-${latitude.toFixed(3)}-${longitude.toFixed(3)}`,
          nombre: nombreLugar,
          lat: latitude,
          lon: longitude,
        });
      },
      () => reject(new Error('Permiso de ubicación denegado')),
      { timeout: 8000 }
    );
  });
}

export async function obtenerPronosticoPorFecha(zona, fechaISO = aFechaISO()) {
  if (!zona?.lat || !zona?.lon) return null;

  const fechaObjetivo = fechaISO || aFechaISO();
  const etiquetaDia = formatearEtiquetaDia(fechaObjetivo);
  const cacheKey = `${CACHE_PREFIX}${zona.lat.toFixed(3)}_${zona.lon.toFixed(3)}`;

  let cacheData = null;
  try {
    const raw = localStorage.getItem(cacheKey);
    cacheData = raw ? JSON.parse(raw) : null;
  } catch {
    cacheData = null;
  }

  let data = cacheData;

  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${zona.lat}&longitude=${zona.lon}` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum` +
    `&forecast_days=7&timezone=auto`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Error Open-Meteo');
    data = await res.json();
    try {
      localStorage.setItem(cacheKey, JSON.stringify(data));
    } catch {
      // Ignora error de cuota
    }
  } catch {
    if (!data) return null;
  }

  const fechas = data.daily?.time || [];
  const idxDia = fechas.indexOf(fechaObjetivo);

  if (idxDia === -1) {
    return {
      zonaNombre: zona.nombre,
      fecha: fechaObjetivo,
      etiquetaDia,
      disponible: false,
      mensajeSinPronostico: `Sin pronóstico disponible para ${etiquetaDia} (${fechaObjetivo}). Elige una fecha dentro de los próximos 7 días.`,
    };
  }

  const codigoDia = data.daily.weather_code?.[idxDia] ?? 0;
  const condDia = interpretarCondicionMeteo(codigoDia);
  const lluviaMmDia = data.daily.precipitation_sum?.[idxDia] ?? 0;
  const probLluviaDia = data.daily.precipitation_probability_max?.[idxDia] ?? 0;
  const tempMaxDia = Math.round(data.daily.temperature_2m_max?.[idxDia] ?? 0);
  const tempMinDia = Math.round(data.daily.temperature_2m_min?.[idxDia] ?? 0);

  const estaLloviendo = condDia.llueve || lluviaMmDia > 0;
  const estaSoleado = Boolean(condDia.soleado) && !estaLloviendo;

  return {
    zonaNombre: zona.nombre,
    fecha: fechaObjetivo,
    etiquetaDia,
    disponible: true,
    estado: condDia.estado,
    tipo: condDia.tipo,
    estaSoleado,
    estaLloviendo,
    probLluvia: probLluviaDia,
    precipitacion: lluviaMmDia,
    tempMax: tempMaxDia,
    tempMin: tempMinDia,
  };
}