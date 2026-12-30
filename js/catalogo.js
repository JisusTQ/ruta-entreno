// Lista de ejercicios.
// n = nombre, t = tren ('inf', 'sup', 'core'), z = zona principal,
// u = 'reps' o 'seg', duda = lo que conviene confirmar con el entrenador.
// El entrenador puede cambiar nombres, zonas y unidades desde la app (Ajustes).

export const TRENES = { inf: 'Tren inferior', sup: 'Tren superior', core: 'Core' };

export const ZONAS = {
  cuadriceps: 'Cuádriceps',
  isquios: 'Isquiotibiales',
  gluteoMayor: 'Glúteo mayor',
  gluteoMedio: 'Glúteo medio y abductores',
  aductores: 'Aductores',
  pantorrilla: 'Pantorrilla',
  tobillo: 'Tobillo y pie',
  espalda: 'Espalda',
  hombro: 'Hombro',
  pecho: 'Pecho',
  triceps: 'Tríceps',
  biceps: 'Bíceps',
  core: 'Core',
};

export const EJERCICIOS = {
  // Tren inferior
  prensa: { n: 'Prensa sentada', t: 'inf', z: 'cuadriceps' },
  extRodilla: { n: 'Extensión de rodilla', t: 'inf', z: 'cuadriceps' },
  extRodillaIso: { n: 'Extensión de rodilla isométrica', t: 'inf', z: 'cuadriceps', u: 'seg' },
  flexRodillaSentada: { n: 'Flexión de rodillas sentada', t: 'inf', z: 'isquios' },
  flexRodillaAcostada: { n: 'Flexión de rodilla acostada', t: 'inf', z: 'isquios' },
  aductores: { n: 'Aductores sentada', t: 'inf', z: 'aductores' },
  abductores: { n: 'Abductores sentada', t: 'inf', z: 'gluteoMedio' },
  abductorPolea: { n: 'Abductor de pie con polea y banda', t: 'inf', z: 'gluteoMedio' },
  pantorrillaSentada: { n: 'Pantorrillas sentada', t: 'inf', z: 'pantorrilla' },
  pantorrillaPie: { n: 'Pantorrilla de pie', t: 'inf', z: 'pantorrilla' },
  soleo: { n: 'Sóleo sentada', t: 'inf', z: 'pantorrilla', duda: 'Venía con signo de pregunta. Se parece mucho a "Pantorrillas sentada": ¿son el mismo?' },
  gluteoMayorCuad: { n: 'Glúteo mayor en cuadrupedia', t: 'inf', z: 'gluteoMayor' },
  gluteoMedioCuad: { n: 'Glúteo medio en cuadrupedia', t: 'inf', z: 'gluteoMedio' },
  gluteoMayorPie: { n: 'Glúteo mayor de pie', t: 'inf', z: 'gluteoMayor' },
  gluteoMedioPie: { n: 'Glúteo medio de pie', t: 'inf', z: 'gluteoMedio' },
  flexPie: { n: 'Plantiflexión y dorsiflexión del pie', t: 'inf', z: 'tobillo', duda: 'Venía como "Planificación y dorsiflexión del pie".' },
  inversionPie: { n: 'Inversión y eversión del pie', t: 'inf', z: 'tobillo', duda: 'Venía como "Inversión y versión del pie".' },
  tijera: { n: 'Tijera avanzada', t: 'inf', z: 'cuadriceps', duda: 'Venía al final de tren superior. Quedó aquí porque trabaja pierna.' },
  bulgara: { n: 'Sentadilla búlgara', t: 'inf', z: 'cuadriceps', duda: 'Venía al final de tren superior. Quedó aquí porque trabaja pierna.' },

  // Tren superior
  jalon: { n: 'Jalón adelante', t: 'sup', z: 'espalda' },
  jalonSupino: { n: 'Jalón agarre supino con polea', t: 'sup', z: 'espalda', duda: 'Venía como "Grado supino con polea".' },
  jalonNeutro: { n: 'Jalón adelante agarre neutro', t: 'sup', z: 'espalda' },
  remo: { n: 'Remo con mancuerna en cuadrupedia', t: 'sup', z: 'espalda' },
  aperturaInvertida: { n: 'Apertura invertida con banda', t: 'sup', z: 'espalda' },
  elevLateral: { n: 'Elevación lateral con mancuerna', t: 'sup', z: 'hombro' },
  flexHombro: { n: 'Flexión de hombro con mancuerna o banda', t: 'sup', z: 'hombro' },
  pressMilitar: { n: 'Press militar con mancuerna', t: 'sup', z: 'hombro' },
  pressPectoral: { n: 'Press de pectoral en máquina', t: 'sup', z: 'pecho' },
  flexiones: { n: 'Flexoextensión de codos en el piso, apoyo de rodillas', t: 'sup', z: 'pecho' },
  aperturas: { n: 'Apertura con mancuernas para pectoral', t: 'sup', z: 'pecho' },
  tricepsPolea: { n: 'Tríceps en polea', t: 'sup', z: 'triceps' },
  tricepsPatada: { n: 'Tríceps patada con mancuerna', t: 'sup', z: 'triceps' },
  pressFrances: { n: 'Press francés para tríceps', t: 'sup', z: 'triceps' },
  bicepsSentada: { n: 'Bíceps con mancuerna sentada', t: 'sup', z: 'biceps' },
  bicepsMartillo: { n: 'Bíceps martillo con mancuerna', t: 'sup', z: 'biceps' },
  bicepsPolea: { n: 'Bíceps con polea', t: 'sup', z: 'biceps' },
  bicepsBarra: { n: 'Bíceps con barra', t: 'sup', z: 'biceps' },

  // Core
  core: { n: 'Core', t: 'core', z: 'core', u: 'seg', duda: 'Quedó medido en segundos. ¿Qué ejercicio de core es?' },
};

// Une la lista de arriba con los cambios que haya guardado el entrenador.
export function catalogoDe(estado) {
  const cambios = estado?.catalogo?.ej || {};
  const todo = {};
  for (const id of new Set([...Object.keys(EJERCICIOS), ...Object.keys(cambios)])) {
    const x = { u: 'reps', ...EJERCICIOS[id], ...cambios[id], id };
    if (x.n) todo[id] = x;
  }
  return todo;
}
