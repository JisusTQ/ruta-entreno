// Nombre, trato y color de cada persona. Se preguntan la primera vez que abre su enlace
// y se pueden cambiar después: ella en Perfil, el entrenador en Ajustes.

import { html, useState, useEffect } from './vendor/preact.js';
import { segun } from './catalogo.js';

export { segun };
export const TRATOS = [['f', 'Mujer'], ['m', 'Hombre'], ['n', 'Prefiero no decirlo']];
export const COLORES = [['petroleo', 'Petróleo', '#0b3b40'], ['ciruela', 'Ciruela', '#4a1a45'], ['azul', 'Azul', '#14306e'], ['carbon', 'Carbón', '#2b2b2e']];

// Dónde se guarda el perfil de cada quien dentro de la ruta.
const CAMPOS = {
  ella: { nombre: 'nombre', trato: 'trato', color: 'color' },
  entrenador: { nombre: 'entrenador', trato: 'entrenadorTrato', color: 'entrenadorColor' },
};
export const perfilDe = (info, rol) => Object.fromEntries(Object.entries(CAMPOS[rol]).map(([k, c]) => [k, info?.[c]]));
export const guardarPerfil = (almacen, rol, x) => almacen.mezclar('info', Object.fromEntries(Object.entries(x).map(([k, v]) => [CAMPOS[rol][k], v])));

// Cómo se nombra a cada uno en los textos.
export const deportista = (info) => info?.nombre || 'Quien entrena';
export function entrenadorDe(info, enFrase) {
  if (info?.entrenador) return info.entrenador;
  const t = segun(info?.entrenadorTrato || 'm', 'tu entrenadora', 'tu entrenador', 'quien te entrena');
  return enFrase ? t : t.charAt(0).toUpperCase() + t.slice(1);
}

export function FormPerfil({ valor, alCambiar, rol, id }) {
  const [nombre, setNombre] = useState(valor.nombre || '');
  useEffect(() => setNombre(valor.nombre || ''), [valor.nombre]);
  const color = valor.color || 'petroleo';
  return html`<div class="perfil">
    <label>${rol === 'ella' ? 'Cómo te llamas' : 'Tu nombre'}<input id=${`${id}-nombre`} type="text" maxlength="40" autocomplete="given-name" value=${nombre}
      onInput=${(e) => { setNombre(e.target.value); alCambiar({ nombre: e.target.value.trim() }, true); }} onBlur=${() => alCambiar({ nombre: nombre.trim() })} /></label>
    <fieldset><legend>Cómo te tratamos</legend><div class="opciones">
      ${TRATOS.map(([t, n]) => html`<label key=${t}><input type="radio" name=${`${id}-trato`} checked=${valor.trato === t} onChange=${() => alCambiar({ trato: t })} /><span>${n}</span></label>`)}
    </div></fieldset>
    <fieldset><legend>Tu color</legend><div class="opciones">
      ${COLORES.map(([c, n, h]) => html`<label key=${c}><input type="radio" name=${`${id}-color`} checked=${color === c} onChange=${() => alCambiar({ color: c })} /><span><i style=${{ background: h }}></i>${n}</span></label>`)}
    </div></fieldset>
  </div>`;
}

export function Bienvenida({ almacen, rol }) {
  const [v, set] = useState(() => ({ ...perfilDe(almacen.estado.info, rol) }));
  const [falta, setFalta] = useState('');
  const n = (v.nombre || '').trim();
  const saludo = segun(v.trato || 'n', 'Bienvenida', 'Bienvenido', 'Te damos la bienvenida');
  const empezar = (e) => {
    e.preventDefault();
    if (!n) return setFalta('Escribe tu nombre para seguir.');
    if (!v.trato) return setFalta('Elige cómo te tratamos.');
    guardarPerfil(almacen, rol, { nombre: n, trato: v.trato, color: v.color || 'petroleo' });
    scrollTo(0, 0);
    return undefined;
  };
  return html`<div class="app bienvenida" data-color=${v.color || 'petroleo'}>
    <header class="campo"><span class="marca">Ruta</span><h1>${saludo}${n ? `, ${n}` : ''}</h1>
      <p class="sub">${rol === 'ella' ? 'Aquí registras cada serie y ves qué te toca después.' : 'Aquí ves cada entrenamiento en vivo y armas el plan.'}</p></header>
    <main class="contenido"><form onSubmit=${empezar}>
      <${FormPerfil} valor=${v} rol=${rol} id="bienvenida" alCambiar=${(x) => { set((a) => ({ ...a, ...x })); setFalta(''); }} />
      ${falta && html`<p class="aviso" role="alert">${falta}</p>`}
      <button class="boton principal ancho">Empezar</button>
    </form></main>
  </div>`;
}
