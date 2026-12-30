/** @jest-environment jsdom */
// El cartel de la app: en el celular y en una pestaña del navegador, cómo instalarla (cualquier rol);
// ya instalada o en la computadora, activar notificaciones, solo para la administración.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { CartelApp } from './cartel-app';
import { anotarAperturaAction, clavePushAction, registrarDispositivoAction } from '@/actions/notificaciones/notificaciones.action';
import { setInstallPrompt, type InstallPrompt } from '@/lib/pwa-install';

let rol = 'USER';
jest.mock('next-auth/react', () => ({ useSession: () => ({ data: { user: { id: 'u1', role: rol } } }) }));
jest.mock('@/lib/toast', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('@/actions/notificaciones/notificaciones.action', () => ({
  anotarAperturaAction: jest.fn(async () => true), clavePushAction: jest.fn(async () => 'QUJD'), registrarDispositivoAction: jest.fn(async () => ({ ok: true })), quitarDispositivoAction: jest.fn(async () => ({ ok: true })),
}));

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36';
const PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0 Safari/537.36';
const suscripcion = { endpoint: 'https://fcm.googleapis.com/x', options: {}, toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'p', auth: 'a' } }), unsubscribe: jest.fn(async () => true) };
let activa: typeof suscripcion | null = null;
let permiso: NotificationPermission = 'default';

function equipo(ua: string, { instalada = false, push = true } = {}) {
  Object.defineProperty(navigator, 'userAgent', { configurable: true, value: ua });
  window.matchMedia = ((query: string) => ({ matches: instalada && query.includes('standalone'), addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
  if (!push) { Reflect.deleteProperty(window, 'PushManager'); Reflect.deleteProperty(window, 'Notification'); return; }
  const registro = { pushManager: { getSubscription: async () => activa, subscribe: jest.fn(async () => (activa = suscripcion)) } };
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { ready: Promise.resolve(registro), getRegistration: async () => registro } });
  Object.assign(window, { PushManager: class {}, Notification: { get permission() { return permiso; }, requestPermission: jest.fn(async () => (permiso = 'granted')) } });
}
const mostrar = async () => { render(<CartelApp />); await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };

beforeEach(() => { localStorage.clear(); activa = null; permiso = 'default'; rol = 'USER'; setInstallPrompt(null); jest.clearAllMocks(); });

test('iPhone en el navegador: los pasos para instalar, también al operador, y «Ahora no» no insiste', async () => {
  equipo(IPHONE, { push: false });
  await mostrar();
  expect(screen.getByRole('region', { name: 'Instalá el sistema en tu celular' })).toHaveTextContent('Agregar a pantalla de inicio');
  expect(screen.getAllByRole('listitem')).toHaveLength(3);
  expect(screen.queryByText(/notificaciones/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Ahora no' }));
  expect(screen.queryByRole('region')).toBeNull();
  await mostrar();
  expect(screen.queryByRole('region')).toBeNull();
});

test('Android: con el botón del navegador instala de un toque; sin él, muestra los pasos', async () => {
  equipo(ANDROID);
  await mostrar();
  expect(screen.getByText(/«Instalar app»/)).toBeInTheDocument();
  const pedido = Object.assign(new Event('x'), { prompt: jest.fn(async () => {}), userChoice: Promise.resolve({ outcome: 'accepted' as const }) }) as InstallPrompt;
  act(() => setInstallPrompt(pedido));
  expect(screen.queryByText(/«Instalar app»/)).toBeNull();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Instalar' })); });
  expect(pedido.prompt).toHaveBeenCalled();
  expect(screen.queryByRole('region')).toBeNull();
});

test('instalada: el administrador activa las notificaciones; el operador no ve nada', async () => {
  equipo(IPHONE, { instalada: true });
  await mostrar();
  expect(screen.queryByRole('region')).toBeNull();
  expect(clavePushAction).not.toHaveBeenCalled();
  rol = 'ADMIN';
  await mostrar();
  expect(screen.getByRole('region', { name: 'Recibí los avisos en este dispositivo' })).toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Activar notificaciones' })); });
  expect(registrarDispositivoAction).toHaveBeenCalledWith({ endpoint: suscripcion.endpoint, keys: { p256dh: 'p', auth: 'a' } });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  expect(screen.queryByRole('region')).toBeNull();
});

test('anota una vez por día desde dónde se abrió, y de nuevo si pasa a usar el ícono', async () => {
  equipo(IPHONE, { push: false });
  await mostrar();
  await mostrar();
  expect(anotarAperturaAction).toHaveBeenCalledTimes(1);
  expect(anotarAperturaAction).toHaveBeenLastCalledWith({ sistema: 'ios', instalada: false });
  equipo(IPHONE, { instalada: true, push: false });
  jest.mocked(anotarAperturaAction).mockResolvedValueOnce(false);
  await mostrar();
  await mostrar();
  await mostrar();
  // La que no se pudo guardar se reintenta; después, ya no.
  expect(anotarAperturaAction).toHaveBeenCalledTimes(3);
  expect(anotarAperturaAction).toHaveBeenLastCalledWith({ sistema: 'ios', instalada: true });
});

test('en la computadora no ofrece instalar, y si entra un operador corta las del administrador anterior', async () => {
  equipo(PC);
  activa = suscripcion; permiso = 'granted';
  await mostrar();
  expect(screen.queryByRole('region')).toBeNull();
  expect(suscripcion.unsubscribe).toHaveBeenCalled();
  expect(registrarDispositivoAction).not.toHaveBeenCalled();
});
