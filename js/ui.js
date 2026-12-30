// Piezas de pantalla que comparten la vista de ella y la del entrenador.

import { html, useState, useEffect, useRef, useLayoutEffect, useMemo } from './vendor/preact.js';
import { aISO, aFecha, sumar, entre, recorrer, listaSeries, volHecho, vol, proximaVez, faseEn, semanasTotales } from './motor.js';
import { catalogoDe, TRENES, ZONAS } from './catalogo.js';
import { entrenadorDe } from './perfil.js';

export { html, useState, useEffect, useRef, useLayoutEffect, useMemo };

/* ---------- Textos ---------- */
const formato = (o) => { const f = new Intl.DateTimeFormat('es-CO', o); return (iso) => f.format(aFecha(iso)).replace(/\./g, '').replace(/ de /g, ' '); };
export const nombreDia = formato({ weekday: 'long' });
export const diaCorto = formato({ weekday: 'short' });
export const fechaCorta = formato({ day: 'numeric', month: 'short' });
export const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export function cuando(fecha, hoy) {
  const n = entre(hoy, fecha);
  if (n === 0) return 'hoy';
  if (n === 1) return 'mañana';
  if (n === -1) return 'ayer';
  if (Math.abs(n) < 7) return `el ${nombreDia(fecha)}`;
  return `el ${nombreDia(fecha)} ${fechaCorta(fecha)}`;
}
export const num = (n) => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 }).format(n);
export const unidad = (cat, e, largo) => (cat[e]?.u === 'seg' ? (largo ? 'segundos' : 's') : largo ? 'repeticiones' : '');
export const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const cuenta = (cat, e, n) => (cat[e]?.u === 'seg' ? cuantos(n, 'segundo', 'segundos') : cuantos(n, 'repetición', 'repeticiones'));
export const nombreEj = (cat, e) => cat[e]?.n || 'Ejercicio eliminado';
export function meta(cat, e, x) {
  const u = unidad(cat, e);
  return `${x.s} × ${x.r}${u ? ` ${u}` : ''}${x.kg ? ` con ${num(x.kg)} kg` : ''}`;
}
// Compara dos dosis sin repetir el peso cuando es el mismo.
const deA = (cat, e, a, b) => (a.kg === b.kg ? `de ${meta(cat, e, { ...a, kg: null })} a ${meta(cat, e, { ...b, kg: null })}` : `de ${meta(cat, e, a)} a ${meta(cat, e, b)}`);
const cantidad = (cat, e, m) => (m.peso ? `más carga de la prevista (equivale a ${cuenta(cat, e, m.extra)})` : `${cuenta(cat, e, m.extra)} de más`);

// Explica por qué un ejercicio no salió como estaba en el plan. Si paraEntrenador, se lo dice a él o ella.
export function porque(cat, it, hoy, info, paraEntrenador) {
  const m = it.motivo;
  const razon = m && ` ${mayus(cuando(m.fecha, hoy))} ${paraEntrenador ? 'hizo' : 'hiciste'} ${cantidad(cat, it.de || it.e, m)}.`;
  const hecho = (tu, otro) => (paraEntrenador ? tu : `${entrenadorDe(info)} ${otro}`);
  if (it.tipo === 'baja') return `Bajó ${deA(cat, it.e, it.base, it)}.${razon}`;
  if (it.tipo === 'cambio') return `Reemplaza a ${nombreEj(cat, it.de)}.${razon || ` ${hecho('Lo cambiaste', 'lo cambió')}.`}`;
  if (it.tipo === 'fijo') return `${hecho('Lo ajustaste', 'lo ajustó')}. En el plan: ${meta(cat, it.e, it.antes || it.base)}.`;
  if (it.tipo === 'agregado') return `${hecho('Lo agregaste', 'lo agregó')} para este día.`;
  if (it.tipo === 'quitado') return `${hecho('Lo quitaste', 'lo quitó')} este día.`;
  return '';
}

// Qué va a pasar por lo que se está registrando hoy.
export function consecuencia({ dias, cat, info }, e, fecha, hoy) {
  const p = proximaVez(dias, e, fecha);
  const it = p?.it.propuesta || p?.it;
  if (!p || it.motivo?.fecha !== fecha) return null;
  const cambio = it.tipo === 'cambio' ? `se cambia por ${nombreEj(cat, it.e)}, ${meta(cat, it.e, it)}` : `baja ${deA(cat, it.e, it.base, it)}`;
  return { fecha: p.fecha, texto: p.it.propuesta ? `Si ${entrenadorDe(info, true)} lo aprueba, ${cuando(p.fecha, hoy)} ${cambio}.` : `${mayus(cuando(p.fecha, hoy))} ${cambio}.` };
}
// Cuánto se pasó hasta ahora en las series ya hechas.
export function sobrante(it, h) {
  const s = listaSeries(h);
  if (!s.length) return 0;
  const previsto = it.tipo === 'extra' ? 0 : Math.min(s.length, it.s) * it.r * (it.kg && it.base.kg ? it.kg / it.base.kg : 1);
  return Math.round(volHecho(h, it.base.kg) - previsto);
}
export function hace(ms, ahora) {
  const m = Math.floor((ahora - ms) / 60000);
  if (m < 1) return 'hace un momento';
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `hace ${h} h` : `hace ${Math.floor(h / 24)} d`;
}

/* ---------- Estado ---------- */
export function useRuta(almacen) {
  const [, tocar] = useState(0);
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => almacen.suscribir(() => { tocar((n) => n + 1); setAhora(Date.now()); }), [almacen]);
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 20000); return () => clearInterval(t); }, []);
  const hoy = aISO(new Date(ahora));
  const estado = almacen.estado;
  return useMemo(() => {
    const cat = catalogoDe(estado);
    return { estado, almacen, hoy, cat, dias: recorrer(estado, hoy), conexion: almacen.conexion, info: estado.info || {} };
  }, [estado, hoy, almacen.conexion]);
}
export function useAhora(cada = 20000) {
  const [t, set] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => set(Date.now()), cada); return () => clearInterval(i); }, []);
  return t;
}

/* ---------- Conexión ---------- */
export function Conexion({ ruta, ella }) {
  const t = {
    local: 'Modo de prueba',
    conectando: 'Conectando',
    guardando: 'Guardando',
    'en-linea': ella ? `${entrenadorDe(ruta.info)} lo ve en vivo` : 'Conectado en vivo',
    'sin-conexion': ella ? 'Sin señal: queda guardado aquí' : 'Sin señal: puede haber datos nuevos',
  }[ruta.conexion];
  return html`<span class="conexion ${ruta.conexion}" role="status">${t}</span>`;
}

/* ---------- La liga: todas las series del día contra su meta ---------- */
function useAncho() {
  const ref = useRef();
  const [w, set] = useState(0);
  useLayoutEffect(() => {
    const medir = () => set(ref.current?.clientWidth || 0);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export function Liga({ dia, cat, alto = 150, nombres, alTocar }) {
  const [ref, w] = useAncho();
  const items = dia.items.filter((i) => i.tipo !== 'quitado');
  const extras = Object.entries(dia.reg?.items || {})
    .filter(([e, h]) => !items.some((i) => i.e === e) && listaSeries(h).length)
    .map(([e, h]) => ({ e, s: 0, r: listaSeries(h)[0].r, kg: null, base: { s: 0, r: 0, kg: null }, tipo: 'extra' }));
  const grupos = [...items, ...extras].map((it) => {
    const series = Object.fromEntries(listaSeries(dia.reg?.items?.[it.e]).map((s) => [s.n, s]));
    const n = Math.max(it.s, ...Object.keys(series).map(Number), 1);
    return { it, barras: Array.from({ length: n }, (_, i) => {
      const s = series[i + 1];
      const nivel = s ? (s.r * (s.kg && it.kg ? s.kg / it.kg : 1)) / Math.max(1, it.r) : null;
      return { s, nivel: it.tipo === 'extra' ? 1.35 : nivel, extra: i >= it.s };
    }) };
  });
  const total = grupos.reduce((t, g) => t + g.barras.length, 0);
  const sepG = w > 700 ? 26 : 12;
  const sep = 3;
  const ancho = Math.min(46, Math.max(4, (w - sepG * (grupos.length - 1) - sep * (total - grupos.length)) / Math.max(1, total)));
  const usado = ancho * total + sepG * (grupos.length - 1) + sep * (total - grupos.length);
  const T = alto * 0.42; // altura de la meta desde arriba
  const util = alto - T;
  const y = (nivel) => Math.max(6, alto - util * Math.min(nivel, 1.72));
  let x = 0;
  const tramos = [];
  const cuerpos = grupos.map((g, gi) => {
    const x0 = x;
    const barras = g.barras.map((b, i) => {
      const bx = x;
      x += ancho + (i < g.barras.length - 1 ? sep : 0);
      const arriba = b.nivel === null ? T : y(b.nivel);
      const pasa = b.nivel !== null && b.nivel > 1.001;
      if (pasa) tramos.push([bx, arriba]);
      return html`<g key=${i}>
        <rect class="hueco" x=${bx} y=${T} width=${ancho} height=${util} />
        ${b.nivel !== null && html`<rect class="hecha" x=${bx} y=${Math.max(T, arriba)} width=${ancho} height=${alto - Math.max(T, arriba)} />`}
        ${pasa && html`<rect class="pasada" x=${bx} y=${arriba} width=${ancho} height=${T - arriba} />`}
      </g>`;
    });
    const x1 = x;
    x += sepG;
    return { barras, x0, x1, g, gi };
  });
  // La banda va recta sobre la meta y se estira por encima de cada serie que se pasó.
  const p = Math.min(9, sepG * 0.7);
  let d = `M0 ${T}`;
  tramos.forEach(([bx, top], i) => {
    const junto = i > 0 && bx - (tramos[i - 1][0] + ancho) <= sep + 0.5;
    if (!junto && bx < p) d += ` L${bx} ${T} L${bx} ${top - 2}`;
    else if (!junto) d += ` L${Math.max(0, bx - p)} ${T} C${bx - p * 0.4} ${T} ${bx - p * 0.4} ${top - 2} ${bx} ${top - 2}`;
    else d += ` L${bx} ${top - 2}`;
    d += ` L${bx + ancho} ${top - 2}`;
    const sig = tramos[i + 1];
    if (!sig && bx + ancho + p > usado) d += ` L${bx + ancho} ${T}`;
    else if (!sig || sig[0] - (bx + ancho) > sep + 0.5) d += ` C${bx + ancho + p * 0.4} ${top - 2} ${bx + ancho + p * 0.4} ${T} ${bx + ancho + p} ${T}`;
  });
  d += ` L${Math.max(usado, 1)} ${T}`;
  const hechas = grupos.flatMap((g) => g.barras).filter((b) => b.s).length;
  const pasadas = tramos.length;
  return html`<div class="liga" ref=${ref}>
    <svg width=${w} height=${alto} role="img" aria-label=${`${hechas} de ${total} series hechas, ${pasadas} por encima de la meta`}>
      ${w > 0 && cuerpos.map((c) => html`<g key=${c.g.it.e} class=${alTocar ? 'tocable' : ''} onClick=${alTocar && (() => alTocar(c.g.it.e))}>
        <title>${nombreEj(cat, c.g.it.e)}: ${c.g.barras.filter((b) => b.s).map((b) => b.s.r).join(', ') || 'sin empezar'}. Meta ${c.g.it.s ? meta(cat, c.g.it.e, c.g.it) : 'ninguna, fuera del plan'}</title>
        ${c.barras}
        <rect x=${c.x0 - 4} y="0" width=${c.x1 - c.x0 + 8} height=${alto} fill="transparent" />
      </g>`)}
      ${w > 0 && total > 0 && html`<path key=${`b${hechas}`} class="banda" d=${d} />`}
    </svg>
    ${nombres && w > 560 && html`<div class="ligaNombres" aria-hidden="true">
      ${cuerpos.map((c) => html`<span key=${c.g.it.e} style=${{ left: `${c.x0}px`, width: `${c.x1 - c.x0 + sepG - 8}px` }}>${nombreEj(cat, c.g.it.e)}</span>`)}
    </div>`}
  </div>`;
}

/* ---------- Avance en la ruta ---------- */
export function Camino({ plan, hoy }) {
  const f = faseEn(plan, hoy);
  if (!plan?.fases?.length) return null;
  const total = semanasTotales(plan);
  const pos = f ? Math.min(100, (entre(plan.inicio, hoy) / 7 / total) * 100) : 0;
  return html`<div class="camino">
    <div class="tramos" role="img" aria-label=${f ? `Semana ${f.semanaTotal} de ${total}, fase ${f.fase.nombre}` : 'La ruta aún no empieza'}>
      ${plan.fases.map((x, i) => html`<span key=${x.id} class=${f?.i === i ? 'actual' : ''} style=${{ flexGrow: x.semanas }}>${x.nombre}<small>${x.semanas} sem</small></span>`)}
      <i style=${{ left: `${pos}%` }}></i>
    </div>
    <p>${!f ? `Empieza ${fechaCorta(plan.inicio)}.` : f.semanaTotal > total ? 'La ruta ya cumplió sus semanas. Falta definir la siguiente fase.' : `Semana ${f.semanaTotal} de ${total}: ${f.fase.nombre}.`}</p>
  </div>`;
}

/* ---------- Campos ---------- */
export function Cifra({ valor, alCambiar, min = 0, max = 999, decimal, vacio, etiqueta, id, ...resto }) {
  const [txt, set] = useState(valor ?? '');
  const foco = useRef(false);
  useEffect(() => { if (!foco.current) set(valor ?? ''); }, [valor]);
  const leer = (t) => {
    const n = parseFloat(String(t).replace(',', '.'));
    if (!Number.isFinite(n)) return null;
    return Math.min(max, Math.max(min, decimal ? Math.round(n * 100) / 100 : Math.round(n)));
  };
  return html`<input class="cifra" id=${id} type="text" inputmode=${decimal ? 'decimal' : 'numeric'} autocomplete="off" aria-label=${etiqueta} value=${txt} ...${resto}
    onFocus=${(e) => { foco.current = true; e.target.select(); }}
    onInput=${(e) => { set(e.target.value); const n = leer(e.target.value); if (n !== null || vacio) alCambiar(n); }}
    onBlur=${() => { foco.current = false; const n = leer(txt); set(n === null && !vacio ? valor ?? '' : n ?? ''); }} />`;
}

export function ElegirEjercicio({ cat, alElegir, valor = '', texto = 'Elegir ejercicio', sin = [], etiqueta }) {
  const grupos = Object.keys(TRENES).map((t) => [t, Object.values(cat).filter((x) => x.t === t && !x.oculto && !sin.includes(x.id))]);
  return html`<select aria-label=${etiqueta || texto} value=${valor} onChange=${(e) => { const v = e.target.value; if (!valor) e.target.value = ''; alElegir(v); }}>
    <option value="">${texto}</option>
    ${grupos.map(([t, l]) => l.length > 0 && html`<optgroup key=${t} label=${TRENES[t]}>${l.map((x) => html`<option key=${x.id} value=${x.id}>${x.n}</option>`)}</optgroup>`)}
  </select>`;
}

export function TextoGuardado({ valor, alGuardar, id, ...p }) {
  const [t, set] = useState(valor || '');
  const foco = useRef(false);
  const reloj = useRef();
  const pendiente = useRef(null);
  useEffect(() => { if (!foco.current) set(valor || ''); }, [valor]);
  const guardar = () => { clearTimeout(reloj.current); if (pendiente.current !== null) { alGuardar(pendiente.current); pendiente.current = null; } };
  useEffect(() => guardar, []);
  return html`<textarea id=${id} rows="2" ...${p} value=${t}
    onFocus=${() => { foco.current = true; }}
    onInput=${(e) => { set(e.target.value); pendiente.current = e.target.value; clearTimeout(reloj.current); reloj.current = setTimeout(guardar, 900); }}
    onBlur=${() => { foco.current = false; guardar(); }}></textarea>`;
}

export function Copiar({ texto, children = 'Copiar', clase = 'boton' }) {
  const [ok, set] = useState(false);
  return html`<button type="button" class=${clase} onClick=${async () => {
    try { await navigator.clipboard.writeText(texto); set(true); setTimeout(() => set(false), 2000); } catch { set(false); }
  }}>${ok ? 'Copiado' : children}</button>`;
}

export function Nav({ opciones, actual, ir }) {
  return html`<nav class="nav" aria-label="Secciones">
    ${opciones.map(([id, t]) => html`<button key=${id} type="button" aria-current=${actual === id ? 'page' : undefined} onClick=${() => ir(id)}>${t}</button>`)}
  </nav>`;
}
export { vol, listaSeries, sumar, entre, faseEn, ZONAS, TRENES };
