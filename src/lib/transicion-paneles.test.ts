import { anclada, emparejar, parecidas, rolDe, visible, type Caja } from './transicion-paneles';

const caja = (x: number, y: number, ancho: number, alto: number): Caja => ({ x, y, ancho, alto });
const ANCHO = 1200;

test('el papel de cada bloque sale de su forma', () => {
  expect(rolDe(caja(0, 0, 1100, 70), ANCHO)).toBe('barra');
  expect(rolDe(caja(0, 0, 280, 140), ANCHO)).toBe('metrica');
  expect(rolDe(caja(0, 0, 780, 420), ANCHO)).toBe('grande');
});

test('el esqueleto y la pantalla con datos en el mismo lugar son el mismo bloque', () => {
  expect(parecidas(caja(100, 200, 400, 300), caja(102, 204, 410, 296))).toBe(true);
  expect(parecidas(caja(100, 200, 400, 300), caja(100, 600, 400, 300))).toBe(false);
});

test('una tabla que llega con más filas que su esqueleto sigue siendo el mismo bloque', () => {
  expect(anclada(caja(143, 497, 1216, 400), caja(143, 497, 1216, 558))).toBe(true);
  expect(parecidas(caja(143, 497, 1216, 400), caja(143, 497, 1216, 558))).toBe(false);
  expect(anclada(caja(143, 497, 1216, 400), caja(143, 700, 1216, 400))).toBe(false);
  const { pares } = emparejar([caja(143, 497, 1216, 400), caja(143, 300, 1216, 90)], [caja(143, 300, 1216, 90), caja(143, 497, 1216, 558)], ANCHO);
  expect(new Map(pares).get(0)).toBe(1);
});

test('empareja primero lo que no se mueve, después por papel y en orden de lectura', () => {
  const viejos = [caja(0, 0, 1100, 70), caja(0, 100, 280, 140), caja(300, 100, 280, 140), caja(0, 300, 780, 420)];
  const nuevos = [caja(0, 300, 780, 420), caja(0, 0, 1100, 60), caja(600, 100, 280, 140), caja(0, 100, 280, 140)];
  const { pares, salen, entran } = emparejar(viejos, nuevos, ANCHO);
  const destino = new Map(pares);
  expect(destino.get(3)).toBe(0); // la tabla queda donde estaba
  expect(destino.get(0)).toBe(1); // la barra sigue siendo la barra
  expect(destino.get(1)).toBe(3); // la métrica que no se movió
  expect(destino.get(2)).toBe(2); // la otra métrica, a la nueva posición
  expect(salen).toEqual([]);
  expect(entran).toEqual([]);
});

test('una métrica chica puede transformarse en una tabla grande', () => {
  const viejos = [caja(0, 0, 280, 140), caja(300, 0, 280, 140)];
  const nuevos = [caja(0, 200, 1100, 600)];
  const { pares, salen, entran } = emparejar(viejos, nuevos, ANCHO);
  expect(pares).toEqual([[0, 0]]);
  expect(salen).toEqual([1]);
  expect(entran).toEqual([]);
});

test('lo que no tiene pareja entra o sale por su cuenta', () => {
  const { pares, salen, entran } = emparejar([caja(0, 0, 780, 420)], [caja(0, 0, 780, 420), caja(0, 500, 280, 140)], ANCHO);
  expect(pares).toEqual([[0, 0]]);
  expect(salen).toEqual([]);
  expect(entran).toEqual([1]);
});

test('solo se anima lo que se ve', () => {
  expect(visible(caja(0, 100, 300, 200), 900, 1440)).toBe(true);
  expect(visible(caja(0, 1400, 300, 200), 900, 1440)).toBe(false);
});
