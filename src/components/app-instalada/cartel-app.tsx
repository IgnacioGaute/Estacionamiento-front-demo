'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useSession } from 'next-auth/react';
import { BellRing, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNotificacionesPush } from '@/hooks/use-notificaciones-push';
import { anotarApertura } from '@/lib/apertura-app';
import { esAndroid, esAppInstalada, esIos } from '@/lib/dispositivo';
import { sincronizarPush } from '@/lib/notificaciones-push';
import { getInstallPrompt, setInstallPrompt } from '@/lib/pwa-install';
import { toast } from '@/lib/toast';
import { PasosInstalar } from './pasos-instalar';

// «Ahora no» lo guarda en este equipo: vuelve a ofrecerse después de un mes, no en cada entrada.
const DIAS_SIN_INSISTIR = 30;
const guardado = (clave: string) => {
  try { return Date.now() - Number(localStorage.getItem(clave) ?? 0) < DIAS_SIN_INSISTIR * 86_400_000; } catch { return false; }
};
const guardar = (clave: string) => { try { localStorage.setItem(clave, String(Date.now())); } catch { /* sin almacenamiento, vuelve a aparecer */ } };
const INSTALAR = 'cartel-instalar', NOTIFICACIONES = 'cartel-notificaciones';

function Cartel({ icono, titulo, texto, children, acciones }: { icono: ReactNode; titulo: string; texto: string; children?: ReactNode; acciones: ReactNode }) {
  return (
    <section aria-label={titulo} className="mx-4 mt-2 rounded-2xl border border-border bg-card p-4 sm:mx-6">
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-gm-yellow/15 text-gm-yellow [&_svg]:size-5">{icono}</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold leading-tight">{titulo}</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{texto}</p>
        </div>
      </div>
      {children && <div className="mt-3.5">{children}</div>}
      <div className="mt-3.5 flex flex-wrap gap-2">{acciones}</div>
    </section>
  );
}

// Un cartel por vez bajo la barra superior. En el celular, abierto en una pestaña del navegador:
// cómo instalar el sistema, con sus pasos (cualquier rol). Si ya está instalado, o se dijo «Ahora no»,
// y quien entró administra: activar las notificaciones.
export function CartelApp() {
  const { data: session } = useSession();
  const rol = session?.user?.role;
  const usuarioId = session?.user?.id;
  const esAdmin = rol === 'ADMIN' || rol === 'SUPER_ADMIN';
  const push = useNotificacionesPush(esAdmin);
  const [sistema, setSistema] = useState<'ios' | 'android' | null>(null);
  const [conBoton, setConBoton] = useState(false);
  const [callados, setCallados] = useState<{ [clave: string]: boolean } | null>(null);

  useEffect(() => {
    setCallados({ [INSTALAR]: guardado(INSTALAR), [NOTIFICACIONES]: guardado(NOTIFICACIONES) });
    if (!esAppInstalada()) setSistema(esIos() ? 'ios' : esAndroid() ? 'android' : null);
    const mirar = () => setConBoton(!!getInstallPrompt());
    const instalada = () => setSistema(null);
    mirar();
    window.addEventListener('parking-install-ready', mirar);
    window.addEventListener('appinstalled', instalada);
    return () => { window.removeEventListener('parking-install-ready', mirar); window.removeEventListener('appinstalled', instalada); };
  }, []);
  useEffect(() => { if (usuarioId) void anotarApertura(usuarioId); }, [usuarioId]);
  useEffect(() => {
    if (rol && (!esAdmin || push.clave)) void sincronizarPush(esAdmin, push.clave);
  }, [rol, esAdmin, push.clave]);

  if (!callados) return null;
  const callar = (clave: string) => { guardar(clave); setCallados((c) => ({ ...c, [clave]: true })); };
  const ahoraNo = (clave: string) => <Button type="button" variant="ghost" onClick={() => callar(clave)}>Ahora no</Button>;

  if (sistema && !callados[INSTALAR]) {
    const instalar = async () => {
      const pedido = getInstallPrompt();
      if (!pedido) return;
      await pedido.prompt();
      const { outcome } = await pedido.userChoice;
      setInstallPrompt(null);
      if (outcome === 'accepted') setSistema(null);
    };
    return (
      <Cartel
        icono={<Smartphone />}
        titulo="Instalá el sistema en tu celular"
        texto={`Queda como una app más: se abre desde su ícono y a pantalla completa.${esAdmin && sistema === 'ios' ? ' En el iPhone, además, es la única forma de recibir notificaciones.' : ''}`}
        acciones={<>{conBoton && <Button type="button" onClick={() => void instalar()}>Instalar</Button>}{ahoraNo(INSTALAR)}</>}
      >
        {!conBoton && <PasosInstalar sistema={sistema} />}
      </Cartel>
    );
  }
  if (push.disponibles && push.estado === 'sin-activar' && !callados[NOTIFICACIONES]) {
    const activar = async () => {
      const r = await push.activar();
      if (r.error) toast.error(r.error);
      else toast.success('Notificaciones activadas en este dispositivo.');
    };
    return (
      <Cartel
        icono={<BellRing />}
        titulo="Recibí los avisos en este dispositivo"
        texto={rol === 'SUPER_ADMIN'
          ? 'Te avisa cuando hay una transferencia del plan para revisar o se suspende una cuenta, aunque tengas el sistema cerrado.'
          : 'Te avisa de los turnos con diferencia, las cajas sin cerrar, las deudas de inquilinos, el vencimiento del plan y los avisos del equipo, aunque tengas el sistema cerrado. Todo queda también en Avisos.'}
        acciones={<><Button type="button" disabled={push.ocupado} onClick={() => void activar()}>{push.ocupado ? 'Activando…' : 'Activar notificaciones'}</Button>{ahoraNo(NOTIFICACIONES)}</>}
      />
    );
  }
  return null;
}
