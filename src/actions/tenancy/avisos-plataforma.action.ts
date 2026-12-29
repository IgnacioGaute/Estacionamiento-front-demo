'use server';
import { tenantFetch } from '@/lib/tenant-fetch';
import { getAuthHeaders } from '@/lib/auth';
import type { AvisosPlataforma, NuevoAvisoPlataforma, ResultadoEnvio } from '@/types/aviso-plataforma.type';

const URL_AVISOS = `${process.env.NEXT_PUBLIC_API_URL}/tenancy/avisos`;
async function leerError(r: Response, porDefecto: string): Promise<string> {
  const datos = await r.json().catch(() => null);
  return Array.isArray(datos?.message) ? datos.message.join('. ') : (datos?.message ?? porDefecto);
}

export async function listarAvisosPlataformaAction(page = 1): Promise<{ avisos?: AvisosPlataforma; error?: string }> {
  try {
    const r = await tenantFetch(`${URL_AVISOS}?page=${page}`, { headers: await getAuthHeaders(), cache: 'no-store' });
    return r.ok ? { avisos: await r.json() } : { error: await leerError(r, 'No se pudieron cargar los avisos enviados.') };
  } catch {
    return { error: 'No se pudo conectar con el servidor.' };
  }
}

export async function enviarAvisoPlataformaAction(aviso: NuevoAvisoPlataforma): Promise<{ resultado?: ResultadoEnvio; error?: string }> {
  try {
    const r = await tenantFetch(URL_AVISOS, { method: 'POST', headers: await getAuthHeaders(), body: JSON.stringify(aviso) });
    return r.ok ? { resultado: await r.json() } : { error: await leerError(r, 'No se pudo enviar el aviso.') };
  } catch {
    return { error: 'No se pudo confirmar el envío. Tocá Enviar de nuevo: si ya había salido, no se manda dos veces.' };
  }
}
