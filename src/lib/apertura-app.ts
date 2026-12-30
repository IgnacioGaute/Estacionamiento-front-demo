import { anotarAperturaAction } from '@/actions/notificaciones/notificaciones.action';
import { esAndroid, esAppInstalada, esIos } from '@/lib/dispositivo';

export const diaAR = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

// Anota si quien entró usa el ícono instalado o el navegador, y en qué equipo. Una vez por día: el
// celular no informa si la app está instalada, solo se sabe al abrirla. Si falla, se reintenta en la
// próxima carga; nunca molesta en la pantalla.
export async function anotarApertura(usuarioId: string) {
  const apertura = { sistema: esIos() ? 'ios' : esAndroid() ? 'android' : 'computadora', instalada: esAppInstalada() } as const;
  const clave = `apertura-app:${usuarioId}`;
  const valor = `${diaAR(new Date())}:${apertura.sistema}:${apertura.instalada}`;
  try {
    if (localStorage.getItem(clave) === valor) return;
    if (await anotarAperturaAction(apertura)) localStorage.setItem(clave, valor);
  } catch { /* sin conexión o sin almacenamiento */ }
}
