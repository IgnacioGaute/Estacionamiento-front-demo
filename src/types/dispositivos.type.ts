// Desde dónde abre el sistema cada persona (ver docs/notificaciones.md del backend).
export type Sistema = 'ios' | 'android' | 'computadora';
export type Apertura = { sistema: Sistema; instalada: boolean; ultimaVez: string };
// `notificaciones`: en cuántos equipos le llegan hoy. `aperturas`: de la más reciente a la más vieja.
export type DispositivosDeUsuario = { usuarioId: string; notificaciones: number; aperturas: Apertura[] };
