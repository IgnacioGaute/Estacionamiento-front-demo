import { Bell, BellOff, Smartphone } from 'lucide-react';
import { diaAR } from '@/lib/apertura-app';
import type { Apertura, DispositivosDeUsuario } from '@/types/dispositivos.type';

// Se anota una vez por día y por equipo: se dice el día, no la hora.
const cuando = (iso: string) => {
  const dias = Math.round((Date.parse(diaAR(new Date())) - Date.parse(diaAR(new Date(iso)))) / 86_400_000);
  return dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`;
};
const EQUIPO = { ios: 'iPhone', android: 'Android', computadora: 'computadora' } as const;
const enCelular = (a: Apertura) => a.sistema !== 'computadora';
const appDe = (d?: DispositivosDeUsuario) => d?.aperturas.find((a) => a.instalada && enCelular(a));

/** Cómo entra al sistema: si alguna vez abrió la app instalada en el celular, eso es lo que importa. */
export function comoEntra(d?: DispositivosDeUsuario): string {
  if (!d?.aperturas.length) return 'Sin datos todavía';
  const app = appDe(d);
  if (app) return `App en ${EQUIPO[app.sistema]} · ${cuando(app.ultimaVez)}`;
  const celular = d.aperturas.find(enCelular);
  if (celular) return `Sin la app: navegador del ${EQUIPO[celular.sistema]} · ${cuando(celular.ultimaVez)}`;
  return `Solo desde la computadora · ${cuando(d.aperturas[0].ultimaVez)}`;
}

/** La celda de cada usuario. Las notificaciones son de la administración: al operador no le corresponden. */
export function DispositivosUsuario({ datos, admin }: { datos?: DispositivosDeUsuario; admin: boolean }) {
  const activas = datos?.notificaciones ?? 0;
  const app = !!appDe(datos);
  const Campana = activas ? Bell : BellOff;
  return (
    <span className="grid gap-1 text-[12.5px] leading-snug">
      {admin && (
        <span className={`flex items-start gap-1.5 ${activas ? '' : 'text-muted-foreground'}`}>
          <Campana aria-hidden className={`mt-0.5 size-3.5 shrink-0 ${activas ? 'text-gm-ok' : ''}`} />
          {activas ? `Notificaciones en ${activas} ${activas === 1 ? 'equipo' : 'equipos'}` : 'Sin notificaciones'}
        </span>
      )}
      <span className={`flex items-start gap-1.5 ${app ? '' : 'text-muted-foreground'}`}>
        <Smartphone aria-hidden className={`mt-0.5 size-3.5 shrink-0 ${app ? 'text-gm-ok' : ''}`} />
        {comoEntra(datos)}
      </span>
    </span>
  );
}

/** «1 de 2 administradores con notificaciones · 3 de 5 con la app en el celular». */
export function resumenDispositivos(usuarios: { id: string; role: string }[], datos: Map<string, DispositivosDeUsuario>) {
  const administradores = usuarios.filter((u) => u.role === 'ADMIN');
  const conAvisos = administradores.filter((u) => (datos.get(u.id)?.notificaciones ?? 0) > 0).length;
  const conApp = usuarios.filter((u) => appDe(datos.get(u.id))).length;
  return `${conAvisos} de ${administradores.length} ${administradores.length === 1 ? 'administrador' : 'administradores'} con notificaciones · ${conApp} de ${usuarios.length} con la app en el celular`;
}
