/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { getTurnosAction } from '@/actions/turnos/cash-context.action';
import { analizarRecaudacionAction } from '@/actions/assistant/recaudacion.action';
import type { Turno } from '@/types/turno.type';
import { TurnosHistorialPanel } from './turnos-historial-panel';

jest.mock('@/actions/turnos/cash-context.action', () => ({ getTurnosAction: jest.fn(), getOperadoresAction: jest.fn().mockResolvedValue({ operadores: [] }) }));
jest.mock('@/actions/assistant/recaudacion.action', () => ({ analizarRecaudacionAction: jest.fn() }));
jest.mock('@/components/cobros-efectivo-historial', () => ({ CobrosEfectivoHistorial: () => null }));
jest.mock('@/components/cobros-sin-verificar-historial', () => ({ CobrosSinVerificarHistorial: () => null }));
jest.mock('@/components/billetes-contados', () => ({ BilletesContados: () => null }));

dayjs.extend(utc);
dayjs.extend(timezone);
const ayer = dayjs().tz('America/Argentina/Buenos_Aires').subtract(1, 'day').hour(21).minute(46);
const plata = (n: number) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n).replace(/\s/g, ' ');

const turno = {
  id: 't1', nombre: 'Turno', cashVersion: 2, estado: 'CERRADO', fechaApertura: ayer.hour(15).minute(2).toISOString(), fechaCierre: ayer.toISOString(),
  usuarioApertura: { firstName: 'Brian', lastName: 'Paolasso' }, usuarioCierre: { firstName: 'Brian', lastName: 'Paolasso' }, caja: { id: 'c', nombre: 'Caja principal', principal: true, activa: true },
  fondoInicial: 15500, efectivoContado: 187500, efectivoTeorico: 188000, diferencia: 500, efectivoParaSiguiente: 15500, cierreCaja: true, cierreForzado: false,
  recaudacion: { efectivoSistema: 174500, mercadoPagoAlias: 32000, mercadoPagoQr: 8500, transferencias: 6000, digital: 46500, diferencia: 500, contado: true, sinContar: false, efectivo: 174000, recaudado: 220500, recaudadoSistema: 221000, cobrosEfectivo: 52 },
} as unknown as Turno;
const summary = { total: 2, diferencias: 1, sinConteo: 0, porDia: { [ayer.format('YYYY-MM-DD')]: { cierres: 2, recaudado: 479900 } },
  recaudacion: { cierres: 2, recaudado: 479900, recaudadoSistema: 497500, efectivo: 395000, efectivoSinContar: 0, mercadoPagoAlias: 56000, mercadoPagoQr: 17900, transferencias: 11000,
    faltantes: { monto: 17600, turnos: 2 }, sobrantes: { monto: 0, turnos: 0 } } };

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getTurnosAction).mockResolvedValue({ result: { data: [turno], meta: { totalItems: 2 }, summary } });
});

test('muestra lo recaudado según lo contado: total del período, del día y del turno, con lo del sistema junto a la diferencia', async () => {
  render(<TurnosHistorialPanel />);
  const resumen = await screen.findByRole('region', { name: 'Recaudado en 7 días' });
  expect(resumen).toHaveTextContent(`Recaudado en 7 días${plata(479900)}`);
  expect(resumen).toHaveTextContent(`El sistema registró ${plata(497500)}`);
  expect(resumen).toHaveTextContent(`contaron ${plata(17600)} menos`);
  expect(within(resumen).getByText(`Faltaron ${plata(17600)} en 2 turnos`)).toBeInTheDocument();
  expect(screen.getByText('2 cierres ·')).toHaveTextContent(plata(479900));
  const fila = screen.getByText('Brian Paolasso').closest('summary')!;
  expect(fila).toHaveTextContent(`Recaudó${plata(220500)}`);
  expect(fila).toHaveTextContent(`Faltaron ${plata(500)}`);
  expect(fila).toHaveTextContent(`Sistema ${plata(221000)}`);
  // Un lector de pantalla lo oye como frase: «El sistema registró».
  // (Dos copias: junto al nombre desde sm y en su propio renglón en el celular; el CSS muestra una.)
  expect(within(fila).getAllByText(/El sistema registró/).map(e => e.className)).toEqual(['sr-only', 'sr-only']);
  // La cifra de dinero de la fila es una sola: ya no repite lo contado en la caja.
  expect(fila).not.toHaveTextContent('Contó');
});

test('analiza el período elegido con IA y lo descarta al cambiar de filtro', async () => {
  jest.mocked(analizarRecaudacionAction).mockResolvedValue({ result: { analisis: 'Faltaron **$ 500** en el turno de Brian.\n\n**Qué hacer**\n- Revisar la transferencia de las 14:20.', asOf: new Date().toISOString(), cierresEnPeriodo: 2, cierresAnalizados: 2 } });
  render(<TurnosHistorialPanel />);
  await screen.findByText('Brian Paolasso');
  fireEvent.click(screen.getByRole('button', { name: 'Analizar con IA' }));
  const panel = await screen.findByRole('region', { name: 'Análisis con IA' });
  expect(await within(panel).findByText('Revisar la transferencia de las 14:20.')).toBeInTheDocument();
  expect(within(panel).getByText('$ 500').tagName).toBe('STRONG');
  expect(within(panel).getByText('Qué hacer').tagName).toBe('P');
  const hoy = dayjs().tz('America/Argentina/Buenos_Aires');
  expect(analizarRecaudacionAction).toHaveBeenCalledWith({ usuarioId: undefined, desde: hoy.subtract(6, 'day').format('YYYY-MM-DD'), hasta: hoy.format('YYYY-MM-DD') });
  expect(screen.getByRole('button', { name: 'Volver a analizar' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '30 días' }));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Análisis con IA' })).not.toBeInTheDocument());
});

test('si el análisis falla se puede reintentar', async () => {
  jest.mocked(analizarRecaudacionAction).mockResolvedValueOnce({ error: 'Se alcanzó la cuota de Gemini. Intentá más tarde.' })
    .mockResolvedValueOnce({ result: { analisis: 'La caja cuadró.', asOf: new Date().toISOString(), cierresEnPeriodo: 2, cierresAnalizados: 2 } });
  render(<TurnosHistorialPanel />);
  await screen.findByText('Brian Paolasso');
  fireEvent.click(screen.getByRole('button', { name: 'Analizar con IA' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('cuota de Gemini');
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByText('La caja cuadró.')).toBeInTheDocument();
});
