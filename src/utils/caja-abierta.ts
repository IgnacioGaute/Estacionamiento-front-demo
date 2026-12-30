// Desde cuándo está abierta una caja (la sesión, no el turno: a las 00:00 el turno sigue en otro tramo
// y la caja es la misma). La idea es cerrarla y volver a abrirla cada día: con un día o más se avisa.
const UN_DIA = 86_400_000;
export const diasAbierta = (desde?: string | null) =>
  desde ? Math.max(0, Math.floor((Date.now() - new Date(desde).getTime()) / UN_DIA)) : 0;
export const haceDias = (dias: number) => `hace ${dias} ${dias === 1 ? 'día' : 'días'}`;
export const abiertaDesde = (desde: string) =>
  new Date(desde).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
