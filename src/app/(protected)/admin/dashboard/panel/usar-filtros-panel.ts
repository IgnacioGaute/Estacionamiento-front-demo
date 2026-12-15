'use client';

import { useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { CambioFiltros } from './filtros-panel';

// Los filtros del panel viajan en la dirección (se pueden compartir o volver atrás). Lo usan el
// panel con cobro y el de la playa gratuita.
export function usarFiltrosPanel() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pendiente, startTransition] = useTransition();

  const cambiar = (c: CambioFiltros) => {
    const q = new URLSearchParams(params?.toString());
    if (c.desde) q.set('desde', c.desde);
    if (c.hasta) q.set('hasta', c.hasta);
    if (c.comparar) q.set('comparar', c.comparar);
    if (c.ver) q.set('ver', c.ver);
    // Al cambiar el período, la agrupación vuelve a la sugerida si la elegida ya no aplica.
    if ((c.desde || c.hasta) && !c.ver) q.delete('ver');
    startTransition(() => router.push(`${pathname}?${q.toString()}`, { scroll: false }));
  };

  return { cambiar, pendiente };
}
