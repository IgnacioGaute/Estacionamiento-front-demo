'use client';
import { useCallback, useEffect, useState } from 'react';
import { activarPush, clavePush, desactivarPush, estadoPush, type EstadoPush } from '@/lib/notificaciones-push';

const CAMBIO = 'notificaciones-push-cambio';

// El estado de las notificaciones en este equipo, compartido entre el cartel y el menú de la cuenta.
// `disponibles` es false mientras no se sabe, para quien no administra y si el servidor no las tiene.
export function useNotificacionesPush(esAdmin: boolean) {
  const [clave, setClave] = useState<string | null>(null);
  const [estado, setEstado] = useState<EstadoPush | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (!esAdmin) return;
    let vigente = true;
    const mirar = () => void estadoPush().then((e) => { if (vigente) setEstado(e); }).catch(() => {});
    void clavePush().then((c) => { if (vigente) setClave(c); });
    mirar();
    window.addEventListener(CAMBIO, mirar);
    // Al volver de la configuración del celular el permiso puede haber cambiado.
    window.addEventListener('focus', mirar);
    return () => { vigente = false; window.removeEventListener(CAMBIO, mirar); window.removeEventListener('focus', mirar); };
  }, [esAdmin]);
  const correr = useCallback(async <T,>(fn: () => Promise<T>) => {
    setOcupado(true);
    try { return await fn(); } finally { setOcupado(false); window.dispatchEvent(new Event(CAMBIO)); }
  }, []);
  return {
    estado, ocupado, clave,
    disponibles: esAdmin && !!clave && estado !== null && estado !== 'no-soportadas',
    activar: () => correr(() => activarPush(clave!)),
    desactivar: () => correr(desactivarPush),
  };
}
