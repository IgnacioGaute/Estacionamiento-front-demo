/** @jest-environment jsdom */
import { render, screen, within } from '@testing-library/react';
import dayjs from 'dayjs';
import type { PanelResumen } from '@/types/panel.type';
import { PanelGratuito } from './panel-gratuito';
import { agruparEntradas, serieEstadias } from './utilidades';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => '/admin/dashboard',
  useSearchParams: () => new URLSearchParams(''),
}));

// Las cifras del panel suben desde 0 al entrar. Estas pruebas miran el valor que queda, así que
// corren con «reducir movimiento» (el contador tiene su propia prueba en hooks/use-cifra-animada).
beforeAll(() => {
  window.matchMedia = ((query: string) => ({ matches: query.includes('prefers-reduced-motion'), media: query, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as typeof window.matchMedia;
});

const HOY = dayjs().format('YYYY-MM-DD');
const dias = (desde: string, n: number) => Array.from({ length: n }, (_, i) => dayjs(desde).add(i, 'day').format('YYYY-MM-DD'));

// Una playa gratuita: el backend devuelve lo cobrado en cero; el panel no lo muestra.
function panel(desde: string, n: number, correcciones = 0): PanelResumen {
  const fechas = dias(desde, n);
  return {
    rango: { desde, hasta: fechas[n - 1], dias: n },
    comparacion: { modo: 'anterior', desde: dayjs(desde).subtract(n, 'day').format('YYYY-MM-DD'), hasta: dayjs(desde).subtract(1, 'day').format('YYYY-MM-DD') },
    cobrado: { total: 0, porMedio: { CASH: 0, TRANSFER: 0, MERCADOPAGO: 0 }, porDia: fechas.map((fecha) => ({ fecha, total: 0, CASH: 0, TRANSFER: 0, MERCADOPAGO: 0 })), porHora: null, anterior: null },
    estadias: {
      entradas: 49, salidas: 42, ticketPromedio: null, duracionPromedio: 130,
      porDia: fechas.map((fecha, i) => ({ fecha, entradas: 4 + i, salidas: 3 + i, ticketPromedio: null, duracionPromedio: 120 + i })),
      anterior: { entradas: 35, salidas: 42, ticketPromedio: null, duracionPromedio: 140 },
    },
    hoy: { fecha: HOY, horaActual: 3, adentroPorHora: [2, 3, 5, 4], adentroAhora: 4, entradas: 6, salidas: 2 },
    calendario: [],
    avisos: { correccionesPendientes: correcciones, faltantes: { cantidad: 0, total: 0, ultimo: null } },
  };
}

test('muestra el movimiento del período sin nada de plata', () => {
  const { container } = render(<PanelGratuito panel={panel(dayjs(HOY).subtract(6, 'day').format('YYYY-MM-DD'), 7)} comparar="anterior" porHora={null} />);
  // Entradas del período con su variación frente al anterior (49 contra 35).
  expect(screen.getByRole('heading', { name: /^Entradas · / })).toBeInTheDocument();
  expect(screen.getByText('49')).toBeInTheDocument();
  expect(screen.getByText(/Subió 40,0%/)).toBeInTheDocument();
  expect(screen.getByText(/promedio 7 por día/)).toBeInTheDocument();
  const indicadores = screen.getByRole('region', { name: 'Indicadores del período' });
  expect(within(indicadores).getByText('Autos que salieron')).toBeInTheDocument();
  expect(within(indicadores).getByText('2 h 10 min')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Autos adentro' })).toBeInTheDocument();
  // Ni pesos, ni ticket promedio, ni cómo pagaron.
  expect(container.textContent).not.toMatch(/\$/);
  expect(screen.queryByText(/Ticket promedio|Cobrado|Cómo te pagaron/)).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Para mirar' })).not.toBeInTheDocument();
});

test('las correcciones pendientes se avisan', () => {
  render(<PanelGratuito panel={panel(dayjs(HOY).subtract(6, 'day').format('YYYY-MM-DD'), 7, 2)} comparar="anterior" porHora={null} />);
  expect(within(screen.getByRole('region', { name: 'Para mirar' })).getByRole('link', { name: /2 correcciones esperan tu revisión/ })).toHaveAttribute('href', '/tickets');
});

test('las entradas se agrupan como lo cobrado, y un solo día va hora por hora', () => {
  const semana = panel('2026-12-01', 14);
  const porSemana = agruparEntradas(semana, 'semana', null);
  expect(porSemana.map((b) => b.total)).toEqual([4 + 5 + 6 + 7 + 8 + 9, 10 + 11 + 12 + 13 + 14 + 15 + 16, 17]);
  expect(porSemana.every((b) => b.anterior === null)).toBe(true);
  expect(serieEstadias(semana, 'semana', 'salidas').map((s) => s.valor)).toEqual([3 + 4 + 5 + 6 + 7 + 8, 9 + 10 + 11 + 12 + 13 + 14 + 15, 16]);

  const otroDia = panel('2026-12-01', 1);
  const horas = Array.from({ length: 24 }, (_, h) => h);
  const porHora = agruparEntradas(otroDia, 'hora', horas);
  expect(porHora).toHaveLength(24);
  expect(porHora[9]).toMatchObject({ corta: '09 h', total: 9, etiqueta: '09:00 a 10:00' });
  // Sin la actividad del día no hay curva que dibujar.
  expect(agruparEntradas(otroDia, 'hora', null)).toEqual([]);
});
