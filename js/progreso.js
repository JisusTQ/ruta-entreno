// Progreso: cumplimiento por semana, carga por zona, medida del objetivo e historial.

import { html, useState, useRef, useLayoutEffect, Conexion, Camino, Cifra, ElegirEjercicio, nombreDia, fechaCorta, mayus, num, unidad, nombreEj, meta,
  listaSeries, sumar, ZONAS } from './ui.js';
import { cargaSemana, lunesDe, resumenDia, volHecho, vol } from './motor.js';

const r1 = (n) => Math.round(n * 10) / 10;

function Semanas({ ruta }) {
  const { dias, cat, hoy } = ruta;
  const primera = lunesDe(Object.keys(dias).sort()[0] || hoy);
  const semanas = [];
  for (let l = lunesDe(hoy); l >= primera && semanas.length < 8; l = sumar(l, -7)) semanas.unshift({ l, ...cargaSemana(dias, l, cat) });
  const max = Math.max(1, ...semanas.map((s) => Math.max(s.plan, s.hecho)));
  if (!semanas.some((s) => s.hecho)) return html`<p class="vacio">Aquí se verá cada semana contra el plan cuando haya series registradas.</p>`;
  return html`<div class="columnas">
    ${semanas.map((s) => html`<div key=${s.l} title=${`Semana del ${fechaCorta(s.l)}: ${num(r1(s.hecho))} de ${s.plan} series`}>
      <b>${num(Math.round(s.hecho))}<small> de ${s.plan}</small></b>
      <div class="barraV">
        <i class="hecha" style=${{ height: `${(Math.min(s.hecho, s.plan) / max) * 100}%` }}></i>
        ${s.hecho > s.plan && html`<i class="pasada" style=${{ bottom: `${(s.plan / max) * 100}%`, height: `${((s.hecho - s.plan) / max) * 100}%` }}></i>`}
        <i class="meta" style=${{ bottom: `${(s.plan / max) * 100}%` }}></i>
      </div>
      <span>${s.l === lunesDe(hoy) ? 'Esta semana' : fechaCorta(s.l)}</span>
    </div>`)}
  </div>`;
}

export function Zonas({ ruta, lunes }) {
  const { zonas } = cargaSemana(ruta.dias, lunes, ruta.cat);
  const filas = Object.entries(zonas).filter(([, v]) => v.plan || v.hecho).sort((a, b) => b[1].plan - a[1].plan);
  const max = Math.max(1, ...filas.map(([, v]) => Math.max(v.plan, v.hecho)));
  if (!filas.length) return html`<p class="vacio">No hay ejercicios en el plan de esta semana.</p>`;
  return html`<div class="zonas">
    ${filas.map(([z, v]) => html`<div key=${z}>
      <span>${ZONAS[z] || 'Otra zona'}</span>
      <div class="barraH" aria-hidden="true">
        <i class="hecha" style=${{ width: `${(Math.min(v.hecho, v.plan) / max) * 100}%` }}></i>
        ${v.hecho > v.plan && html`<i class="pasada" style=${{ left: `${(v.plan / max) * 100}%`, width: `${((v.hecho - v.plan) / max) * 100}%` }}></i>`}
        <i class="meta" style=${{ left: `${(v.plan / max) * 100}%` }}></i>
      </div>
      <b>${num(r1(v.hecho))} de ${v.plan}</b>
    </div>`)}
  </div>`;
}

// Línea simple. y = lo hecho, m = lo previsto (opcional), tope = meta final (opcional).
function Linea({ puntos, tope, uni, nombreY, nombreM }) {
  const ref = useRef();
  const [w, setW] = useState(0);
  const [sel, setSel] = useState(null);
  useLayoutEffect(() => {
    const medir = () => setW(ref.current?.clientWidth || 0);
    medir();
    const ro = new ResizeObserver(medir); ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  const alto = 190; const izq = 38; const der = 14; const arr = 14; const aba = 26;
  const ys = puntos.flatMap((p) => [p.y, p.m]).concat(tope).filter((v) => v !== undefined && v !== null);
  let min = Math.min(...ys); let max = Math.max(...ys);
  const aire = (max - min || max || 1) * 0.15; min = Math.max(0, min - aire); max += aire;
  const x = (i) => (puntos.length === 1 ? (izq + w - der) / 2 : izq + (i * (w - izq - der)) / (puntos.length - 1));
  const y = (v) => arr + (1 - (v - min) / (max - min)) * (alto - arr - aba);
  const camino = (k) => puntos.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p[k])}`).join('');
  const act = sel ?? puntos.length - 1;
  const p = puntos[act];
  const mover = (e) => {
    const c = ref.current.getBoundingClientRect();
    const px = e.clientX - c.left;
    let m = 0; puntos.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(m) - px)) m = i; });
    setSel(m);
  };
  const marcas = [min + aire, (min + max) / 2, max - aire];
  return html`<div class="linea" ref=${ref}>
    <p class="lectura"><b>${num(r1(p.y))} ${uni}</b> ${fechaCorta(p.f)}${p.m !== undefined ? `, previsto ${num(p.m)}` : ''}${tope ? `, meta ${num(tope)}` : ''}</p>
    ${w > 0 && html`<svg width=${w} height=${alto} role="img" aria-label=${`${nombreY}: ${puntos.map((q) => `${fechaCorta(q.f)} ${num(r1(q.y))}`).join(', ')}`} onPointerMove=${mover} onPointerDown=${mover} onPointerLeave=${() => setSel(null)}>
      ${marcas.map((v, i) => html`<g key=${i}><line class="guia" x1=${izq} x2=${w - der} y1=${y(v)} y2=${y(v)} /><text x=${izq - 6} y=${y(v) + 4} text-anchor="end">${num(Math.round(v))}</text></g>`)}
      ${tope && html`<line class="tope" x1=${izq} x2=${w - der} y1=${y(tope)} y2=${y(tope)} />`}
      ${p.m !== undefined && html`<path class="prevista" d=${camino('m')} />`}
      <path class="trazo" d=${camino('y')} />
      <line class="cursor" x1=${x(act)} x2=${x(act)} y1=${arr} y2=${alto - aba} />
      ${puntos.map((q, i) => (puntos.length < 14 || i === act) && html`<circle key=${i} cx=${x(i)} cy=${y(q.y)} r=${i === act ? 5.5 : 4} class=${q.m !== undefined && q.y > q.m * 1.001 ? 'pasada' : ''} />`)}
      <text x=${izq} y=${alto - 6}>${fechaCorta(puntos[0].f)}</text>
      ${puntos.length > 1 && html`<text x=${w - der} y=${alto - 6} text-anchor="end">${fechaCorta(puntos[puntos.length - 1].f)}</text>`}
    </svg>`}
    ${nombreM && html`<p class="leyenda"><span class="l1">${nombreY}</span><span class="l2">${nombreM}</span></p>`}
  </div>`;
}

function Medida({ ruta }) {
  const { estado, almacen, hoy, info } = ruta;
  const o = info.objetivo || {};
  const [v, set] = useState(null);
  if (!o.medida) return null;
  const puntos = Object.keys(estado.medidas).sort().map((f) => ({ f, y: estado.medidas[f].v })).filter((p) => Number.isFinite(p.y));
  return html`<section>
    <h2>${o.medida}</h2>
    ${puntos.length ? html`<${Linea} puntos=${puntos} tope=${o.meta || undefined} uni=${o.unidad || ''} nombreY=${o.medida} />` : html`<p class="vacio">Todavía no hay mediciones. Anota la primera para ver la línea.</p>`}
    <form class="filaForm" onSubmit=${(e) => { e.preventDefault(); if (v) { almacen.fijar(`medidas/${hoy}`, { v }); set(null); } }}>
      <label for="medida-hoy">Medición de hoy</label>
      <${Cifra} id="medida-hoy" valor=${v} decimal vacio max=${9999} etiqueta="Medición de hoy" alCambiar=${set} /><span>${o.unidad}</span>
      <button class="boton" disabled=${!v}>${estado.medidas[hoy] ? 'Cambiar la de hoy' : 'Guardar'}</button>
    </form>
  </section>`;
}

function PorEjercicio({ ruta }) {
  const { dias, cat, hoy } = ruta;
  const conDatos = {};
  for (const f of Object.keys(dias).sort()) {
    if (f > hoy) break;
    const d = dias[f];
    for (const [e, h] of Object.entries(d.reg?.items || {})) {
      if (!listaSeries(h).length || !cat[e]) continue;
      const it = d.items.find((i) => i.e === e);
      if (f === hoy && !d.reg.fin && it && listaSeries(h).length < it.s) continue; // a medias: aún no se compara
      (conDatos[e] ||= []).push({ f, y: volHecho(h, it?.base.kg), m: it ? vol(it.base) : 0 });
    }
  }
  const ids = Object.keys(conDatos).sort((a, b) => conDatos[b].length - conDatos[a].length);
  const [e, set] = useState(null);
  if (!ids.length) return null;
  const act = conDatos[e] ? e : ids[0];
  const sub = Object.fromEntries(ids.map((i) => [i, cat[i]]));
  const u = unidad(cat, act, true);
  return html`<section>
    <h2>Ejercicio por ejercicio</h2>
    <${ElegirEjercicio} cat=${sub} valor=${act} etiqueta="Ejercicio" alElegir=${(v) => v && set(v)} />
    <${Linea} key=${act} puntos=${conDatos[act]} uni=${u} nombreY=${`${mayus(u)} hechas`.replace('Segundos hechas', 'Segundos hechos')} nombreM="Previsto en el plan" />
  </section>`;
}

export function Historial({ ruta, ella }) {
  const { dias, cat, hoy } = ruta;
  const [n, setN] = useState(8);
  const fechas = Object.keys(dias).filter((f) => f <= hoy && dias[f].reg && resumenDia(dias[f]).hechas).sort().reverse();
  if (!fechas.length) return null;
  return html`<section>
    <h2>Entrenamientos anteriores</h2>
    ${fechas.slice(0, n).map((f) => {
      const dia = dias[f]; const res = resumenDia(dia);
      return html`<details key=${f} class="sesion">
        <summary><b>${mayus(nombreDia(f))} ${fechaCorta(f)}</b><span>${res.hechas} de ${res.plan} series</span></summary>
        <ul>${Object.entries(dia.reg.items).filter(([, h]) => listaSeries(h).length || h.molestia).map(([e, h]) => {
          const it = dia.items.find((i) => i.e === e);
          return html`<li key=${e}><span>${nombreEj(cat, e)}${h.molestia ? html`<em> Molestia</em>` : ''}</span>
            <span class="marcas">${listaSeries(h).map((s) => html`<b key=${s.n} class=${it && s.r > it.r ? 'mas' : ''}>${s.r}</b>`)}</span>
            <small>${it ? `Tocaba ${meta(cat, e, it)}` : 'Fuera del plan'}</small></li>`;
        })}</ul>
        ${dia.reg.esfuerzo && html`<p>${ella ? 'Te' : 'Le'} pareció ${['suave', 'bien', 'duro', 'muy duro'][dia.reg.esfuerzo - 1]}.</p>`}
        ${dia.reg.nota && html`<p>${ella ? 'Tu nota' : 'Nota'}: ${dia.reg.nota}</p>`}
      </details>`;
    })}
    ${fechas.length > n && html`<button type="button" class="boton" onClick=${() => setN(n + 12)}>Ver más</button>`}
  </section>`;
}

export function Progreso({ ruta, ella }) {
  const { info, estado, hoy } = ruta;
  return html`<header class="campo bajo">
      ${ella && html`<div class="fila"><span class="marca">Ruta</span><${Conexion} ruta=${ruta} ella /></div>`}
      <h1>${info.objetivo?.texto || 'Progreso'}</h1>
      <${Camino} plan=${estado.plan} hoy=${hoy} />
    </header>
    <main class="contenido dosCol">
      <div>
        <section><h2>Series por semana, contra el plan</h2><${Semanas} ruta=${ruta} /></section>
        <${Medida} ruta=${ruta} />
        <${PorEjercicio} ruta=${ruta} />
      </div>
      <div>
        <section><h2>Carga por zona esta semana</h2><${Zonas} ruta=${ruta} lunes=${lunesDe(hoy)} />
          <p class="tenue">En series. Una serie con más repeticiones o más peso del previsto cuenta más.</p></section>
        <${Historial} ruta=${ruta} ella=${ella} />
      </div>
    </main>`;
}
