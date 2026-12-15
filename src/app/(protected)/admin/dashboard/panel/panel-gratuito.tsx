'use client';

import Link from 'next/link';
import { AlertTriangle, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CompararPanel, PanelResumen, VerPanel } from '@/types/panel.type';
import { FiltrosPanel } from './filtros-panel';
import { CobradoCometa } from './cobrado-cometa';
import { AutosAdentro } from './autos-adentro';
import { Minigrafico } from './minigraficos';
import { agruparEntradas, minutos, nombreRango, serieEstadias, vistaPorDefecto, vistasPosibles } from './utilidades';
import { usarFiltrosPanel } from './usar-filtros-panel';
import './panel.css';

const cantidad = (n: number) => Math.round(n).toLocaleString('es-AR');

// El panel de una playa gratuita: el mismo panel, con el movimiento de vehículos en lugar de lo
// cobrado. Las entradas del período van en la curva grande, los autos adentro hoy en el reloj, y
// salidas y estadía promedio debajo. Nada de plata: sin calendario de cobrado, medios de pago ni
// ticket promedio. `porHora`: las entradas de un día hora por hora (solo si el período es un día).
export function PanelGratuito({ panel, comparar, ver: verPedido, porHora }: { panel: PanelResumen; comparar: CompararPanel; ver?: VerPanel; porHora: number[] | null }) {
  const { cambiar, pendiente } = usarFiltrosPanel();
  const { desde, hasta, dias } = panel.rango;
  const vistas = vistasPosibles(dias);
  const ver = verPedido && vistas.includes(verPedido) ? verPedido : vistaPorDefecto(dias);
  const periodo = nombreRango(desde, hasta);
  const comparaTexto = panel.comparacion ? `Frente a ${nombreRango(panel.comparacion.desde, panel.comparacion.hasta)}` : null;
  const e = panel.estadias;
  const correcciones = panel.avisos.correccionesPendientes;

  return (
    <div className="space-y-4">
      <div data-tour="panel-filtros"><FiltrosPanel desde={desde} hasta={hasta} comparar={comparar} ver={ver} vistas={vistas} onCambiar={cambiar} disabled={pendiente} /></div>

      {correcciones > 0 && (
        <section aria-label="Para mirar" className="panel-subir flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-gm-atencion/25 bg-gm-atencion/[0.07] px-4 py-3">
          <span className="flex items-center gap-2.5 font-semibold">
            <span aria-hidden className="grid size-8 place-items-center rounded-[10px] bg-gm-atencion/15 text-gm-atencion"><AlertTriangle className="size-4" /></span>
            Una cosa para mirar
          </span>
          <Link href="/tickets" className="inline-flex min-h-9 items-center gap-1 rounded-full bg-gm-surface-2 px-3 text-[13px] text-gm-texto-2 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gm-yellow">
            {correcciones === 1 ? 'Una corrección espera' : `${correcciones} correcciones esperan`} tu revisión<ChevronRight className="size-3.5 text-gm-atencion" aria-hidden />
          </Link>
        </section>
      )}

      <div aria-busy={pendiente} className={cn('space-y-4 transition-opacity duration-200', pendiente && 'opacity-60')}>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
          <div data-tour="panel-entradas" className="grid min-w-0">
            <CobradoCometa titulo={`Entradas · ${periodo}`} serie="Entradas" formato={cantidad} baldes={agruparEntradas(panel, ver, porHora)}
              total={e.entradas} anteriorTotal={e.anterior?.entradas ?? null} compara={comparaTexto}
              promedio={dias > 1 ? `promedio ${cantidad(e.entradas / dias)} por día` : 'hora por hora'} />
          </div>
          <div data-tour="panel-adentro" className="grid min-w-0"><AutosAdentro porHora={panel.hoy.adentroPorHora} ahora={panel.hoy.adentroAhora} entradas={panel.hoy.entradas} salidas={panel.hoy.salidas} /></div>
        </div>

        <section aria-label="Indicadores del período" className="grid gap-4 sm:grid-cols-2">
          <Minigrafico titulo="Autos que salieron" valor={cantidad(e.salidas)} nota={`de ${cantidad(e.entradas)} que entraron`} actual={e.salidas} anterior={e.anterior?.salidas}
            serie={serieEstadias(panel, ver, 'salidas')} tipo="barras" formato={cantidad} />
          <Minigrafico titulo="Estadía promedio" valor={e.duracionPromedio !== null ? minutos(e.duracionPromedio) : '—'} nota="Cuánto se quedan" actual={e.duracionPromedio} anterior={e.anterior?.duracionPromedio}
            serie={serieEstadias(panel, ver, 'duracionPromedio')} tipo="linea" formato={minutos} sentido="neutro" />
        </section>
      </div>
    </div>
  );
}
