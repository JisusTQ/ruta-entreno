// Vista de ella: lo que toca hoy, registrar cada serie y ver qué cambia después.

import { html, useState, useEffect, useRef, useRuta, Conexion, Liga, Camino, Cifra, ElegirEjercicio, TextoGuardado, Nav,
  Copiar, nombreDia, fechaCorta, mayus, cuando, unidad, nombreEj, meta, porque, consecuencia, sobrante, listaSeries, sumar, entre } from './ui.js';
import { resumenDia, lunesDe } from './motor.js';
import { FormPerfil, perfilDe, guardarPerfil, entrenadorDe, segun } from './perfil.js';
import { BORRAR } from './datos.js';
import { Progreso } from './progreso.js';

/* ---------- Guardar lo que registra ---------- */
function acciones({ almacen, dias, estado }, fecha) {
  const reg = estado.registros[fecha];
  // Con cada registro se guarda también la foto de lo que tocaba ese día.
  const escribir = (datos) => almacen.mezclar(`registros/${fecha}`, {
    plan: (dias[fecha]?.items || []).map(({ propuesta, ...it }) => it),
    inicio: reg?.inicio || Date.now(), ultima: Date.now(), ...datos,
  });
  return {
    serie: (e, n, s) => escribir({ items: { [e]: { series: { [n]: s ? { ...s, t: s.t || Date.now() } : BORRAR } } } }),
    molestia: (e, si) => escribir({ items: { [e]: { molestia: si ? true : BORRAR } } }),
    agregar: (e) => escribir({ items: { [e]: { agregado: true } } }),
    sacar: (e) => escribir({ items: { [e]: BORRAR } }),
    nota: (t) => escribir({ nota: t }),
    terminar: (si) => escribir({ fin: si ? Date.now() : BORRAR }),
  };
}

function Serie({ n, it, serie, cat, sugerido, guardar }) {
  const inicial = () => ({ r: serie?.r ?? sugerido.r, kg: serie ? serie.kg ?? null : sugerido.kg });
  const [v, set] = useState(inicial);
  const tocado = useRef(false);
  const reloj = useRef();
  useEffect(() => { if (!tocado.current || serie) { tocado.current = false; set(inicial()); } }, [serie?.r, serie?.kg, sugerido.r, sugerido.kg]);
  useEffect(() => () => clearTimeout(reloj.current), []);
  const cambiar = (x) => {
    const nuevo = { ...v, ...x };
    if (nuevo.r === null) return;
    tocado.current = true;
    set(nuevo);
    if (serie) { clearTimeout(reloj.current); reloj.current = setTimeout(() => guardar({ ...serie, ...nuevo }), 450); }
  };
  const paso = cat[it.e]?.u === 'seg' ? 5 : 1;
  const dif = serie && it.tipo !== 'extra' && n <= it.s ? v.r - it.r : 0;
  const u = unidad(cat, it.e, true) || 'repeticiones';
  return html`<li class=${`serie ${serie ? 'lista' : ''}`}>
    <span class="n">${n}</span>
    <button type="button" class="paso" aria-label=${`Quitar ${paso} a la serie ${n}`} onClick=${() => cambiar({ r: Math.max(1, v.r - paso) })}>−</button>
    <${Cifra} valor=${v.r} min=${1} etiqueta=${`${mayus(u)}, serie ${n}`} alCambiar=${(r) => cambiar({ r })} />
    <button type="button" class="paso" aria-label=${`Sumar ${paso} a la serie ${n}`} onClick=${() => cambiar({ r: v.r + paso })}>+</button>
    <label class="kg"><${Cifra} valor=${v.kg} decimal vacio etiqueta=${`Peso en kilos, serie ${n}`} placeholder="–" alCambiar=${(kg) => cambiar({ kg: kg || null })} /><span>kg</span></label>
    <button type="button" class="hecho" aria-pressed=${serie ? 'true' : 'false'} aria-label=${serie ? `Desmarcar serie ${n}` : `Marcar serie ${n} como hecha`}
      onClick=${() => { clearTimeout(reloj.current); guardar(serie ? null : { r: v.r, kg: v.kg }); }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
    </button>
    ${dif !== 0 && html`<span class=${`dif ${dif > 0 ? 'mas' : ''}`}>${dif > 0 ? `${dif} más que la meta` : `${-dif} menos que la meta`}</span>`}
  </li>`;
}

function Ejercicio({ ruta, fecha, it, abierto, alternar, siguiente, irSiguiente, hacer }) {
  const { cat, hoy } = ruta;
  const h = ruta.estado.registros[fecha]?.items?.[it.e];
  const series = listaSeries(h);
  const porN = Object.fromEntries(series.map((s) => [s.n, s]));
  const [mas, setMas] = useState(0);
  const filas = Math.max(it.s, ...series.map((s) => s.n), it.tipo === 'extra' ? 1 : 0) + mas;
  const completo = it.s > 0 && series.length >= it.s;
  const sobra = sobrante(it, h);
  const efecto = consecuencia(ruta, it.e, fecha, hoy);
  const ultimo = series[series.length - 1];
  const sugerido = { r: it.tipo === 'extra' && ultimo ? ultimo.r : it.r, kg: ultimo ? ultimo.kg ?? null : it.kg };
  const nota = porque(cat, it, hoy, ruta.info);
  return html`<li class=${`ejercicio ${completo ? 'completo' : ''} ${abierto ? 'abierto' : ''}`} id=${`ej-${it.e}`}>
    <button type="button" class="cabeza" aria-expanded=${abierto} onClick=${alternar}>
      <span class="nombre">${nombreEj(cat, it.e)}</span>
      <span class="objetivo">${it.tipo === 'extra' ? 'Fuera del plan' : meta(cat, it.e, it)}</span>
      <span class="resumen">${series.length ? html`${series.map((s) => html`<b key=${s.n} class=${it.s && s.r > it.r ? 'mas' : ''}>${s.r}</b>`)}` : it.tipo === 'baja' ? 'Bajó' : it.tipo === 'cambio' ? 'Cambió' : it.tipo === 'fijo' || it.tipo === 'agregado' ? 'Ajustado' : ''}</span>
    </button>
    ${abierto && html`<div class="cuerpo">
      ${nota && html`<p class="ajuste">${nota}</p>`}
      <ol class="series">
        ${Array.from({ length: filas }, (_, i) => html`<${Serie} key=${i + 1} n=${i + 1} it=${it} serie=${porN[i + 1]} cat=${cat} sugerido=${sugerido}
          guardar=${(s) => { if (s && i + 1 > Math.max(it.s, ...series.map((x) => x.n), 0)) setMas(Math.max(0, mas - 1)); hacer.serie(it.e, i + 1, s); }} />`)}
      </ol>
      ${sobra > 0 && html`<p class="aviso">Vas ${sobra} ${unidad(cat, it.e, true)} por encima${it.tipo === 'extra' ? ' del plan' : ''}. ${efecto ? efecto.texto : 'Está dentro del margen, no cambia nada.'}</p>`}
      ${h?.molestia && html`<p class="aviso fuerte">${entrenadorDe(ruta.info)} ya ve que te molestó. Si duele, para este ejercicio.</p>`}
      <div class="acciones">
        <button type="button" class="boton" onClick=${() => setMas(mas + 1)}>Agregar serie</button>
        <button type="button" class="boton" aria-pressed=${h?.molestia ? 'true' : 'false'} onClick=${() => hacer.molestia(it.e, !h?.molestia)}>${h?.molestia ? 'Quitar molestia' : 'Me molestó'}</button>
        ${it.tipo === 'extra' && !series.length && html`<button type="button" class="boton" onClick=${() => hacer.sacar(it.e)}>Quitar</button>`}
        ${completo && siguiente && html`<button type="button" class="boton principal" onClick=${irSiguiente}>Seguir con ${nombreEj(cat, siguiente).toLowerCase()}</button>`}
      </div>
    </div>`}
  </li>`;
}

function Hoy({ ruta, fecha, setFecha }) {
  const { estado, dias, cat, hoy, info } = ruta;
  const dia = dias[fecha] || { fecha, items: [], reg: estado.registros[fecha] };
  const reg = dia.reg;
  const res = resumenDia(dia);
  const futuro = fecha > hoy;
  const items = dia.items.filter((i) => i.tipo !== 'quitado');
  const quitados = dia.items.filter((i) => i.tipo === 'quitado');
  const extras = res.extras.map((e) => ({ e, s: 0, r: cat[e]?.u === 'seg' ? 30 : 12, kg: null, base: { s: 0, r: 0, kg: null }, tipo: 'extra' }));
  const todos = [...items, ...extras];
  const pendiente = items.find((i) => listaSeries(reg?.items?.[i.e]).length < i.s);
  const [abierto, setAbierto] = useState(undefined);
  useEffect(() => setAbierto(undefined), [fecha]);
  const actual = abierto === undefined ? pendiente?.e : abierto;
  const base = acciones(ruta, fecha);
  // Al registrar, el ejercicio queda abierto: así se alcanza a leer qué cambia después.
  const hacer = { ...base, serie: (e, n, s) => { setAbierto(e); base.serie(e, n, s); } };
  const abrir = (e) => {
    setAbierto(e);
    setTimeout(() => document.getElementById(`ej-${e}`)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }), 30);
  };
  const proximo = Object.keys(dias).sort().find((d) => d > fecha && dias[d].items.length);
  const mensaje = estado.ajustes[fecha]?.mensaje;

  // El título le habla a la persona al empezar y al terminar; en la mitad muestra el avance.
  const n = info.nombre;
  const esHoy = fecha === hoy;
  const [titulo, sub] = !estado.plan ? [n ? `Hola, ${n}` : 'Hola', 'Tu plan está en camino.']
    : !todos.length ? [esHoy ? `Hoy descansas${n ? `, ${n}` : ''}` : 'Día de descanso']
    : reg?.fin ? [esHoy && n ? `Muy bien, ${n}` : 'Entrenamiento terminado', `Hiciste ${res.hechas} de ${res.plan} series.`]
    : futuro ? [`${items.length} ejercicios, ${res.plan} series`]
    : !res.hechas && esHoy && n ? [`Hola, ${n}`, `${segun(info.trato, '¿Lista?', '¿Listo?', '¿Empezamos?')} Hoy tocan ${items.length} ejercicios, ${res.plan} series.`]
    : [`${res.hechas} de ${res.plan} series`];

  return html`<header class="campo">
      <div class="fila"><span class="marca">Ruta</span><${Conexion} ruta=${ruta} ella /></div>
      <div class="fecha">
        <button type="button" aria-label="Día anterior" onClick=${() => setFecha(sumar(fecha, -1))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
        <span>${mayus(nombreDia(fecha))} ${fechaCorta(fecha)}</span>
        <button type="button" aria-label="Día siguiente" disabled=${entre(hoy, fecha) >= 14} onClick=${() => setFecha(sumar(fecha, 1))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
        ${fecha !== hoy && html`<button type="button" class="volver" onClick=${() => setFecha(hoy)}>Ir a hoy</button>`}
      </div>
      <h1>${titulo}</h1>
      ${sub && html`<p class="sub">${sub}</p>`}
      ${todos.length > 0 && html`<${Liga} dia=${dia} cat=${cat} alto=${132} alTocar=${futuro ? null : abrir} />`}
      ${mensaje && html`<p class="mensaje"><b>${entrenadorDe(info)}:</b> ${mensaje}</p>`}
    </header>
    <main class="contenido">
      ${!estado.plan && html`<p class="vacio">${entrenadorDe(info)} todavía no ha guardado el plan. Mientras tanto puedes registrar ejercicios sueltos aquí abajo.</p>`}
      ${estado.plan && !items.length && html`<p class="vacio">${proximo ? `Vuelves ${cuando(proximo, hoy)} con ${dias[proximo].items.filter((i) => i.tipo !== 'quitado').map((i) => nombreEj(cat, i.e).toLowerCase()).slice(0, 3).join(', ')}.` : 'No hay más días programados por ahora.'}</p>`}
      ${futuro
        ? html`<ul class="lista">${items.map((it) => html`<${Previsto} key=${it.e} ruta=${ruta} it=${it} />`)}</ul>`
        : html`<ul class="lista">${todos.map((it, i) => {
            const sig = todos.slice(i + 1).concat(todos.slice(0, i)).find((x) => x.s && listaSeries(reg?.items?.[x.e]).length < x.s);
            return html`<${Ejercicio} key=${it.e} ruta=${ruta} fecha=${fecha} it=${it} hacer=${hacer} abierto=${actual === it.e}
              alternar=${() => setAbierto(actual === it.e ? null : it.e)} siguiente=${sig?.e} irSiguiente=${() => abrir(sig.e)} />`;
          })}</ul>`}
      ${quitados.map((it) => html`<p key=${it.e} class="tenue">${nombreEj(cat, it.e)}: ${entrenadorDe(info, true)} lo quitó este día.</p>`)}
      ${!futuro && html`<div class="cierre">
        <${ElegirEjercicio} cat=${cat} texto="Agregar otro ejercicio" sin=${todos.map((i) => i.e)} alElegir=${(e) => { if (e) { hacer.agregar(e); abrir(e); } }} />
        <label for=${`nota-${fecha}`}>Nota para ${entrenadorDe(info, true)}</label>
        <${TextoGuardado} key=${fecha} id=${`nota-${fecha}`} valor=${reg?.nota} placeholder="Cómo te sentiste, qué cambiaste" alGuardar=${hacer.nota} />
        ${res.hechas > 0 && html`<button type="button" class=${`boton ancho ${reg?.fin ? '' : 'principal'}`} onClick=${() => hacer.terminar(!reg?.fin)}>${reg?.fin ? 'Volver a abrir el entrenamiento' : 'Terminar entrenamiento'}</button>`}
        ${reg?.fin && res.faltan > 0 && html`<p class="tenue">Quedaron ${res.faltan} series sin hacer. No se te suman a otro día.</p>`}
      </div>`}
    </main>`;
}

export function Previsto({ ruta, it }) {
  const { cat, hoy } = ruta;
  const nota = porque(cat, it, hoy, ruta.info);
  return html`<li class="previsto"><span class="nombre">${nombreEj(cat, it.e)}</span><span class="objetivo">${meta(cat, it.e, it)}</span>${nota && html`<p class="ajuste">${nota}</p>`}</li>`;
}

function Semana({ ruta, irDia }) {
  const { dias, cat, hoy, estado, info } = ruta;
  const [lunes, setLunes] = useState(lunesDe(hoy));
  return html`<header class="campo bajo">
      <div class="fila"><span class="marca">Ruta</span><${Conexion} ruta=${ruta} ella /></div>
      <h1>${info.objetivo?.texto || 'Tu semana'}</h1>
      <${Camino} plan=${estado.plan} hoy=${hoy} />
    </header>
    <main class="contenido">
      <${CambiarSemana} lunes=${lunes} setLunes=${setLunes} hoy=${hoy} />
      ${Array.from({ length: 7 }, (_, i) => sumar(lunes, i)).map((f) => {
        const dia = dias[f];
        const items = (dia?.items || []).filter((i) => i.tipo !== 'quitado');
        const res = resumenDia(dia);
        return html`<section key=${f} class=${`dia ${f === hoy ? 'hoy' : ''}`}>
          <button type="button" class="tituloDia" onClick=${() => irDia(f)}>
            <h2>${mayus(nombreDia(f))} ${fechaCorta(f)}</h2>
            <span>${!items.length ? 'Descanso' : f <= hoy ? `${res.hechas} de ${res.plan} series` : `${res.plan} series`}</span>
          </button>
          ${f >= hoy && items.length > 0 && html`<ul class="lista chica">${items.map((it) => html`<${Previsto} key=${it.e} ruta=${ruta} it=${it} />`)}</ul>`}
        </section>`;
      })}
    </main>`;
}

export function CambiarSemana({ lunes, setLunes, hoy, max = 14 }) {
  return html`<div class="cambiarSemana">
    <button type="button" class="boton" onClick=${() => setLunes(sumar(lunes, -7))}>Anterior</button>
    <b>${fechaCorta(lunes)} al ${fechaCorta(sumar(lunes, 6))}</b>
    <button type="button" class="boton" disabled=${entre(hoy, lunes) >= max - 6} onClick=${() => setLunes(sumar(lunes, 7))}>Siguiente</button>
  </div>`;
}

function Perfil({ ruta, enlaces }) {
  const { almacen, info } = ruta;
  return html`<header class="campo bajo"><div class="fila"><span class="marca">Ruta</span><${Conexion} ruta=${ruta} ella /></div><h1>${info.nombre || 'Tu perfil'}</h1></header>
    <main class="contenido">
      <${FormPerfil} valor=${perfilDe(info, 'ella')} rol="ella" id="perfil" alCambiar=${(x, escribiendo) => { if (!escribiendo && x.nombre !== '') guardarPerfil(almacen, 'ella', x); }} />
      ${enlaces && html`<section><h2>Tenla como app en el celular</h2>
        <p>En iPhone, abre tu enlace en Safari, toca Compartir y luego "Agregar a inicio". En Android, abre el menú de Chrome y toca "Agregar a la pantalla principal".</p>
        <div class="acciones"><${Copiar} texto=${enlaces.ella}>Copiar mi enlace<//></div>
        <p class="tenue">Tu enlace es tu llave. Quien lo tenga puede ver y cambiar tus registros.</p></section>`}
    </main>`;
}

export function VistaElla({ almacen, enlaces }) {
  const ruta = useRuta(almacen);
  const [vista, setVista] = useState('hoy');
  const [fecha, setFecha] = useState(null);
  const caja = useRef();
  const ir = (v) => { setVista(v); caja.current?.scrollTo?.(0, 0); if (!caja.current?.closest('.duo')) scrollTo(0, 0); };
  return html`<div class="app ella" data-color=${ruta.info.color || 'petroleo'} ref=${caja}>
    <div class="pantalla">
      ${vista === 'hoy' && html`<${Hoy} ruta=${ruta} fecha=${fecha || ruta.hoy} setFecha=${(f) => setFecha(f === ruta.hoy ? null : f)} />`}
      ${vista === 'semana' && html`<${Semana} ruta=${ruta} irDia=${(f) => { setFecha(f === ruta.hoy ? null : f); ir('hoy'); }} />`}
      ${vista === 'progreso' && html`<${Progreso} ruta=${ruta} ella />`}
      ${vista === 'perfil' && html`<${Perfil} ruta=${ruta} enlaces=${enlaces} />`}
    </div>
    <${Nav} opciones=${[['hoy', 'Hoy'], ['semana', 'Semana'], ['progreso', 'Progreso'], ['perfil', 'Perfil']]} actual=${vista} ir=${(v) => { if (v === 'hoy') setFecha(null); ir(v); }} />
  </div>`;
}
