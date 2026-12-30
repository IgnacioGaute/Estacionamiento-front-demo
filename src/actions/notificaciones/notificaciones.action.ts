'use server';
import { tenantFetch } from '@/lib/tenant-fetch';
import { getAuthHeaders } from '@/lib/auth';
import type { Apertura, DispositivosDeUsuario } from '@/types/dispositivos.type';

const BASE = `${process.env.NEXT_PUBLIC_API_URL}/notificaciones`;
export type SuscripcionPush = { endpoint: string; keys: { p256dh: string; auth: string } };

async function enviar(ruta: string, cuerpo?: object) {
  const r = await tenantFetch(`${BASE}${ruta}`, { method: 'POST', headers: await getAuthHeaders(), body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  if (r.ok) return { ok: true as const };
  const datos = await r.json().catch(() => null);
  return { error: (datos?.code && typeof datos.message === 'string' ? datos.message : 'No se pudo guardar. Probá de nuevo.') as string };
}

// La clave con la que el navegador pide el permiso. null: apagadas en el servidor, no se ofrecen.
export async function clavePushAction(): Promise<string | null> {
  try {
    const r = await tenantFetch(`${BASE}/estado`, { headers: await getAuthHeaders(), cache: 'no-store' });
    return r.ok ? ((await r.json()).clavePublica ?? null) : null;
  } catch {
    return null;
  }
}
export async function registrarDispositivoAction(suscripcion: SuscripcionPush) {
  try { return await enviar('/dispositivos', { endpoint: suscripcion.endpoint, keys: suscripcion.keys }); } catch { return { error: 'No se pudo conectar con el servidor.' }; }
}
export async function quitarDispositivoAction(endpoint: string) {
  try { return await enviar('/dispositivos/quitar', { endpoint }); } catch { return { error: 'No se pudo conectar con el servidor.' }; }
}
export async function anotarAperturaAction(apertura: Pick<Apertura, 'sistema' | 'instalada'>): Promise<boolean> {
  try { return 'ok' in (await enviar('/apertura', apertura)); } catch { return false; }
}
// Solo super admin: de cada usuario de una empresa, si le llegan las notificaciones y cómo entra.
export async function dispositivosDeEmpresaAction(empresaId: string): Promise<DispositivosDeUsuario[] | null> {
  try {
    const r = await tenantFetch(`${process.env.NEXT_PUBLIC_API_URL}/tenancy/avisos/dispositivos/${encodeURIComponent(empresaId)}`, { headers: await getAuthHeaders(), cache: 'no-store' });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}
export async function probarNotificacionAction() {
  try { return await enviar('/prueba'); } catch { return { error: 'No se pudo conectar con el servidor.' }; }
}
