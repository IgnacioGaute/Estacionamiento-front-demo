/** @jest-environment jsdom */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { FormasDePago } from './formas-de-pago';
import {
  cancelarTransferenciaAction,
  pagarConQrAction,
  pedirTransferenciaAction,
  verificarQrAction,
  verificarTransferenciaAction,
} from '@/actions/suscripciones/suscripciones.action';
import type { ResumenCuenta } from '@/types/suscripcion.type';

const refresh = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('./formulario-tarjeta', () => ({ FormularioTarjeta: () => null }));
jest.mock('@/actions/suscripciones/suscripciones.action', () => ({
  activarDebitoAction: jest.fn(),
  desactivarDebitoAction: jest.fn(),
  pagarConMercadoPagoAction: jest.fn(),
  verificarPagosAction: jest.fn(),
  pagarConQrAction: jest.fn(),
  verificarQrAction: jest.fn(),
  pedirTransferenciaAction: jest.fn(),
  verificarTransferenciaAction: jest.fn(),
  cancelarTransferenciaAction: jest.fn(),
}));

// Una cuenta con un pago vencido: solo se puede pagar una vez (el débito espera).
const cuenta = { debito: null, pagadoHasta: '2026-09-30', periodo: { meses: 1, nombre: 'Mensual', descuento: 0 }, importePeriodo: 113, proximoVencimiento: '2026-10-18' } as unknown as ResumenCuenta;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

test('con la caja de la plataforma, «Pagar con QR» muestra el código y se actualiza solo al pagarse', async () => {
  jest.mocked(pagarConQrAction).mockResolvedValue({
    data: { ordenId: 'ORD1', qrData: '000201qr', importe: 113, desde: '2026-10-18', hasta: '2026-10-31', vence: new Date(Date.now() + 15 * 60_000).toISOString() },
  });
  jest.mocked(verificarQrAction)
    .mockResolvedValueOnce({ data: { pagada: false, vencida: false, acreditado: false } })
    .mockResolvedValueOnce({ data: { pagada: true, vencida: false, acreditado: true } });
  render(<FormasDePago cuenta={cuenta} importe={113} debe email="admin@playa.test" clavePublica={null} qr />);

  fireEvent.click(screen.getByRole('button', { name: /Pagar con QR/ }));
  await act(async () => fireEvent.click(screen.getByRole('button', { name: /Mostrar QR/ })));
  expect(screen.getByTitle('Escaneá con cualquier banco o billetera')).toBeInTheDocument();
  expect(screen.getByText('Esperando el pago')).toBeInTheDocument();

  // La primera revisión todavía no lo ve pagado; la segunda sí.
  await act(async () => { jest.advanceTimersByTime(4000); });
  expect(screen.getByText('Esperando el pago')).toBeInTheDocument();
  await act(async () => { jest.advanceTimersByTime(4000); });
  expect(verificarQrAction).toHaveBeenLastCalledWith('ORD1');
  expect(screen.getByText('¡Listo! Recibimos tu pago')).toBeInTheDocument();
  expect(refresh).toHaveBeenCalled();
});

test('sin la caja de la plataforma no se ofrece el QR', () => {
  render(<FormasDePago cuenta={cuenta} importe={113} debe email="admin@playa.test" clavePublica={null} qr={false} />);
  expect(screen.queryByRole('button', { name: /Pagar con QR/ })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Pagar una vez con MercadoPago/ })).toBeInTheDocument();
});

const esperando = {
  estado: 'ESPERANDO' as const,
  importe: 113.37,
  base: 113,
  desde: '2026-10-18',
  vence: '2026-10-21T15:00:00.000Z',
  alias: 'plataforma.estacionamiento',
  cvu: '0000003100000000000001',
  titular: 'Plataforma SA',
};

test('transferencia al alias: muestra el importe exacto con sus centavos y se acredita sola', async () => {
  jest.mocked(pedirTransferenciaAction).mockResolvedValue({ data: esperando });
  jest.mocked(verificarTransferenciaAction)
    .mockResolvedValueOnce({ data: esperando })
    .mockResolvedValueOnce({ data: { estado: 'PAGADA' } });
  render(<FormasDePago cuenta={cuenta} importe={113} debe email="admin@playa.test" clavePublica={null} qr={false} transferencia={{ estado: 'SIN_PEDIDO' }} />);

  // Con la transferencia configurada es la única forma de pago: ni débito, ni link, ni QR.
  expect(screen.getByText('Transferencia al alias')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Débito automático/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Pagar una vez con MercadoPago/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Pagar con QR/ })).not.toBeInTheDocument();
  await act(async () => fireEvent.click(screen.getByRole('button', { name: /Ver los datos para transferir/ })));
  expect(screen.getByText('plataforma.estacionamiento')).toBeInTheDocument();
  expect(screen.getByText(',37')).toBeInTheDocument();
  expect(screen.getByText('Esperando tu transferencia')).toBeInTheDocument();

  await act(async () => { jest.advanceTimersByTime(5000); });
  expect(screen.getByText('Esperando tu transferencia')).toBeInTheDocument();
  await act(async () => { jest.advanceTimersByTime(5000); });
  expect(screen.getByText('¡Listo! Recibimos tu transferencia')).toBeInTheDocument();
  expect(refresh).toHaveBeenCalled();
});

test('transferencia: en revisión no se puede cancelar ni consulta', () => {
  render(<FormasDePago cuenta={cuenta} importe={113} debe email="admin@playa.test" clavePublica={null} qr={false} transferencia={{ ...esperando, estado: 'REVISION' }} />);
  expect(screen.getByText('Estamos revisando tu transferencia')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /pagar de otra forma/ })).not.toBeInTheDocument();
  act(() => { jest.advanceTimersByTime(20000); });
  expect(verificarTransferenciaAction).not.toHaveBeenCalled();
});

test('transferencia: «pagar de otra forma» la cancela; sin alias configurado no se ofrece', async () => {
  jest.mocked(cancelarTransferenciaAction).mockResolvedValue({ data: { estado: 'SIN_PEDIDO' } });
  const { unmount } = render(<FormasDePago cuenta={cuenta} importe={113} debe email="admin@playa.test" clavePublica={null} qr={false} transferencia={esperando} />);
  await act(async () => fireEvent.click(screen.getByRole('button', { name: /pagar de otra forma/ })));
  expect(cancelarTransferenciaAction).toHaveBeenCalled();
  expect(screen.getByRole('button', { name: /Ver los datos para transferir/ })).toBeInTheDocument();
  unmount();
  render(<FormasDePago cuenta={cuenta} importe={113} debe email="admin@playa.test" clavePublica={null} qr={false} />);
  expect(screen.queryByText('Transferencia al alias')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Pagar una vez con MercadoPago/ })).toBeInTheDocument();
});
