// Guardado. Hay dos almacenes con la misma forma de uso:
//   - Nube: Firebase Firestore. Ella y el entrenador ven lo mismo en vivo.
//   - Local: solo este navegador. Se usa en el modo de prueba.
//
// Rutas: 'info', 'config/plan', 'config/catalogo',
//        'registros/AAAA-MM-DD', 'ajustes/AAAA-MM-DD', 'medidas/AAAA-MM-DD'

import { aISO, sumar } from './motor.js';

export const BORRAR = Symbol('borrar');
export const vacio = () => ({ info: null, plan: null, catalogo: null, registros: {}, ajustes: {}, medidas: {} });

const esMapa = (x) => x && typeof x === 'object' && !Array.isArray(x);
// Quita los undefined, que Firestore no acepta.
const limpiar = (x) => {
  if (Array.isArray(x)) return x.map(limpiar);
  if (!esMapa(x)) return x;
  return Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).map(([k, v]) => [k, limpiar(v)]));
};
function mezcla(a, b) {
  const r = { ...(esMapa(a) ? a : {}) };
  for (const [k, v] of Object.entries(b)) {
    if (v === BORRAR) delete r[k];
    else r[k] = esMapa(v) ? mezcla(r[k], v) : v;
  }
  return r;
}
// Aplica un cambio sobre el estado en memoria y devuelve un estado nuevo.
export function aplicar(estado, ruta, fn) {
  const [a, b] = ruta.split('/');
  if (a === 'info') return { ...estado, info: fn(estado.info) };
  if (a === 'config') return { ...estado, [b]: fn(estado[b]) };
  const grupo = { ...estado[a] };
  const v = fn(grupo[b]);
  if (v === null) delete grupo[b]; else grupo[b] = v;
  return { ...estado, [a]: grupo };
}

class Base {
  constructor() { this.oyentes = new Set(); this.estado = vacio(); this.listo = false; this.conexion = 'conectando'; this.error = null; }
  suscribir(fn) { this.oyentes.add(fn); return () => this.oyentes.delete(fn); }
  avisar() { for (const fn of this.oyentes) fn(); }
}

/* ---------- Modo de prueba ---------- */
export class Local extends Base {
  constructor(clave, crear) {
    super();
    this.clave = clave; this.crear = crear; this.conexion = 'local'; this.listo = true;
    this.estado = this.leer() || this.crear();
    // Si hay otra pestaña abierta, los cambios llegan aquí.
    addEventListener('storage', (e) => { if (e.key === clave) { this.estado = this.leer() || this.crear(); this.avisar(); } });
  }
  leer() { try { return JSON.parse(localStorage.getItem(this.clave)); } catch { return null; } }
  guardar(estado) {
    this.estado = estado;
    try { localStorage.setItem(this.clave, JSON.stringify(estado)); } catch { /* sin almacenamiento: queda en memoria */ }
    this.avisar();
  }
  mezclar(ruta, datos) { this.guardar(aplicar(this.estado, ruta, (v) => mezcla(v, limpiar(datos)))); }
  fijar(ruta, datos) { this.guardar(aplicar(this.estado, ruta, () => limpiar(datos))); }
  borrar(ruta) { this.guardar(aplicar(this.estado, ruta, () => null)); }
  reiniciar() { this.guardar(this.crear()); }
}

/* ---------- Nube ---------- */
export class Nube extends Base {
  // fs se puede reemplazar en las pruebas.
  constructor(fs, db, codigo) {
    super();
    this.fs = fs; this.db = db; this.codigo = codigo;
    this.pendientes = {}; this.deCache = {};
    this.raiz = fs.doc(db, 'espacios', codigo);
    this.escuchar();
    this.reloj = setTimeout(() => { if (!this.listo) { this.error = 'lento'; this.avisar(); } }, 12000);
  }
  ref(ruta) { return ruta === 'info' ? this.raiz : this.fs.doc(this.db, 'espacios', this.codigo, ...ruta.split('/')); }
  escuchar() {
    const { onSnapshot, collection, query, where, documentId } = this.fs;
    const meta = { includeMetadataChanges: true };
    const falla = (e) => {
      this.error = e.code === 'permission-denied' ? 'permiso' : e.code || 'desconocido';
      this.avisar();
    };
    const marcar = (nombre, snap) => {
      this.pendientes[nombre] = snap.metadata.hasPendingWrites;
      this.deCache[nombre] = snap.metadata.fromCache;
      const algo = (o) => Object.values(o).some(Boolean);
      this.conexion = algo(this.deCache) ? 'sin-conexion' : algo(this.pendientes) ? 'guardando' : 'en-linea';
    };
    onSnapshot(this.raiz, meta, (s) => {
      marcar('info', s);
      // Vacío y de la caché no quiere decir que no exista: hay que esperar al servidor.
      if (!s.exists() && s.metadata.fromCache) return;
      clearTimeout(this.reloj);
      this.error = s.exists() ? null : 'no-existe';
      this.estado = { ...this.estado, info: s.exists() ? s.data() : null };
      this.listo = s.exists();
      this.avisar();
    }, falla);
    const col = (nombre) => collection(this.db, 'espacios', this.codigo, nombre);
    onSnapshot(col('config'), meta, (s) => {
      marcar('config', s);
      const e = { ...this.estado, plan: null, catalogo: null };
      s.forEach((d) => { e[d.id] = d.data(); });
      if (s.metadata.fromCache && s.empty) return;
      this.estado = e; this.planListo = true; this.avisar();
    }, falla);
    const desde = sumar(aISO(), -200);
    for (const n of ['registros', 'ajustes', 'medidas']) {
      const origen = n === 'medidas' ? col(n) : query(col(n), where(documentId(), '>=', desde));
      onSnapshot(origen, meta, (s) => {
        marcar(n, s);
        const g = {};
        s.forEach((d) => { g[d.id] = d.data(); });
        this.estado = { ...this.estado, [n]: g };
        this.avisar();
      }, falla);
    }
  }
  convertir(x) {
    if (x === BORRAR) return this.fs.deleteField();
    if (!esMapa(x)) return x;
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, this.convertir(v)]));
  }
  escribir(promesa) {
    promesa.catch((e) => { this.error = e.code === 'permission-denied' ? 'permiso' : 'guardar'; this.avisar(); });
  }
  mezclar(ruta, datos) { this.escribir(this.fs.setDoc(this.ref(ruta), this.convertir(limpiar(datos)), { merge: true })); }
  fijar(ruta, datos) { this.escribir(this.fs.setDoc(this.ref(ruta), limpiar(datos))); }
  borrar(ruta) { this.escribir(this.fs.deleteDoc(this.ref(ruta))); }
}

let conexionFirebase;
export async function firebase(config) {
  conexionFirebase ||= (async () => {
    const fs = await import('./vendor/firebase.js');
    const app = fs.initializeApp(config);
    // Guarda una copia en el teléfono: en el gimnasio sin señal también se puede registrar.
    const db = fs.initializeFirestore(app, {
      localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
    });
    return { fs, db };
  })();
  return conexionFirebase;
}

export function codigoNuevo() {
  const letras = 'abcdefghjkmnpqrstuvwxyz23456789';
  // 25 letras al azar. Se descartan los valores que sesgarían el sorteo.
  let c = '';
  while (c.length < 25) for (const n of crypto.getRandomValues(new Uint8Array(40))) if (n < 248 && c.length < 25) c += letras[n % 31];
  return c;
}
