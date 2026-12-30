// Vista del entrenador: seguir en vivo, revisar ajustes, armar el plan y poner las reglas.

import { html, useState, useEffect, useRef, useRuta, useAhora, Conexion, Liga, Camino, Cifra, ElegirEjercicio, TextoGuardado, Copiar, Nav,
  nombreDia, fechaCorta, mayus, cuando, hace, nombreEj, meta, porque, consecuencia, sobrante, unidad, cuantos, cuenta, listaSeries, sumar, ZONAS, TRENES } from './ui.js';
import { resumenDia, lunesDe, REGLAS } from './motor.js';
import { BORRAR } from './datos.js';
import { Progreso } from './progreso.js';
import { FormPerfil, perfilDe, guardarPerfil, deportista } from './perfil.js';
import { CambiarSemana, ESFUERZO } from './ella.js';

const LIMPIO = { s: BORRAR, r: BORRAR, kg: BORRAR, quitar: BORRAR, por: BORRAR, plan: BORRAR };
const claveDe = (it) => it.de || it.e;

function ajustes({ almacen, estado }, fecha) {
  const poner = (e, x) => almacen.mezclar(`ajustes/${fecha}`, { items: { [e]: x === BORRAR ? BORRAR : { ...LIMPIO, ...x } } });
  const extra = estado.ajustes[fecha]?.extra || [];
  return {
    fijar: (it, x) => poner(claveDe(it), x),
    comoElPlan: (it) => poner(claveDe(it), { plan: true }),
    soltar: (it) => poner(claveDe(it), BORRAR),
    quitar: (it) => poner(claveDe(it), { quitar: true }),
    aprobar: (it) => { const p = it.propuesta; poner(claveDe(it), p.de ? { por: { e: p.e, s: p.s, r: p.r, kg: p.kg } } : { s: p.s, r: p.r, kg: p.kg }); },
    agregar: (x) => almacen.mezclar(`ajustes/${fecha}`, { extra: [...extra.filter((y) => y.e !== x.e), x] }),
    sacarExtra: (e) => almacen.mezclar(`ajustes/${fecha}`, { extra: extra.filter((y) => y.e !== e) }),
    toque: (texto) => almacen.mezclar(`ajustes/${fecha}`, { toque: { texto, t: Date.now() } }),
    mensaje: (t) => almacen.mezclar(`ajustes/${fecha}`, { mensaje: t }),
  };
}

/* ---------- Un ejercicio de un día, con sus controles ---------- */
function Renglon({ ruta, fecha, it }) {
  const { cat, hoy } = ruta;
  const [edita, setEdita] = useState(false);
  const [v, set] = useState(null);
  const hacer = ajustes(ruta, fecha);
  const p = it.propuesta;
  const series = listaSeries(ruta.estado.registros[fecha]?.items?.[it.e]);
  const abrir = () => { set({ e: it.e, s: it.s, r: it.r, kg: it.kg ?? null }); setEdita(true); };
  const guardar = () => {
    const x = { s: v.s, r: v.r, kg: v.kg };
    if (it.tipo === 'agregado') hacer.agregar({ e: it.e, ...x });
    else hacer.fijar(it, v.e !== claveDe(it) ? { por: { e: v.e, ...x } } : x);
    setEdita(false);
  };
  const automatico = !it.mano && (it.tipo === 'baja' || it.tipo === 'cambio');
  return html`<li class=${`renglon ${it.tipo}`}>
    <span class="nombre">${nombreEj(cat, it.e)}</span>
    <span class="objetivo">${it.tipo === 'quitado' ? 'Quitado' : meta(cat, it.e, it)}</span>
    ${it.tipo !== 'igual' && html`<p class="ajuste">${porque(cat, it, hoy, null, true)}</p>`}
    ${series.length > 0 && html`<span class="marcas izq" aria-label="Lo que hizo">${series.map((x) => html`<b key=${x.n} class=${x.r > it.r ? 'mas' : ''}>${x.r}</b>`)}</span>`}
    ${it.perdon && html`<p class="ajuste">Lo dejaste como el plan aunque venía de hacer más.</p>`}
    ${p && html`<p class="ajuste">Propuesta: ${p.tipo === 'cambio' ? `cambiar por ${nombreEj(cat, p.e)}, ${meta(cat, p.e, p)}` : `bajar a ${meta(cat, p.e, p)}`}. ${mayus(cuando(p.motivo.fecha, hoy))} hizo ${cuenta(cat, claveDe(it), p.motivo.extra)} de más.</p>`}
    ${fecha >= hoy && !edita && html`<div class="acciones">
      ${p && html`<button type="button" class="boton principal" onClick=${() => hacer.aprobar(it)}>Aprobar</button>`}
      ${(automatico || p) && html`<button type="button" class="boton" onClick=${() => hacer.comoElPlan(it)}>Dejar como el plan</button>`}
      ${it.mano && it.tipo !== 'agregado' && html`<button type="button" class="boton" onClick=${() => hacer.soltar(it)}>Deshacer mi cambio</button>`}
      ${it.tipo !== 'quitado' && html`<button type="button" class="boton" onClick=${abrir}>Editar</button>`}
      ${it.tipo !== 'quitado' && html`<button type="button" class="boton" onClick=${() => (it.tipo === 'agregado' ? hacer.sacarExtra(it.e) : hacer.quitar(it))}>Quitar</button>`}
    </div>`}
    ${edita && html`<form class="editor" onSubmit=${(e) => { e.preventDefault(); guardar(); }}>
      ${it.tipo !== 'agregado' && html`<${ElegirEjercicio} cat=${cat} valor=${v.e} etiqueta="Ejercicio de este día" alElegir=${(e) => e && set({ ...v, e })} />`}
      <${Dosis} v=${v} set=${set} cat=${cat} />
      <div class="acciones"><button class="boton principal">Guardar para ${cuando(fecha, hoy)}</button><button type="button" class="boton" onClick=${() => setEdita(false)}>Cancelar</button></div>
    </form>`}
  </li>`;
}

function Dosis({ v, set, cat }) {
  return html`<div class="dosis">
    <label><${Cifra} valor=${v.s} min=${1} max=${20} etiqueta="Series" alCambiar=${(s) => set({ ...v, s })} /><span>series</span></label>
    <label><${Cifra} valor=${v.r} min=${1} etiqueta=${mayus(unidad(cat, v.e, true) || 'repeticiones')} alCambiar=${(r) => set({ ...v, r })} /><span>${cat[v.e]?.u === 'seg' ? 'seg' : 'reps'}</span></label>
    <label><${Cifra} valor=${v.kg} decimal vacio placeholder="–" etiqueta="Peso en kilos" alCambiar=${(kg) => set({ ...v, kg: kg || null })} /><span>kg</span></label>
  </div>`;
}

/* ---------- Mensajes rápidos: le saltan en pantalla mientras entrena ---------- */
const RAPIDOS = ['¡Vas muy bien!', 'Baja un poco el peso', 'Más lento y controlado', 'Descansa un poco más', 'Hasta ahí por hoy'];
function Rapidos({ ruta, enviar }) {
  const { estado, hoy, info } = ruta;
  const [otro, setOtro] = useState('');
  const x = estado.ajustes[hoy]?.toque;
  const visto = x && (estado.registros[hoy]?.visto || 0) >= x.t;
  return html`<section><h2>Dile algo ahora</h2>
    <div class="acciones">${RAPIDOS.map((t) => html`<button key=${t} type="button" class="boton" onClick=${() => enviar(t)}>${t}</button>`)}</div>
    <form class="filaForm" onSubmit=${(e) => { e.preventDefault(); const t = otro.trim(); if (t) { enviar(t); setOtro(''); } }}>
      <input id="otro-mensaje" type="text" maxlength="120" autocomplete="off" aria-label="Escribir otro mensaje" placeholder="Escribir otro" value=${otro} onInput=${(e) => setOtro(e.target.value)} /><button class="boton" disabled=${!otro.trim()}>Enviar</button></form>
    ${x && html`<p class="tenue" role="status">"${x.texto}": ${visto ? `${deportista(info)} ya lo vio.` : 'enviado, sin ver todavía.'}</p>`}
  </section>`;
}

/* ---------- En vivo ---------- */
function EnVivo({ ruta, ir }) {
  const { estado, dias, cat, hoy, info } = ruta;
  const ahora = useAhora();
  const dia = dias[hoy];
  const reg = dia.reg;
  const res = resumenDia(dia);
  const ella = deportista(info);
  const items = dia.items.filter((i) => i.tipo !== 'quitado');
  const extras = res.extras.map((e) => ({ e, s: 0, r: 0, kg: null, base: { s: 0, r: 0, kg: null }, tipo: 'extra' }));
  const empezo = res.hechas > 0;
  const titulo = !estado.plan ? 'Falta armar el plan'
    : reg?.fin ? `${ella} terminó: ${res.hechas} de ${res.plan} series`
    : empezo ? `${ella} va en ${res.hechas} de ${res.plan} series`
    : !items.length ? `${ella} descansa hoy` : `${ella} no ha empezado`;
  const sub = !estado.plan ? 'Define el objetivo, las fases y los ejercicios de cada día.'
    : reg?.fin ? `Entrenó ${cuantos(Math.max(1, Math.round((reg.fin - reg.inicio) / 60000)), 'minuto', 'minutos')}${reg.esfuerzo ? ` y le pareció ${ESFUERZO[reg.esfuerzo - 1].toLowerCase()}` : ''}.`
    : empezo ? `Última serie ${hace(reg.ultima, ahora)}.`
    : items.length ? `Hoy ${items.length === 1 ? 'toca' : 'tocan'} ${cuantos(items.length, 'ejercicio', 'ejercicios')}, ${cuantos(res.plan, 'serie', 'series')}.` : '';
  const cambios = [];
  for (let i = 1; i <= 7; i++) {
    const f = sumar(hoy, i);
    const l = (dias[f]?.items || []).filter((it) => it.propuesta || it.tipo !== 'igual' || it.perdon);
    if (l.length) cambios.push([f, l]);
  }
  const hacer = ajustes(ruta, hoy);
  const notas = [0, -1, -2, -3].map((n) => sumar(hoy, n)).filter((f) => estado.registros[f]?.nota);
  return html`<header class="campo">
      <h1>${titulo}</h1>
      <p class="sub">${sub}</p>
      ${!estado.plan ? html`<button type="button" class="boton claro" onClick=${() => ir('plan')}>Armar el plan</button>`
        : (items.length > 0 || extras.length > 0) && html`<${Liga} dia=${dia} cat=${cat} alto=${190} nombres />`}
    </header>
    <main class="contenido dosCol">
      <section>
        <h2>Serie por serie</h2>
        ${res.molestias.length > 0 && html`<p class="aviso fuerte">Reportó molestia en ${res.molestias.map((e) => nombreEj(cat, e).toLowerCase()).join(' y ')}.</p>`}
        <ul class="lista">${[...items, ...extras].map((it) => {
          const h = reg?.items?.[it.e];
          const s = listaSeries(h);
          const sobra = sobrante(it, h);
          const ef = consecuencia(ruta, it.e, hoy, hoy);
          return html`<li key=${it.e} class=${`vivo ${s.length ? 'va' : ''}`}>
            <span class="nombre">${nombreEj(cat, it.e)}</span>
            <span class="objetivo">${it.tipo === 'extra' ? 'Fuera del plan' : meta(cat, it.e, it)}</span>
            <span class="marcas">${Array.from({ length: Math.max(it.s, ...s.map((x) => x.n), 0) }, (_, i) => {
              const x = s.find((y) => y.n === i + 1);
              return html`<b key=${`${i}-${x?.r}`} class=${x ? (x.r > it.r ? 'mas nueva' : 'nueva') : 'falta'}>${x ? x.r : ''}${x?.kg && x.kg !== it.kg ? html`<small>${x.kg} kg</small>` : ''}</b>`;
            })}</span>
            ${it.tipo !== 'igual' && it.tipo !== 'extra' && html`<p class="ajuste">${porque(cat, it, hoy, null, true)}</p>`}
            ${sobra > 0 && html`<p class="aviso">Va ${cuenta(cat, it.e, sobra)} por encima. ${ef ? ef.texto : 'Dentro del margen.'}</p>`}
          </li>`;
        })}</ul>
        ${!items.length && !extras.length && html`<p class="vacio">${info.nombre ? `Cuando ${info.nombre} registre algo` : 'Cuando haya algo registrado'}, aparece aquí al instante.</p>`}
      </section>
      <div>
        <section>
          <h2>Lo que cambia en los próximos días</h2>
          ${!cambios.length && html`<p class="vacio">Nada. Todo sigue como está en el plan.</p>`}
          ${cambios.map(([f, l]) => html`<div key=${f}><h3>${mayus(cuando(f, hoy))}, ${fechaCorta(f)}</h3>
            <ul class="lista">${l.map((it) => html`<${Renglon} key=${claveDe(it)} ruta=${ruta} fecha=${f} it=${it} />`)}</ul></div>`)}
        </section>
        ${estado.plan && html`<${Rapidos} ruta=${ruta} enviar=${hacer.toque} />`}
        <section>
          <h2>Mensaje para hoy</h2>
          <${TextoGuardado} key=${hoy} id="mensaje-hoy" aria-label="Mensaje para hoy" valor=${estado.ajustes[hoy]?.mensaje} placeholder="Lo verá arriba de su entrenamiento" alGuardar=${hacer.mensaje} />
        </section>
        ${notas.length > 0 && html`<section><h2>Notas que dejó</h2>${notas.map((f) => html`<p key=${f} class="nota"><b>${mayus(cuando(f, hoy))}</b> ${estado.registros[f].nota}</p>`)}</section>`}
      </div>
    </main>`;
}

/* ---------- Semana ---------- */
function Semana({ ruta }) {
  const { dias, cat, hoy } = ruta;
  const [lunes, setLunes] = useState(lunesDe(hoy));
  return html`<header class="campo bajo"><h1>Semana</h1><p class="sub">Lo que cambies aquí vale solo para ese día. El plan no se toca.</p></header>
    <main class="contenido">
      <${CambiarSemana} lunes=${lunes} setLunes=${setLunes} hoy=${hoy} />
      <div class="semana">${Array.from({ length: 7 }, (_, i) => sumar(lunes, i)).map((f) => {
        const dia = dias[f] || { items: [] };
        const res = resumenDia(dia);
        const hacer = ajustes(ruta, f);
        return html`<section key=${f} class=${`dia ${f === hoy ? 'hoy' : ''}`}>
          <div class="tituloDia"><h2>${mayus(nombreDia(f))} ${fechaCorta(f)}</h2><span>${!dia.items.length ? 'Descanso' : f <= hoy ? `${res.hechas} de ${res.plan} series` : `${res.plan} series`}</span></div>
          <ul class="lista">${dia.items.map((it) => html`<${Renglon} key=${claveDe(it)} ruta=${ruta} fecha=${f} it=${it} />`)}</ul>
          ${f >= hoy && html`<${ElegirEjercicio} cat=${cat} texto="Agregar solo este día" sin=${dia.items.map((i) => i.e)}
            alElegir=${(e) => e && hacer.agregar({ e, s: 3, r: cat[e].u === 'seg' ? 30 : 12, kg: null })} />`}
        </section>`;
      })}</div>
    </main>`;
}

/* ---------- Plan ---------- */
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const copia = (x) => JSON.parse(JSON.stringify(x));
const idNuevo = () => Math.random().toString(36).slice(2, 8);

function Plan({ ruta, avisarSucio }) {
  const { estado, almacen, cat, hoy, info } = ruta;
  const inicial = () => ({
    objetivo: { texto: '', medida: '', unidad: '', desde: null, meta: null, ...info.objetivo },
    plan: estado.plan ? copia(estado.plan) : { inicio: lunesDe(hoy), fases: [{ id: idNuevo(), nombre: 'Fase 1', semanas: 4, dias: {} }] },
  });
  const [b, setB] = useState(inicial);
  const [sucio, setSucio] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [fi, setFi] = useState(0);
  const [dia, setDia] = useState(1);
  // Si no hay cambios a medias, sigue lo que llegue de la base.
  useEffect(() => { if (!sucio) setB(inicial()); }, [estado.plan, info.objetivo]);
  useEffect(() => { avisarSucio(sucio); return () => avisarSucio(false); }, [sucio]);
  const cambiar = (fn) => { const n = copia(b); fn(n); setB(n); setSucio(true); setGuardado(false); };
  const i = Math.min(fi, b.plan.fases.length - 1);
  const fase = b.plan.fases[i];
  const lista = fase.dias[dia] || [];
  const enLista = (fn) => cambiar((n) => { const f = n.plan.fases[i]; f.dias[dia] ||= []; fn(f.dias[dia], f); });
  const o = b.objetivo;
  const porZona = {};
  Object.values(fase.dias).flat().forEach((x) => { const z = cat[x.e]?.z; porZona[z] = (porZona[z] || 0) + (x.s || 0); });
  const guardar = () => {
    const plan = copia(b.plan);
    plan.inicio = lunesDe(plan.inicio);
    almacen.fijar('config/plan', plan);
    almacen.mezclar('info', { objetivo: b.objetivo });
    setSucio(false); setGuardado(true);
  };
  return html`<header class="campo bajo"><h1>${o.texto || 'Plan'}</h1>${estado.plan ? html`<${Camino} plan=${b.plan} hoy=${hoy} />` : html`<p class="sub">Empieza por el objetivo. Luego arma la semana de cada fase.</p>`}</header>
    <main class="contenido">
      <section class="formulario">
        <h2>Objetivo principal</h2>
        <label>Qué se busca<input type="text" value=${o.texto} placeholder="Fortalecer rodilla y volver a trotar" onInput=${(e) => cambiar((n) => { n.objetivo.texto = e.target.value; })} /></label>
        <div class="campos">
          <label>Cómo se mide (opcional)<input type="text" value=${o.medida} placeholder="Peso en prensa" onInput=${(e) => cambiar((n) => { n.objetivo.medida = e.target.value; })} /></label>
          <label>Unidad<input type="text" value=${o.unidad} placeholder="kg" onInput=${(e) => cambiar((n) => { n.objetivo.unidad = e.target.value; })} /></label>
          <label>Meta<${Cifra} valor=${o.meta} decimal vacio max=${9999} etiqueta="Meta" alCambiar=${(v) => cambiar((n) => { n.objetivo.meta = v; })} /></label>
        </div>
      </section>
      <section>
        <h2>Fases de la ruta</h2>
        <div class="pestanas" role="tablist">
          ${b.plan.fases.map((f, k) => html`<button key=${f.id} type="button" role="tab" aria-selected=${k === i} onClick=${() => setFi(k)}>${f.nombre || 'Sin nombre'}</button>`)}
          <button type="button" onClick=${() => { cambiar((n) => n.plan.fases.push({ id: idNuevo(), nombre: `Fase ${n.plan.fases.length + 1}`, semanas: 4, dias: copia(n.plan.fases[n.plan.fases.length - 1].dias) })); setFi(b.plan.fases.length); }}>Agregar fase</button>
        </div>
        <div class="campos">
          <label>Nombre<input type="text" value=${fase.nombre} onInput=${(e) => cambiar((n) => { n.plan.fases[i].nombre = e.target.value; })} /></label>
          <label>Semanas<${Cifra} valor=${fase.semanas} min=${1} max=${52} etiqueta="Semanas de la fase" alCambiar=${(v) => cambiar((n) => { n.plan.fases[i].semanas = v; })} /></label>
          <label>La ruta empieza<input type="date" value=${b.plan.inicio} onChange=${(e) => e.target.value && cambiar((n) => { n.plan.inicio = lunesDe(e.target.value); })} /></label>
        </div>
        <p class="tenue">Las semanas van de lunes a domingo. Una fase nueva copia la anterior para que solo cambies lo necesario.
          ${b.plan.fases.length > 1 && html` <button type="button" class="enlace" onClick=${() => { cambiar((n) => n.plan.fases.splice(i, 1)); setFi(0); }}>Quitar ${fase.nombre || 'esta fase'}</button>`}</p>
      </section>
      <section>
        <h2>Ejercicios de cada día en ${fase.nombre || 'esta fase'}</h2>
        <div class="pestanas dias" role="tablist">${DIAS.map((d, k) => html`<button key=${d} type="button" role="tab" aria-selected=${dia === k + 1} onClick=${() => setDia(k + 1)}>${mayus(d.slice(0, 3))}<small>${(fase.dias[k + 1] || []).length || '–'}</small></button>`)}</div>
        ${!lista.length && html`<p class="vacio">El ${DIAS[dia - 1]} es descanso. Agrega un ejercicio si toca entrenar.</p>`}
        <ul class="lista planDia">${lista.map((x, k) => html`<li key=${x.e}>
          <span class="nombre">${nombreEj(cat, x.e)}</span>
          <${Dosis} v=${x} cat=${cat} set=${(v) => enLista((l) => { l[k] = { ...l[k], ...v }; })} />
          <label class="alt">Si se pasa mucho, cambiar por<${ElegirEjercicio} cat=${cat} valor=${x.alt || ''} texto="Que la app elija" etiqueta=${`Reemplazo de ${nombreEj(cat, x.e)}`} sin=${[x.e]} alElegir=${(e) => enLista((l) => { l[k].alt = e || null; })} /></label>
          <div class="acciones">
            <button type="button" class="boton" disabled=${k === 0} onClick=${() => enLista((l) => l.splice(k - 1, 0, l.splice(k, 1)[0]))}>Subir</button>
            <button type="button" class="boton" onClick=${() => enLista((l) => l.splice(k, 1))}>Quitar</button>
          </div>
        </li>`)}</ul>
        <div class="acciones">
          <${ElegirEjercicio} cat=${cat} texto="Agregar ejercicio" sin=${lista.map((x) => x.e)} alElegir=${(e) => e && enLista((l) => l.push({ e, s: 3, r: cat[e].u === 'seg' ? 30 : 12, kg: null }))} />
          ${lista.length > 0 && html`<select aria-label="Copiar este día" onChange=${(e) => { const d = e.target.value; e.target.value = ''; if (d) { enLista((l, f) => { f.dias[d] = copia(l); }); setDia(+d); } }}>
            <option value="">Copiar este día al…</option>${DIAS.map((d, k) => k + 1 !== dia && html`<option key=${d} value=${k + 1}>${d}</option>`)}</select>`}
        </div>
        ${Object.keys(porZona).length > 0 && html`<p class="tenue">Series por semana: ${Object.entries(porZona).sort((a, c) => c[1] - a[1]).map(([z, n]) => `${(ZONAS[z] || 'otra').toLowerCase()} ${n}`).join(', ')}.</p>`}
      </section>
      ${(sucio || guardado) && html`<div class="guardar" role="status">${sucio
        ? html`<span>Hay cambios sin guardar</span><button type="button" class="boton" onClick=${() => { setB(inicial()); setSucio(false); }}>Descartar</button><button type="button" class="boton principal" onClick=${guardar}>Guardar plan</button>`
        : html`<span>Plan guardado. ${info.nombre ? `${info.nombre} ya lo ve.` : 'Ya se ve en la otra vista.'}</span>`}</div>`}
    </main>`;
}

/* ---------- Ajustes ---------- */
function Ajustes({ ruta, enlaces }) {
  const { almacen, info, cat } = ruta;
  const r = { ...REGLAS, ...info.reglas };
  const regla = (x) => almacen.mezclar('info', { reglas: x });
  const ej = (id, x) => almacen.mezclar('config/catalogo', { ej: { [id]: x } });
  const dudas = Object.values(cat).filter((x) => x.duda && !x.visto);
  return html`<header class="campo bajo"><h1>Ajustes</h1></header>
    <main class="contenido dosCol">
      <section class="reglas">
        <h2>Cuando hace más de lo previsto</h2>
        <p><label for="r-margen">Dejar pasar hasta</label> <${Cifra} id="r-margen" valor=${r.margen} max=${100} etiqueta="Margen en porcentaje" alCambiar=${(v) => regla({ margen: v })} /> % por encima del plan sin cambiar nada.</p>
        <p>Desde ahí, bajar el ejercicio la próxima vez que salga.</p>
        <p><label for="r-cambio">Desde</label> <${Cifra} id="r-cambio" valor=${r.cambio} min=${10} max=${90} etiqueta="Porcentaje para cambiar de ejercicio" alCambiar=${(v) => regla({ cambio: v })} /> % por encima, cambiarlo por otra zona.</p>
        <p><label for="r-vence">Olvidar el sobrante a los</label> <${Cifra} id="r-vence" valor=${r.vence} min=${1} max=${30} etiqueta="Días que se recuerda" alCambiar=${(v) => regla({ vence: v })} /> días.</p>
        <label class="opcion"><input type="radio" name="modo" checked=${r.auto} onChange=${() => regla({ auto: true })} /><span>Aplicar los ajustes solos. Yo los reviso y corrijo.</span></label>
        <label class="opcion"><input type="radio" name="modo" checked=${!r.auto} onChange=${() => regla({ auto: false })} /><span>Solo proponerlos. No cambian hasta que yo apruebe.</span></label>
        <p class="tenue">Si hace menos de lo previsto, la app nunca le sube la carga por su cuenta.</p>
      </section>
      <section>
        <h2>Tu perfil</h2>
        <${FormPerfil} valor=${perfilDe(info, 'entrenador')} rol="entrenador" id="ajustes" alCambiar=${(x, escribiendo) => { if (!escribiendo && x.nombre !== '') guardarPerfil(almacen, 'entrenador', x); }} />
        ${enlaces && html`<h2>Enlaces</h2>
          <div class="acciones"><${Copiar} texto=${enlaces.ella}>Copiar el enlace de ${info.nombre || 'quien entrena'}<//><${Copiar} texto=${enlaces.entrenador}>Copiar el mío<//>
          <button type="button" class="boton" onClick=${() => descargar(ruta)}>Descargar registros (CSV)</button></div>
          <p class="tenue">El enlace es la llave: quien lo tenga puede ver y cambiar los datos. Compártelo solo entre ustedes dos.</p>`}
      </section>
      <section class="ancha">
        <h2>Ejercicios</h2>
        ${dudas.length > 0 && html`<div class="dudas"><p>Por confirmar de la lista original:</p>${dudas.map((x) => html`<p key=${x.id}><b>${x.n}.</b> ${x.duda} <button type="button" class="enlace" onClick=${() => ej(x.id, { visto: true })}>Así está bien</button></p>`)}</div>`}
        ${Object.entries(TRENES).map(([t, nt]) => html`<details key=${t}><summary><b>${nt}</b><span>${Object.values(cat).filter((x) => x.t === t && !x.oculto).length} ejercicios</span></summary>
          <ul class="catalogo">${Object.values(cat).filter((x) => x.t === t).map((x) => html`<li key=${x.id} class=${x.oculto ? 'oculto' : ''}>
            <input type="text" aria-label="Nombre del ejercicio" value=${x.n} onBlur=${(e) => { const v = e.target.value.trim(); if (v && v !== x.n) ej(x.id, { n: v }); }} />
            <select aria-label=${`Zona de ${x.n}`} value=${x.z} onChange=${(e) => ej(x.id, { z: e.target.value })}>${Object.entries(ZONAS).map(([z, nz]) => html`<option key=${z} value=${z}>${nz}</option>`)}</select>
            <select aria-label=${`Unidad de ${x.n}`} value=${x.u} onChange=${(e) => ej(x.id, { u: e.target.value })}><option value="reps">Repeticiones</option><option value="seg">Segundos</option></select>
            <button type="button" class="boton" onClick=${() => ej(x.id, { oculto: !x.oculto })}>${x.oculto ? 'Mostrar' : 'Ocultar'}</button>
          </li>`)}</ul>
          <button type="button" class="boton" onClick=${() => ej(`x${idNuevo()}`, { n: 'Ejercicio nuevo', t, z: t === 'inf' ? 'cuadriceps' : t === 'sup' ? 'espalda' : 'core', u: 'reps' })}>Agregar ejercicio a ${nt.toLowerCase()}</button>
        </details>`)}
      </section>
    </main>`;
}

function descargar({ estado, cat }) {
  const celda = (v) => { let t = String(v ?? ''); if (/^[=+\-@]/.test(t) && !/^-?\d/.test(t)) t = `'${t}`; return `"${t.replace(/"/g, '""')}"`; };
  const filas = [['Fecha', 'Ejercicio', 'Serie', 'Meta', 'Hecho', 'Unidad', 'Kg', 'Molestia', 'Nota del día']];
  for (const f of Object.keys(estado.registros).sort()) {
    const reg = estado.registros[f];
    for (const [e, h] of Object.entries(reg.items || {})) {
      const it = reg.plan?.find((x) => x.e === e);
      for (const s of listaSeries(h)) filas.push([f, nombreEj(cat, e), s.n, it?.r, s.r, cat[e]?.u, String(s.kg ?? '').replace('.', ','), h.molestia ? 'Sí' : '', reg.nota]);
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`\ufeff${filas.map((x) => x.map(celda).join(';')).join('\r\n')}`], { type: 'text/csv' }));
  a.download = 'registros-ruta.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---------- Marco ---------- */
export function VistaEntrenador({ almacen, enlaces }) {
  const ruta = useRuta(almacen);
  const [vista, setVista] = useState('vivo');
  const [espera, setEspera] = useState(null);
  const sucio = useRef(false);
  const caja = useRef();
  const mover = (v) => { setVista(v); setEspera(null); caja.current?.scrollTo?.(0, 0); if (!caja.current?.closest('.duo')) scrollTo(0, 0); };
  const ir = (v) => (sucio.current && v !== vista ? setEspera(v) : mover(v));
  return html`<div class="app entrenador" data-color=${ruta.info.entrenadorColor || 'petroleo'} ref=${caja}>
    <div class="barra"><span class="marca">Ruta</span>
      <${Nav} opciones=${[['vivo', 'En vivo'], ['semana', 'Semana'], ['plan', 'Plan'], ['progreso', 'Progreso'], ['ajustes', 'Ajustes']]} actual=${vista} ir=${ir} />
      <${Conexion} ruta=${ruta} /></div>
    ${espera && html`<div class="guardar arriba" role="alertdialog" aria-label="Cambios sin guardar"><span>Si sales, pierdes los cambios del plan.</span><button type="button" class="boton" onClick=${() => { sucio.current = false; mover(espera); }}>Salir sin guardar</button><button type="button" class="boton principal" onClick=${() => setEspera(null)}>Seguir editando</button></div>`}
    <div class="pantalla">
      ${vista === 'vivo' && html`<${EnVivo} ruta=${ruta} ir=${ir} />`}
      ${vista === 'semana' && html`<${Semana} ruta=${ruta} />`}
      ${vista === 'plan' && html`<${Plan} ruta=${ruta} avisarSucio=${(s) => { sucio.current = s; }} />`}
      ${vista === 'progreso' && html`<${Progreso} ruta=${ruta} />`}
      ${vista === 'ajustes' && html`<${Ajustes} ruta=${ruta} enlaces=${enlaces} />`}
    </div>
  </div>`;
}
