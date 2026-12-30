// Motor de la ruta: decide qué toca cada día según el plan y lo que ya se hizo.
// No toca la pantalla ni la base de datos, así que se puede probar solo.
//
// La idea: cada ejercicio lleva una cuenta de lo que se hizo por encima del plan.
//   - Si el sobrante pasa el margen, la próxima vez que salga ese ejercicio BAJA.
//   - Si el sobrante es muy grande, la próxima vez se CAMBIA por otra zona.
//   - Hacer menos nunca sube la carga sola: eso lo decide el entrenador.

import { catalogoDe } from './catalogo.js';

export const REGLAS = {
  margen: 10, // % por encima del plan que se deja pasar
  cambio: 50, // % a partir del cual se cambia el ejercicio en vez de bajarlo
  vence: 7, // días que se recuerda un sobrante
  auto: true, // true: se aplica solo. false: espera el visto bueno del entrenador
};

/* ---------- Fechas (siempre locales, como texto AAAA-MM-DD) ---------- */
const dos = (n) => String(n).padStart(2, '0');
export const aISO = (d = new Date()) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
export const aFecha = (iso) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d, 12); };
export const sumar = (iso, n) => { const d = aFecha(iso); d.setDate(d.getDate() + n); return aISO(d); };
export const entre = (a, b) => Math.round((aFecha(b) - aFecha(a)) / 86400000);
export const diaSemana = (iso) => ((aFecha(iso).getDay() + 6) % 7) + 1; // 1 = lunes
export const lunesDe = (iso) => sumar(iso, 1 - diaSemana(iso));

/* ---------- Plan ---------- */
export function faseEn(plan, fecha) {
  if (!plan?.fases?.length || !plan.inicio) return null;
  let n = Math.floor(entre(plan.inicio, fecha) / 7);
  if (n < 0) return null;
  const semanaTotal = n + 1;
  for (let i = 0; i < plan.fases.length; i++) {
    const f = plan.fases[i];
    // La última fase sigue vigente hasta que el entrenador cree otra.
    if (n < f.semanas || i === plan.fases.length - 1) return { fase: f, i, semana: n + 1, semanaTotal };
    n -= f.semanas;
  }
  return null;
}
export const semanasTotales = (plan) => (plan?.fases || []).reduce((t, f) => t + (+f.semanas || 0), 0);
export const itemsDelPlan = (plan, fecha) => faseEn(plan, fecha)?.fase.dias?.[diaSemana(fecha)] || [];

/* ---------- Carga ---------- */
export const vol = (x) => (x ? (x.s || 0) * (x.r || 0) : 0);
const factor = (kg, kgBase) => (kg > 0 && kgBase > 0 ? kg / kgBase : 1);
export const listaSeries = (h) => Object.entries(h?.series || {})
  .filter(([, s]) => s).map(([n, s]) => ({ n: +n, ...s })).sort((a, b) => a.n - b.n);
// Repeticiones hechas. Si se levantó más peso del previsto, cuentan proporcionalmente más.
export const volHecho = (h, kgBase) => listaSeries(h).reduce((t, s) => t + s.r * factor(s.kg, kgBase), 0);

// Busca series x repeticiones que se acerquen a la meta sin pasar del plan original.
export function bajar(s, r, meta) {
  let mejor = { s: 1, r: Math.max(1, Math.ceil(r / 2)) };
  let dif = Infinity;
  for (let a = s; a >= 1; a--) {
    for (let b = r; b >= Math.max(1, Math.ceil(r / 2)); b--) {
      if (a * b >= s * r) continue;
      const d = Math.abs(a * b - meta);
      if (d < dif - 1e-9) { dif = d; mejor = { s: a, r: b }; }
    }
  }
  return mejor;
}

// Elige con qué reemplazar. Primero lo que dejó dicho el entrenador; si no dijo nada,
// solo usa ejercicios que ya están en su plan, del mismo tren y de otra zona.
function reemplazo(estado, cat, fecha, it, ocupados, zonasDia, saldos) {
  const fase = faseEn(estado.plan, fecha)?.fase;
  const enPlan = new Map();
  for (const [d, lista] of Object.entries(fase?.dias || {})) {
    for (const p of lista) {
      const x = enPlan.get(p.e) || { ...p, dias: [] };
      x.dias.push(+d);
      enPlan.set(p.e, x);
    }
  }
  const sacar = (p) => ({ e: p.e, s: p.s, r: p.r, kg: p.kg ?? null });
  if (it.alt && cat[it.alt] && !ocupados.has(it.alt)) {
    const p = enPlan.get(it.alt);
    if (p) return sacar(p);
    const mismaUnidad = cat[it.alt].u === cat[it.e]?.u;
    return { e: it.alt, s: it.s, r: mismaUnidad ? it.r : cat[it.alt].u === 'seg' ? 30 : 12, kg: null };
  }
  const hoy = diaSemana(fecha);
  const lejania = (p) => Math.min(...p.dias.map((d) => { const x = Math.abs(d - hoy); return Math.min(x, 7 - x); }));
  const opciones = [...enPlan.values()].filter((p) => !ocupados.has(p.e) && cat[p.e] && cat[it.e]
    && cat[p.e].t === cat[it.e].t && cat[p.e].z !== cat[it.e].z && !saldos[p.e]);
  opciones.sort((a, b) => (zonasDia.has(cat[a.e].z) - zonasDia.has(cat[b.e].z)) || (lejania(b) - lejania(a)));
  return opciones.length ? sacar(opciones[0]) : null;
}

// Lo que toca en una fecha: plan + cuenta de sobrantes + cambios a mano del entrenador.
export function prescribir(estado, fecha, saldos, reglas, cat = catalogoDe(estado)) {
  const base = itemsDelPlan(estado.plan, fecha);
  const aj = estado.ajustes?.[fecha] || {};
  const ocupados = new Set([...base.map((x) => x.e), ...(aj.extra || []).map((x) => x.e)]);
  const zonasDia = new Set(base.map((x) => cat[x.e]?.z));
  const salida = [];

  for (const p of base) {
    const orig = { s: p.s, r: p.r, kg: p.kg ?? null };
    const it = { e: p.e, ...orig, base: orig, tipo: 'igual' };
    const mano = aj.items?.[p.e];
    const sal = saldos[p.e];

    if (mano) {
      it.mano = true;
      if (mano.plan) it.perdon = true;
      else if (mano.quitar) it.tipo = 'quitado';
      else if (mano.por) {
        const m = { s: mano.por.s, r: mano.por.r, kg: mano.por.kg ?? null };
        ocupados.add(mano.por.e);
        salida.push({ e: mano.por.e, ...m, base: m, tipo: 'cambio', mano: true, de: p.e, deBase: orig });
        continue;
      } else {
        const m = { s: mano.s, r: mano.r, kg: mano.kg ?? null };
        Object.assign(it, m, { tipo: 'fijo' });
        // Si el entrenador pide más que el plan, eso no cuenta como sobrante.
        const pideMas = vol(m) * factor(m.kg, orig.kg) > vol(orig);
        if (pideMas) { it.base = m; it.antes = orig; }
      }
      salida.push(it);
      continue;
    }

    const exceso = sal ? (sal.extra / Math.max(1, vol(orig))) * 100 : 0;
    if (exceso > reglas.margen) {
      const motivo = { extra: Math.round(sal.extra), fecha: sal.fecha, peso: !!sal.peso };
      let nuevo = null;
      if (exceso >= reglas.cambio) {
        const otro = reemplazo(estado, cat, fecha, p, ocupados, zonasDia, saldos);
        if (otro) nuevo = { ...otro, base: { s: otro.s, r: otro.r, kg: otro.kg }, tipo: 'cambio', de: p.e, deBase: orig, motivo };
      }
      if (!nuevo) {
        const meta = Math.max(vol(orig) - sal.extra, vol(orig) * (1 - reglas.cambio / 100));
        nuevo = { ...it, ...bajar(p.s, p.r, meta), tipo: 'baja', motivo };
      }
      if (reglas.auto) {
        if (nuevo.de) { ocupados.add(nuevo.e); zonasDia.add(cat[nuevo.e]?.z); }
        salida.push(nuevo);
      } else salida.push({ ...it, propuesta: nuevo });
      continue;
    }
    salida.push(it);
  }

  for (const x of aj.extra || []) {
    const m = { s: x.s, r: x.r, kg: x.kg ?? null };
    salida.push({ e: x.e, ...m, base: m, tipo: 'agregado', mano: true });
  }
  return salida;
}

// Recorre día por día desde el inicio y arrastra la cuenta de sobrantes.
// Los días futuros se calculan suponiendo que se cumple lo que toca.
export function recorrer(estado, hoy, adelante = 21) {
  const reglas = { ...REGLAS, ...(estado.info?.reglas || {}) };
  const cat = catalogoDe(estado);
  const regs = estado.registros || {};
  const primeras = [hoy, estado.plan?.inicio, ...Object.keys(regs)].filter(Boolean).sort();
  let d = primeras[0];
  const tope = sumar(hoy, -200);
  if (d < tope) d = tope;
  const fin = sumar(hoy, adelante);
  const saldos = {};
  const dias = {};

  const mover = (e, delta, fecha, peso) => {
    const s = saldos[e] || { extra: 0, fecha };
    const extra = s.extra + delta;
    if (extra <= 0.01) delete saldos[e];
    else saldos[e] = { extra, fecha: delta > 0 ? fecha : s.fecha, peso: delta > 0 ? peso : s.peso };
  };

  for (; d <= fin; d = sumar(d, 1)) {
    for (const e of Object.keys(saldos)) if (entre(saldos[e].fecha, d) > reglas.vence) delete saldos[e];
    const reg = regs[d];
    // Los días pasados conservan la foto de lo que tocaba, aunque el plan cambie después.
    const items = d < hoy && reg?.plan ? reg.plan : prescribir(estado, d, saldos, reglas, cat);
    dias[d] = { fecha: d, items, reg };

    const vistos = new Set();
    for (const it of items) {
      vistos.add(it.e);
      if (it.de) mover(it.de, -vol(it.deBase), d);
      if (it.perdon) delete saldos[it.e];
      const h = reg?.items?.[it.e];
      const plena = it.tipo === 'quitado' ? 0 : it.s * it.r * factor(it.kg, it.base.kg);
      let hecho;
      // Una propuesta sin aprobar se cuenta como si se fuera a aprobar, para no proponer lo mismo dos veces.
      if (d > hoy) hecho = it.propuesta ? (it.propuesta.de ? 0 : vol(it.propuesta)) : plena;
      else {
        hecho = volHecho(h, it.base.kg);
        const abierto = d === hoy && !reg?.fin && it.tipo !== 'quitado';
        if (abierto) hecho += Math.max(0, it.s - listaSeries(h).length) * it.r * factor(it.kg, it.base.kg);
      }
      const peso = listaSeries(h).some((s) => factor(s.kg, it.base.kg) > 1);
      mover(it.e, hecho - vol(it.base), d, peso);
    }
    for (const [e, h] of Object.entries(reg?.items || {})) if (!vistos.has(e)) mover(e, volHecho(h), d);
  }
  return dias;
}

// La próxima vez que sale un ejercicio después de una fecha.
export function proximaVez(dias, e, fecha) {
  for (const d of Object.keys(dias).sort()) {
    if (d <= fecha) continue;
    const it = dias[d].items.find((x) => (x.de || x.e) === e);
    if (it) return { fecha: d, it };
  }
  return null;
}

/* ---------- Resúmenes ---------- */
export function resumenDia(dia) {
  const r = { plan: 0, hechas: 0, faltan: 0, molestias: [], extras: [] };
  if (!dia) return r;
  const vistos = new Set();
  for (const it of dia.items) {
    if (it.tipo === 'quitado') continue;
    vistos.add(it.e);
    const n = listaSeries(dia.reg?.items?.[it.e]).length;
    r.plan += it.s;
    r.hechas += n;
    r.faltan += Math.max(0, it.s - n);
  }
  for (const [e, h] of Object.entries(dia.reg?.items || {})) {
    if (h.molestia) r.molestias.push(e);
    if (!vistos.has(e) && (h.agregado || listaSeries(h).length)) { r.extras.push(e); r.hechas += listaSeries(h).length; }
  }
  return r;
}

// Carga por zona en series. Una serie con el doble de repeticiones cuenta como dos.
export function cargaSemana(dias, lunes, cat) {
  const zonas = {};
  const z = (e) => (zonas[cat[e]?.z || 'otra'] ||= { plan: 0, hecho: 0 });
  let plan = 0; let hecho = 0;
  for (let i = 0; i < 7; i++) {
    const dia = dias[sumar(lunes, i)];
    if (!dia) continue;
    const vistos = new Set();
    for (const it of dia.items) {
      vistos.add(it.e);
      const p = it.de ? it.deBase.s : it.base.s;
      z(it.de || it.e).plan += p; plan += p;
      const v = vol(it.base) ? (it.base.s * volHecho(dia.reg?.items?.[it.e], it.base.kg)) / vol(it.base) : 0;
      if (v) { z(it.e).hecho += v; hecho += v; }
    }
    for (const [e, h] of Object.entries(dia.reg?.items || {})) {
      if (vistos.has(e)) continue;
      const n = listaSeries(h).length;
      if (n) { z(e).hecho += n; hecho += n; }
    }
  }
  return { zonas, plan, hecho };
}
