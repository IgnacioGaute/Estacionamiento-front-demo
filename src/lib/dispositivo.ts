// Desde dónde se abrió el sistema: el ícono instalado o una pestaña del navegador, y en qué equipo.

// Abierta desde el ícono (sin la barra del navegador). navigator.standalone es de Safari.
export function esAppInstalada(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches || (window.navigator as { standalone?: boolean }).standalone === true;
}

export function esIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  // Un iPad se presenta como una Mac: lo delata la pantalla táctil.
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

export function esAndroid(): boolean {
  return typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);
}

// En iOS, Chrome (y cualquier otro navegador) corre sobre WebKit por Apple, así que tiene la misma
// limitación que Safari — pero el botón Compartir vive en un lugar distinto. Se identifica por "CriOS".
export function esChromeIos(): boolean {
  return typeof navigator !== 'undefined' && /crios/i.test(navigator.userAgent);
}
