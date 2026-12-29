'use client';

import { Bell, BellOff, BellRing } from 'lucide-react';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { probarNotificacionAction } from '@/actions/notificaciones/notificaciones.action';
import { useNotificacionesPush } from '@/hooks/use-notificaciones-push';
import { toast } from '@/lib/toast';

const CLASE = 'min-h-11 cursor-pointer gap-3 rounded-lg px-3 py-2 text-sm text-foreground transition-colors duration-150 hover:bg-white/[0.08] focus:bg-white/[0.08] lg:min-h-[38px] lg:gap-2.5 lg:px-2.5 lg:py-1.5 lg:text-[13px]';

// Activar, probar o desactivar las notificaciones de este equipo desde el menú de la cuenta (solo
// administración). Queda acá aunque el cartel se haya cerrado con «Ahora no».
export function NotificacionesMenuItem() {
  const push = useNotificacionesPush(true);
  if (!push.disponibles) return null;
  if (push.estado === 'bloqueadas')
    return (
      <DropdownMenuItem className={CLASE} onSelect={(e) => { e.preventDefault(); toast.info('El navegador las tiene bloqueadas', { description: 'Habilitalas en la configuración del sitio (el ícono junto a la dirección) o, en la app instalada, en los ajustes del celular.' }); }}>
        <BellOff className="size-3.5 text-muted-foreground" />Notificaciones bloqueadas
      </DropdownMenuItem>
    );
  const activar = async () => {
    const r = await push.activar();
    if (r.error) toast.error(r.error);
    else toast.success('Notificaciones activadas en este dispositivo.');
  };
  const probar = async () => {
    const r = await probarNotificacionAction();
    if ('error' in r) toast.error(r.error);
    else toast.success('Te mandamos una de prueba.');
  };
  const desactivar = async () => { await push.desactivar(); toast.success('Este dispositivo ya no recibe notificaciones.'); };
  if (push.estado === 'sin-activar')
    return <DropdownMenuItem className={CLASE} disabled={push.ocupado} onSelect={(e) => { e.preventDefault(); void activar(); }}><Bell className="size-3.5 text-muted-foreground" />Activar notificaciones</DropdownMenuItem>;
  return <>
    <DropdownMenuItem className={CLASE} onSelect={(e) => { e.preventDefault(); void probar(); }}><BellRing className="size-3.5 text-gm-yellow" />Probar notificaciones</DropdownMenuItem>
    <DropdownMenuItem className={CLASE} disabled={push.ocupado} onSelect={(e) => { e.preventDefault(); void desactivar(); }}><BellOff className="size-3.5 text-muted-foreground" />Desactivar notificaciones</DropdownMenuItem>
  </>;
}
