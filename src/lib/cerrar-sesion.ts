import { signOut } from 'next-auth/react';
import { desactivarPush, soportadas } from './notificaciones-push';

// Al cerrar sesión, este equipo deja de recibir notificaciones: el próximo que lo use puede ser otra
// persona. Con límite: sin señal, cerrar sesión no puede quedar esperando.
export function cerrarSesion() {
  if (!soportadas() || Notification.permission !== 'granted') return signOut();
  return Promise.race([desactivarPush().catch(() => {}), new Promise((r) => setTimeout(r, 2000))]).then(() => signOut());
}
