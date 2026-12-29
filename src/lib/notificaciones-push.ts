import { clavePushAction, quitarDispositivoAction, registrarDispositivoAction, type SuscripcionPush } from '@/actions/notificaciones/notificaciones.action';

// Las notificaciones de este celular o computadora (Web Push). El permiso es del navegador; la
// suscripción, de este equipo y de quien inició sesión. En el iPhone solo existen con la app agregada
// a la pantalla de inicio: en una pestaña de Safari `soportadas()` da false.
export type EstadoPush = 'no-soportadas' | 'bloqueadas' | 'sin-activar' | 'activadas';

export const soportadas = () =>
  typeof window !== 'undefined' && window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const claveABytes = (clave: string) => {
  const base64 = (clave + '='.repeat((4 - (clave.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
};
const mismaClave = (s: PushSubscription, clave: string) => {
  const actual = s.options?.applicationServerKey;
  if (!actual) return true;
  const a = new Uint8Array(actual), b = claveABytes(clave);
  return a.length === b.length && a.every((x, i) => x === b[i]);
};
const suscripcionActual = async () => (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription() ?? null;

export async function estadoPush(): Promise<EstadoPush> {
  if (!soportadas()) return 'no-soportadas';
  if (Notification.permission === 'denied') return 'bloqueadas';
  return Notification.permission === 'granted' && (await suscripcionActual()) ? 'activadas' : 'sin-activar';
}

async function suscribir(clave: string) {
  const registro = await navigator.serviceWorker.ready;
  let actual = await registro.pushManager.getSubscription();
  // Con otra clave del servidor la suscripción vieja ya no recibe nada.
  if (actual && !mismaClave(actual, clave)) { await actual.unsubscribe(); actual = null; }
  const suscripcion = actual ?? (await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveABytes(clave) }));
  return registrarDispositivoAction(suscripcion.toJSON() as SuscripcionPush);
}

// Tiene que correr directo desde el toque: Safari no muestra el pedido de permiso si antes se esperó
// una consulta. Por eso la clave llega ya cargada.
export async function activarPush(clave: string): Promise<{ ok?: true; error?: string }> {
  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') return { error: permiso === 'denied' ? 'El navegador bloqueó las notificaciones. Se habilitan desde la configuración del sitio.' : 'No se activaron: falta permitirlas.' };
  try {
    return await suscribir(clave);
  } catch {
    return { error: 'Este navegador no pudo activar las notificaciones. Probá de nuevo o desde otro navegador.' };
  }
}

export async function desactivarPush() {
  if (!soportadas()) return;
  const actual = await suscripcionActual();
  if (!actual) return;
  await quitarDispositivoAction(actual.endpoint);
  await actual.unsubscribe();
}

// Al abrir el sistema con las notificaciones ya activadas: se vuelve a registrar, porque el servidor
// deja de enviar cuando cambia la contraseña o la clave. Si en este equipo entró un operador, se corta:
// los avisos del administrador que lo usaba antes no son para él.
export async function sincronizarPush(esAdmin: boolean, clave: string | null) {
  if (!soportadas()) return;
  try {
    const actual = await suscripcionActual();
    if (!actual) return;
    if (!esAdmin) await actual.unsubscribe();
    else if (clave && Notification.permission === 'granted') await suscribir(clave);
  } catch { /* se reintenta la próxima vez que se abra */ }
}

let pedido: Promise<string | null> | null = null;
// Una sola consulta por carga, compartida entre el cartel y el menú.
export const clavePush = () => (pedido ??= clavePushAction().then((c) => { if (!c) pedido = null; return c; }));
