'use server';
import { tenantFetch } from '@/lib/tenant-fetch';
import { getAuthHeaders } from '@/lib/auth';

export type AnalisisRecaudacion = { analisis: string; asOf: string; cierresEnPeriodo: number; cierresAnalizados: number };

// Historial de turnos › «Analizar con IA». El backend arma los datos del mismo filtro y los
// explica con Gemini; puede tardar hasta un minuto si el modelo principal no responde.
export async function analizarRecaudacionAction(filtros: { desde?: string; hasta?: string; usuarioId?: string }): Promise<{ result?: AnalisisRecaudacion; error?: string }> {
  try {
    const response = await tenantFetch(`${process.env.NEXT_PUBLIC_API_URL}/assistant/recaudacion`, {
      method: 'POST', headers: await getAuthHeaders(), cache: 'no-store',
      body: JSON.stringify(filtros), signal: AbortSignal.timeout(90000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return { error: typeof data.message === 'string' ? data.message : 'No se pudo analizar la caja.' };
    return { result: data };
  } catch { return { error: 'No pudimos conectar con el análisis. Probá de nuevo en un momento.' }; }
}
