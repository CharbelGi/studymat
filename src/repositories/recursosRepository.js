import { API } from '../config/api';
import { getJSON, ErrorHttp } from '../services/http';
import { dbLocal } from '../db/local';
import { obtenerLugarGuardado } from '../services/climaLugarService';

// Traductor: JSON de Open-Meteo -> modelo de tu app + nombre del lugar
export function aRecurso(json, lugar = obtenerLugarGuardado()) {
  const actual = json.current_weather ?? json;
  const temp = actual.temperature ?? actual.tempMax;
  const extra =
    actual.windspeed !== undefined
      ? `Viento: ${actual.windspeed} km/h`
      : actual.tempMin !== undefined
      ? `Mínima: ${actual.tempMin}°C`
      : '';

  const nombreLugar = lugar || json.lugar || obtenerLugarGuardado() || null;

  return {
    id: String(actual.time ?? 'actual'),
    lugar: nombreLugar,
    titulo: temp !== undefined ? `${temp}°C` : 'Sin datos',
    descripcion: extra,
    imagen: null,
  };
}

// Open-Meteo entrega los días en arreglos paralelos dentro de datos.daily
function comoLista(datos) {
  if (Array.isArray(datos)) return datos;
  if (datos.daily?.time) {
    return datos.daily.time.map((fecha, i) => ({
      time: fecha,
      tempMax: datos.daily.temperature_2m_max?.[i],
      tempMin: datos.daily.temperature_2m_min?.[i],
      lugar: datos.lugar,
    }));
  }
  return datos.results ?? datos.data ?? [];
}

function normalizarConLugar(item, lugarRespaldo) {
  const lugarFinal = item?.lugar || lugarRespaldo || obtenerLugarGuardado() || null;
  return {
    ...item,
    lugar: lugarFinal,
  };
}

export async function listarRecursos({ signal, lugar } = {}) {
  const db = await dbLocal;
  const lugarResuelto = lugar || obtenerLugarGuardado();

  try {
    const datos = await getJSON(`${API.base}${API.lista}`, { signal });
    const lista = comoLista(datos).map((item) => aRecurso(item, lugarResuelto));

    if (lista.length > 0) {
      const tx = db.transaction('climas', 'readwrite');
      await Promise.all([
        ...lista.map((item) => tx.store.put(normalizarConLugar(item, lugarResuelto))),
        tx.done,
      ]);
    }

    return { datos: lista, origen: 'api' };
  } catch (e) {
    if (e?.name === 'AbortError') throw e;

    const locales = await db.getAll('climas');
    if (Array.isArray(locales) && locales.length > 0) {
      const localesNormalizados = locales.map((item) =>
        normalizarConLugar(item, lugarResuelto)
      );

      // Actualiza en IndexedDB cualquier registro antiguo que no tuviera `lugar`
      const sinLugar = locales.filter((item) => !item?.lugar);
      if (sinLugar.length > 0) {
        try {
          const tx = db.transaction('climas', 'readwrite');
          await Promise.all([
            ...sinLugar.map((item) =>
              tx.store.put(normalizarConLugar(item, lugarResuelto))
            ),
            tx.done,
          ]);
        } catch {
          // Si falla la escritura offline, igual devolvemos los normalizados en memoria
        }
      }

      return { datos: localesNormalizados, origen: 'cache' };
    }

    throw e;
  }
}

export async function obtenerRecurso(id, { signal, lugar } = {}) {
  const db = await dbLocal;
  const lugarResuelto = lugar || obtenerLugarGuardado();

  try {
    const datos = await getJSON(`${API.base}${API.detalle(id)}`, { signal });
    const recurso = normalizarConLugar(aRecurso(datos, lugarResuelto), lugarResuelto);

    if (recurso) {
      await db.put('climas', recurso);
    }

    return { recurso, origen: 'api' };
  } catch (e) {
    if (e?.name === 'AbortError') throw e;

    const encontrado = await db.get('climas', String(id));
    if (encontrado) {
      const normalizado = normalizarConLugar(encontrado, lugarResuelto);
      if (!encontrado.lugar && normalizado.lugar) {
        try {
          await db.put('climas', normalizado);
        } catch {
          // Ignorar error de escritura
        }
      }
      return { recurso: normalizado, origen: 'cache' };
    }

    if (e instanceof ErrorHttp && e.status === 404) return null;
    throw e;
  }
}