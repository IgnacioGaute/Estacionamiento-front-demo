// Cálculos de la transición entre pantallas de la administración (components/transicion-paneles):
// qué tarjetas de la pantalla vieja se transforman en cuáles de la nueva. Sin DOM, para probarlos.

export type Caja = { x: number; y: number; ancho: number; alto: number };
export type Rol = 'barra' | 'metrica' | 'grande';

// El papel de un bloque según su forma, relativa al ancho del contenido: una barra ancha y baja
// (filtros, avisos, la franja de cifras), una tarjeta chica (una métrica) o un bloque grande (una
// tabla, un gráfico, una sección).
export function rolDe(c: Caja, anchoRaiz: number): Rol {
  if (c.alto <= 96 && c.ancho >= anchoRaiz * 0.5) return 'barra';
  if (c.ancho < anchoRaiz * 0.42 && c.alto <= 240) return 'metrica';
  return 'grande';
}

// Mismo lugar y casi el mismo tamaño: es el mismo bloque (el esqueleto que pasa a tener datos).
export function parecidas(a: Caja, b: Caja) {
  const centro = Math.hypot(a.x + a.ancho / 2 - (b.x + b.ancho / 2), a.y + a.alto / 2 - (b.y + b.alto / 2));
  return centro <= 24 && Math.abs(a.ancho - b.ancho) <= Math.max(16, a.ancho * 0.15) && Math.abs(a.alto - b.alto) <= Math.max(16, a.alto * 0.15);
}

// La misma esquina de arriba a la izquierda y casi el mismo ancho, aunque cambie el alto: es el
// mismo bloque que se completó (el esqueleto de una tabla que llega con más o menos filas).
export function anclada(a: Caja, b: Caja) {
  return Math.abs(a.x - b.x) <= 24 && Math.abs(a.y - b.y) <= 24 && Math.abs(a.ancho - b.ancho) <= Math.max(16, a.ancho * 0.15);
}

// Orden de lectura: de arriba abajo y, en la misma fila, de izquierda a derecha.
const lectura = (a: Caja, b: Caja) => (Math.abs(a.y - b.y) > 24 ? a.y - b.y : a.x - b.x);

// Empareja los bloques que se van con los que llegan, para que cada contenedor viaje y cambie de
// tamaño en lugar de desaparecer. Primero los que no cambian de lugar; después los del mismo papel,
// en orden de lectura; y lo que sobra, entre papeles distintos (una métrica puede volverse tabla).
// Lo que queda sin pareja sale o entra por su cuenta.
export function emparejar(origenes: Caja[], destinos: Caja[], anchoRaiz: number) {
  const pares: [number, number][] = [];
  const libresO = new Set(origenes.keys());
  const libresD = new Set(destinos.keys());
  const unir = (i: number, j: number) => { pares.push([i, j]); libresO.delete(i); libresD.delete(j); };

  for (const i of [...libresO]) {
    const j = [...libresD].find((d) => parecidas(origenes[i], destinos[d])) ?? [...libresD].find((d) => anclada(origenes[i], destinos[d]));
    if (j !== undefined) unir(i, j);
  }
  for (const rol of ['barra', 'metrica', 'grande'] as const) {
    const o = [...libresO].filter((i) => rolDe(origenes[i], anchoRaiz) === rol).sort((a, b) => lectura(origenes[a], origenes[b]));
    const d = [...libresD].filter((j) => rolDe(destinos[j], anchoRaiz) === rol).sort((a, b) => lectura(destinos[a], destinos[b]));
    for (let k = 0; k < Math.min(o.length, d.length); k++) unir(o[k], d[k]);
  }
  const o = [...libresO].sort((a, b) => lectura(origenes[a], origenes[b]));
  const d = [...libresD].sort((a, b) => lectura(destinos[a], destinos[b]));
  for (let k = 0; k < Math.min(o.length, d.length); k++) unir(o[k], d[k]);

  return { pares, salen: [...libresO], entran: [...libresD] };
}

// Si la caja se ve (con un margen): lo que está fuera de la pantalla no se anima.
export function visible(c: Caja, alto: number, ancho: number, margen = 80) {
  return c.y < alto + margen && c.y + c.alto > -margen && c.x < ancho + margen && c.x + c.ancho > -margen;
}
