// Datos inventados para el modo de prueba. Se arman alrededor de la fecha de hoy,
// para que siempre haya un entrenamiento en curso con ajustes a la vista.

import { aISO, sumar, diaSemana, lunesDe, recorrer } from './motor.js';
import { vacio } from './datos.js';

const x = (e, s, r, kg = null, mas = {}) => ({ e, s, r, kg, ...mas });

export function estadoDemo(hoy = aISO()) {
  const est = vacio();
  const inicio = sumar(lunesDe(hoy), -21);

  // Rutina por distancia a hoy: 0 = hoy, 6 = ayer.
  const rutina = [
    [x('prensa', 3, 12, 40), x('extRodilla', 3, 12, 15), x('abductores', 3, 15, 25), x('gluteoMayorCuad', 3, 12), x('pantorrillaPie', 3, 15), x('core', 3, 30)],
    [x('jalon', 3, 12, 20), x('remo', 3, 12, 6), x('pressPectoral', 3, 10, 15), x('tricepsPolea', 3, 12, 10), x('core', 3, 30)],
    [x('extRodilla', 3, 12, 15), x('flexRodillaSentada', 3, 12, 20), x('gluteoMedioCuad', 3, 12), x('bulgara', 3, 8), x('flexPie', 2, 15)],
    [],
    [x('jalonNeutro', 3, 12, 20), x('elevLateral', 3, 12, 3), x('bicepsMartillo', 3, 12, 5), x('pressFrances', 3, 10, 5), x('core', 3, 30)],
    [x('prensa', 3, 12, 40), x('flexRodillaAcostada', 3, 10, 15), x('aductores', 3, 15, 25), x('pantorrillaSentada', 3, 15, 20)],
    [x('extRodilla', 3, 12, 15), x('abductores', 3, 15, 25), x('gluteoMayorPie', 3, 12), x('inversionPie', 2, 15)],
  ];
  const dias = {};
  const base = diaSemana(hoy);
  rutina.forEach((lista, i) => { dias[((base - 1 + i) % 7) + 1] = lista; });

  est.info = {
    nombre: 'Sofía', trato: 'f', color: 'petroleo', entrenador: 'Andrés', entrenadorTrato: 'm', entrenadorColor: 'petroleo',
    objetivo: { texto: 'Fortalecer pierna y glúteo para pasar de 40 a 60 kg en prensa', medida: 'Prensa, mejor serie de 10', unidad: 'kg', desde: 40, meta: 60 },
    reglas: { margen: 10, cambio: 50, vence: 7, auto: true },
  };
  est.plan = {
    inicio,
    fases: [
      { id: 'f1', nombre: 'Base', semanas: 5, dias },
      { id: 'f2', nombre: 'Fuerza', semanas: 5, dias },
      { id: 'f3', nombre: 'Consolidar', semanas: 2, dias },
    ],
  };
  est.catalogo = { ej: {} };

  // Tres semanas cumplidas casi al pie de la letra.
  let azar = 7;
  const dado = () => (azar = (azar * 16807) % 2147483647) / 2147483647;
  const ayer = sumar(hoy, -1);
  for (let d = inicio; d < hoy; d = sumar(d, 1)) {
    const items = recorrer(est, d, 0)[d].items;
    if (!items.length) continue;
    if (dado() < 0.12 && d !== ayer) continue; // algún día faltó
    const hora = new Date(...d.split('-').map((n, i) => +n - (i === 1 ? 1 : 0)), 7, 10).getTime();
    const reg = { plan: items, inicio: hora, ultima: hora + 52 * 60000, fin: hora + 53 * 60000, esfuerzo: dado() < 0.6 ? 2 : 3, items: {} };
    for (const it of items) {
      const series = {};
      for (let n = 1; n <= it.s; n++) {
        let r = it.r + (dado() < 0.18 ? -1 : dado() < 0.12 ? 1 : 0);
        if (d === ayer && it.e === 'extRodilla') r = 15; // ayer hizo de más: hoy baja
        if (d === ayer && it.e === 'abductores') r = 25; // ayer se pasó mucho: hoy cambia
        series[n] = { r, kg: it.kg ?? null, t: hora + n * 120000 };
      }
      reg.items[it.e] = { series };
    }
    est.registros[d] = reg;
  }
  est.registros[ayer] && (est.registros[ayer].nota = 'Me sentí con mucha energía, por eso subí en extensión y abductores.');

  // Hoy: entrenamiento a medias.
  const hoyItems = recorrer(est, hoy, 0)[hoy].items;
  const ahora = Date.now();
  est.registros[hoy] = {
    plan: hoyItems, inicio: ahora - 14 * 60000, ultima: ahora - 60000,
    items: {
      prensa: { series: { 1: { r: 12, kg: 40, t: ahora - 13 * 60000 }, 2: { r: 14, kg: 40, t: ahora - 10 * 60000 }, 3: { r: 17, kg: 40, t: ahora - 7 * 60000 } } },
      extRodilla: { series: { 1: { r: hoyItems.find((i) => i.e === 'extRodilla')?.r || 9, kg: 15, t: ahora - 60000 } } },
    },
  };
  est.ajustes[hoy] = { mensaje: 'Hoy suave en rodilla. Si la prensa se siente fácil, no subas: avísame.' };
  [40, 42.5, 45].forEach((v, i) => { est.medidas[sumar(inicio, i * 7 + 2)] = { v }; });
  return est;
}
