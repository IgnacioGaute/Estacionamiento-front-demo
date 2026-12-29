'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { MapPin } from 'lucide-react';
import { selectPlayaAction } from '@/actions/tenancy/context.action';
import { useTenant } from '@/components/tenant-provider';
import { Button } from '@/components/ui/button';
import { toast } from '@/lib/toast';

// Se llegó tocando una notificación (/notes?playa=…) de una playa que no es la elegida. No se cambia
// sola: puede haber un cobro a medio hacer de esta playa en otra ventana.
export function AvisoDeOtraPlaya() {
  const pedida = useSearchParams()?.get('playa');
  const { playaId, context } = useTenant();
  const [cambiando, setCambiando] = useState(false);
  const playa = pedida && pedida !== playaId ? context?.playas.find((p) => p.id === pedida) : undefined;
  if (!playa) return null;
  const cambiar = async () => {
    setCambiando(true);
    const r = await selectPlayaAction(playa.id);
    if (r.error) { toast.error(r.error); setCambiando(false); return; }
    window.location.assign('/notes');
  };
  return (
    <div role="status" className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-gm-yellow/35 bg-gm-yellow/[0.08] px-4 py-3 text-[14px]">
      <MapPin className="size-4 shrink-0 text-gm-yellow" aria-hidden />
      <p className="min-w-0 flex-1">El aviso que tocaste es de <strong>{playa.nombre}</strong>.</p>
      <Button type="button" onClick={() => void cambiar()} disabled={cambiando}>{cambiando ? 'Cambiando…' : `Ir a ${playa.nombre}`}</Button>
    </div>
  );
}
