// Arranque: decide si se abre la ruta de alguien, la pantalla de inicio o el modo de prueba.

import { firebaseConfig } from '../config.js';
import { html, render, useState, useEffect, useErrorBoundary } from './vendor/preact.js';
import { Local, Nube, firebase, codigoNuevo } from './datos.js';
import { estadoDemo } from './demo.js';
import { VistaElla } from './ella.js';
import { VistaEntrenador } from './entrenador.js';
import { Copiar } from './ui.js';

const leerHash = () => {
  const [, rol, codigo] = location.hash.match(/^#(ella|entrenador)\/([a-z0-9]{20,40})$/) || [];
  return rol ? { rol, codigo } : null;
};
const recordar = (r) => { try { localStorage.setItem('ruta:ultima', JSON.stringify(r)); } catch { /* sin almacenamiento */ } };
const recordada = () => { try { return JSON.parse(localStorage.getItem('ruta:ultima')); } catch { return null; } };
const enlace = (rol, codigo) => `${location.origin}${location.pathname}#${rol}/${codigo}`;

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
      <p>${ancha ? 'Prueba con datos inventados. Marca una serie a la izquierda y mira al entrenador.' : 'Datos inventados'}</p>
      ${!ancha && html`<div class="conmutador" role="tablist">
        <button type="button" role="tab" aria-selected=${ver === 'ella'} onClick=${() => { setVer('ella'); scrollTo(0, 0); }}>Ella</button>
        <button type="button" role="tab" aria-selected=${ver === 'entrenador'} onClick=${() => { setVer('entrenador'); scrollTo(0, 0); }}>Entrenador</button></div>`}
      <button type="button" class="enlace" onClick=${() => almacen.reiniciar()}>Reiniciar</button>
    </div>
    ${ancha ? html`<div class="duo"><${VistaElla} almacen=${almacen} /><${VistaEntrenador} almacen=${almacen} /></div>`
      : ver === 'ella' ? html`<${VistaElla} almacen=${almacen} />` : html`<${VistaEntrenador} almacen=${almacen} />`}
  </div>`;
}

/* ---------- Inicio: crear una ruta o abrir la que ya existe ---------- */
function Inicio({ abrir }) {
  const [nombre, setNombre] = useState('');
  const [entrenador, setEntrenador] = useState('');
  const [pegado, setPegado] = useState('');
  const [creada, setCreada] = useState(null);
  const [error, setError] = useState('');
  const crear = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const codigo = codigoNuevo();
      const { fs, db } = await firebase(firebaseConfig);
      await Promise.race([
        fs.setDoc(fs.doc(db, 'espacios', codigo), { nombre: nombre.trim() || 'Ella', entrenador: entrenador.trim() || 'Entrenador', creado: Date.now(), objetivo: {}, reglas: {} }),
        new Promise((_, no) => setTimeout(() => no(new Error('tiempo')), 12000)),
      ]);
      setCreada(codigo);
    } catch (x) {
      setError(x.code === 'permission-denied' ? 'Firebase no dejó guardar. Revisa que hayas publicado las reglas de firestore.rules.' : 'No se pudo conectar con Firebase. Revisa la conexión y los datos de config.js.');
    }
  };
  if (creada) return html`<div class="inicio"><h1>La ruta está lista</h1>
    <p>Son dos enlaces, uno para cada quien. Guárdalos: son la única forma de entrar.</p>
    <div class="enlaces"><p><b>Para ${nombre || 'ella'}</b><code>${enlace('ella', creada)}</code><${Copiar} texto=${enlace('ella', creada)}>Copiar enlace<//></p>
    <p><b>Para ${entrenador || 'el entrenador'}</b><code>${enlace('entrenador', creada)}</code><${Copiar} texto=${enlace('entrenador', creada)}>Copiar enlace<//></p></div>
    <button type="button" class="boton principal" onClick=${() => abrir({ rol: 'entrenador', codigo: creada })}>Abrir como entrenador</button></div>`;
  return html`<div class="inicio"><h1>Ruta</h1>
    <p>Ella registra cada serie. El entrenador la ve al instante y el plan se acomoda solo.</p>
    <form onSubmit=${(e) => { e.preventDefault(); const m = pegado.match(/(ella|entrenador)\/([a-z0-9]{20,40})/); if (m) abrir({ rol: m[1], codigo: m[2] }); else setError('Ese enlace no está completo. Debe terminar en ella/ o entrenador/ y un código largo.'); }}>
      <h2>Ya tengo un enlace</h2>
      <label>Pega el enlace<input type="text" value=${pegado} onInput=${(e) => setPegado(e.target.value)} /></label>
      <button class="boton">Abrir</button>
    </form>
    <form onSubmit=${crear}>
      <h2>Crear una ruta nueva</h2>
      <label>Nombre de quien entrena<input type="text" value=${nombre} onInput=${(e) => setNombre(e.target.value)} /></label>
      <label>Nombre del entrenador<input type="text" value=${entrenador} onInput=${(e) => setEntrenador(e.target.value)} /></label>
      <button class="boton principal">Crear y ver los enlaces</button>
    </form>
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
  const enlaces = { ella: enlace('ella', codigo), entrenador: enlace('entrenador', codigo) };
  return html`${error && html`<p class="aviso fuerte flotante" role="alert">No se guardó el último cambio. Revisa la conexión e intenta de nuevo.</p>`}
    ${rol === 'ella' ? html`<${VistaElla} almacen=${almacen} />` : html`<${VistaEntrenador} almacen=${almacen} enlaces=${enlaces} />`}`;
}

function App() {
  const [ruta, setRuta] = useState(() => leerHash() || (location.hash ? null : recordada()));
  const [hash, setHash] = useState(location.hash);
  const [error] = useErrorBoundary((e) => console.error(e));
  useEffect(() => { const f = () => { setHash(location.hash); setRuta(leerHash()); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => {
    if (!firebaseConfig || !ruta) return;
    recordar(ruta);
    const h = `#${ruta.rol}/${ruta.codigo}`;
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

if (firebaseConfig && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
