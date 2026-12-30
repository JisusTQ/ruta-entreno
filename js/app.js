// Arranque: decide si se abre la ruta de alguien, la pantalla de inicio o el modo de prueba.

import { firebaseConfig } from '../config.js';
import { html, render, useState, useEffect, useErrorBoundary } from './vendor/preact.js';
import { Local, Nube, firebase, codigoNuevo } from './datos.js';
import { estadoDemo } from './demo.js';
import { VistaElla } from './ella.js';
import { VistaEntrenador } from './entrenador.js';
import { Copiar } from './ui.js';
import { Bienvenida, perfilDe } from './perfil.js';

// En el enlace el rol se llama 'registro' o 'entrenador', para que sirva con cualquier persona.
const leer = (texto) => {
  const [, parte, codigo] = texto.trim().match(/#(registro|entrenador)\/([a-z0-9]{20,40})$/) || [];
  return parte ? { rol: parte === 'registro' ? 'ella' : 'entrenador', codigo } : null;
};
const leerHash = () => leer(location.hash);
const recordar = (r) => { try { localStorage.setItem('ruta:ultima', JSON.stringify(r)); } catch { /* sin almacenamiento */ } };
const recordada = () => { try { return JSON.parse(localStorage.getItem('ruta:ultima')); } catch { return null; } };
const parteDe = (rol) => (rol === 'ella' ? 'registro' : 'entrenador');
const enlace = (rol, codigo) => `${location.origin}${location.pathname}#${parteDe(rol)}/${codigo}`;

/* ---------- Modo de prueba: las dos vistas sobre los mismos datos ---------- */
const almacenPrueba = () => {
  const clave = `ruta:prueba:${new Date().toDateString()}`;
  // Los datos de prueba se arman de nuevo cada día; los viejos se borran.
  try { Object.keys(localStorage).filter((k) => k.startsWith('ruta:prueba:') && k !== clave).forEach((k) => localStorage.removeItem(k)); } catch { /* nada */ }
  return new Local(clave, estadoDemo);
};
function Prueba() {
  const [almacen] = useState(almacenPrueba);
  const [ancha, setAncha] = useState(innerWidth >= 1080);
  const [ver, setVer] = useState('ella');
  useEffect(() => { const f = () => setAncha(innerWidth >= 1080); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  return html`<div class="prueba">
    <div class="tira">
      <p>${ancha ? 'Prueba con datos inventados. Marca una serie a la izquierda y mira la vista del entrenador.' : 'Datos inventados'}</p>
      ${!ancha && html`<div class="conmutador" role="tablist">
        <button type="button" role="tab" aria-selected=${ver === 'ella'} onClick=${() => { setVer('ella'); scrollTo(0, 0); }}>Deportista</button>
        <button type="button" role="tab" aria-selected=${ver === 'entrenador'} onClick=${() => { setVer('entrenador'); scrollTo(0, 0); }}>Entrenador</button></div>`}
      <button type="button" class="enlace" onClick=${() => almacen.reiniciar()}>Reiniciar</button>
    </div>
    ${ancha ? html`<div class="duo"><${VistaElla} almacen=${almacen} /><${VistaEntrenador} almacen=${almacen} /></div>`
      : ver === 'ella' ? html`<${VistaElla} almacen=${almacen} />` : html`<${VistaEntrenador} almacen=${almacen} />`}
  </div>`;
}

/* ---------- Inicio: crear una ruta o abrir la que ya existe ---------- */
function Inicio({ abrir }) {
  const [pegado, setPegado] = useState('');
  const [creada, setCreada] = useState(null);
  const [error, setError] = useState('');
  const [creando, setCreando] = useState(false);
  const crear = async () => {
    setError(''); setCreando(true);
    try {
      const codigo = codigoNuevo();
      const { fs, db } = await firebase(firebaseConfig);
      await Promise.race([
        fs.setDoc(fs.doc(db, 'espacios', codigo), { creado: Date.now(), objetivo: {}, reglas: {} }),
        new Promise((_, no) => setTimeout(() => no(new Error('tiempo')), 12000)),
      ]);
      setCreada(codigo);
    } catch (x) {
      setError(x.code === 'permission-denied' ? 'Firebase no dejó guardar. Revisa que hayas publicado las reglas de firestore.rules.' : 'No se pudo conectar con Firebase. Revisa la conexión y los datos de config.js.');
    }
    setCreando(false);
  };
  if (creada) return html`<div class="inicio"><h1>La ruta está lista</h1>
    <p>Son dos enlaces, uno para cada quien. Guárdalos: son la única forma de entrar. Al abrirlos, cada persona pone su nombre.</p>
    <div class="enlaces"><p><b>Para quien entrena</b><code>${enlace('ella', creada)}</code><${Copiar} texto=${enlace('ella', creada)}>Copiar enlace<//></p>
    <p><b>Para quien arma el plan</b><code>${enlace('entrenador', creada)}</code><${Copiar} texto=${enlace('entrenador', creada)}>Copiar enlace<//></p></div></div>`;
  return html`<div class="inicio"><h1>Ruta</h1>
    <p>Registras cada serie, tu entrenador la ve al instante y el plan se acomoda solo.</p>
    <form onSubmit=${(e) => { e.preventDefault(); const r = leer(pegado); if (r) abrir(r); else setError('Ese enlace no está completo. Debe terminar en registro/ o entrenador/ y un código largo.'); }}>
      <h2>Ya tengo un enlace</h2>
      <label>Pega el enlace<input id="pegar" type="text" autocomplete="off" value=${pegado} onInput=${(e) => setPegado(e.target.value)} /></label>
      <button class="boton">Abrir</button>
    </form>
    <div class="acciones"><button type="button" class="boton claro" disabled=${creando} onClick=${crear}>${creando ? 'Creando' : 'Crear una ruta nueva'}</button></div>
    ${error && html`<p class="aviso fuerte" role="alert">${error}</p>`}
    <p><a href="#prueba">Ver el modo de prueba</a></p></div>`;
}

/* ---------- Ruta real ---------- */
const ERRORES = {
  'no-existe': ['Este enlace no abre ninguna ruta', 'Pide de nuevo el enlace completo. Puede que se haya cortado al copiarlo.'],
  permiso: ['Firebase no da acceso', 'Falta publicar las reglas que están en firestore.rules.'],
  lento: ['No hay conexión todavía', 'Sigo intentando. Revisa el internet del teléfono.'],
};
function Espacio({ rol, codigo, salir }) {
  const [almacen, setAlmacen] = useState(null);
  const [, tocar] = useState(0);
  const [falla, setFalla] = useState(null);
  useEffect(() => {
    let quitar;
    firebase(firebaseConfig).then(({ fs, db }) => {
      const a = new Nube(fs, db, codigo);
      quitar = a.suscribir(() => tocar((n) => n + 1));
      setAlmacen(a);
    }).catch(() => setFalla('lento'));
    return () => quitar?.();
  }, [codigo]);
  const error = falla || almacen?.error;
  if (!almacen?.listo) {
    const [t, p] = ERRORES[error] || ['Abriendo la ruta', ''];
    return html`<div class="inicio"><h1>${t}</h1><p>${p}</p>${error && html`<button type="button" class="boton" onClick=${salir}>Ir al inicio</button>`}</div>`;
  }
  if (!perfilDe(almacen.estado.info, rol).trato) return html`<${Bienvenida} almacen=${almacen} rol=${rol} />`;
  const enlaces = { ella: enlace('ella', codigo), entrenador: enlace('entrenador', codigo) };
  return html`${error && html`<p class="aviso fuerte flotante" role="alert">No se guardó el último cambio. Revisa la conexión e intenta de nuevo.</p>`}
    ${rol === 'ella' ? html`<${VistaElla} almacen=${almacen} enlaces=${enlaces} />` : html`<${VistaEntrenador} almacen=${almacen} enlaces=${enlaces} />`}`;
}

function App() {
  const [ruta, setRuta] = useState(() => leerHash() || (location.hash ? null : recordada()));
  const [hash, setHash] = useState(location.hash);
  const [error] = useErrorBoundary((e) => console.error(e));
  useEffect(() => { const f = () => { setHash(location.hash); setRuta(leerHash()); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => {
    if (!firebaseConfig || !ruta) return;
    recordar(ruta);
    const h = `#${parteDe(ruta.rol)}/${ruta.codigo}`;
    // Así el acceso directo de la pantalla de inicio abre la ruta correcta.
    if (location.hash !== h) history.replaceState(null, '', h);
  }, [ruta]);
  if (error) return html`<div class="inicio"><h1>Algo falló en esta pantalla</h1><p>Lo que ya registraste está guardado. Vuelve a cargar la página para seguir.</p><button type="button" class="boton principal" onClick=${() => location.reload()}>Volver a cargar</button></div>`;
  if (!firebaseConfig || hash === '#prueba') return html`<${Prueba} />`;
  if (ruta) return html`<${Espacio} key=${ruta.codigo} ...${ruta} salir=${() => { try { localStorage.removeItem('ruta:ultima'); } catch { /* nada */ } setRuta(null); history.replaceState(null, '', location.pathname); }} />`;
  return html`<${Inicio} abrir=${setRuta} />`;
}

const raiz = document.getElementById('raiz');
raiz.textContent = '';
render(html`<${App} />`, raiz);

if (firebaseConfig && isSecureContext && 'serviceWorker' in navigator) {
  const habia = !!navigator.serviceWorker.controller;
  const inicio = Date.now();
  // Si al abrir hay una versión nueva, entra de una vez. Más tarde no, para no interrumpir: entra la próxima vez.
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia && Date.now() - inicio < 10000) location.reload(); });
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
