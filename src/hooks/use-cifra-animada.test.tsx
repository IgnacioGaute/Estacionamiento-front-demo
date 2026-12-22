/** @jest-environment jsdom */
import { act, render, screen } from '@testing-library/react';
import { useCifraAnimada } from './use-cifra-animada';

function Cifra({ valor }: { valor: number }) {
  return <span data-testid="cifra">{useCifraAnimada(valor)}</span>;
}
const cifra = () => Number(screen.getByTestId('cifra').textContent);

function preferir(reducir: boolean) {
  window.matchMedia = ((query: string) => ({ matches: reducir && query.includes('prefers-reduced-motion'), media: query, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as typeof window.matchMedia;
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('al entrar sube desde 0 hasta el valor exacto, frenando al final', () => {
  preferir(false);
  render(<Cifra valor={1234.5} />);
  expect(cifra()).toBe(0);
  act(() => { jest.advanceTimersByTime(200); });
  const temprano = cifra();
  expect(temprano).toBeGreaterThan(0);
  expect(temprano).toBeLessThan(1234.5);
  act(() => { jest.advanceTimersByTime(200); });
  // Con la curva que frena, a mitad de camino ya pasó largamente la mitad.
  expect(cifra()).toBeGreaterThan(1234.5 / 2);
  act(() => { jest.advanceTimersByTime(600); });
  expect(cifra()).toBe(1234.5);
});

test('si el valor cambia (otro período) va directo, sin volver a contar', () => {
  preferir(false);
  const { rerender } = render(<Cifra valor={500} />);
  act(() => { jest.advanceTimersByTime(100); });
  rerender(<Cifra valor={800} />);
  expect(cifra()).toBe(800);
  act(() => { jest.advanceTimersByTime(1000); });
  expect(cifra()).toBe(800);
  rerender(<Cifra valor={300} />);
  expect(cifra()).toBe(300);
});

test('con «reducir movimiento», o con una cifra chica, muestra el valor directo', () => {
  preferir(true);
  render(<Cifra valor={4200} />);
  expect(cifra()).toBe(4200);
  // Contar de 0 a 42 autos no muestra una magnitud y, mientras cuenta, muestra un dato falso.
  preferir(false);
  render(<Cifra valor={42} />);
  expect(screen.getAllByTestId('cifra')[1].textContent).toBe('42');
});

test('sube con la duración y la curva del gráfico que acompaña', () => {
  preferir(false);
  const lineal = (t: number) => t;
  function ConGrafico() {
    return <span data-testid="cifra">{useCifraAnimada(1000, { duracion: 1100, curva: lineal })}</span>;
  }
  render(<ConGrafico />);
  act(() => { jest.advanceTimersByTime(550); });
  // A mitad de los 1100 ms, con avance lineal, va por la mitad (un cuadro de margen).
  expect(cifra()).toBeGreaterThan(450);
  expect(cifra()).toBeLessThan(550);
  act(() => { jest.advanceTimersByTime(600); });
  expect(cifra()).toBe(1000);
});
