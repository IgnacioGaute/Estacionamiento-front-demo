"use client";

// Día/Sem/Mes en el celular: igual que «Por hora». El buscador en pastilla, los grupos con su
// encabezado (primero las vencidas, en naranja) y cada estadía en una fila como la de los vehículos
// por hora: la chapa y el tipo a la izquierda, hasta cuándo puede quedarse en grande y, debajo, la
// duración, el apellido y si está pagada.

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronRight, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AnimatedScrollList } from "@/components/animated-scroll-list";
import { PlateChip } from "@/components/plate-chip";
import { VehicleTypeBadge } from "@/components/vehicle-type-badge";
import { formatImporte } from "@/components/pricing-breakdown";
import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import { cn } from "@/lib/utils";
import { TicketRegistrationForDay } from "@/types/ticket-registration-for-day.type";
import { UNIDAD_ESTADIA_LARGA, vencimientoEstadiaLarga, venceCorto } from "@/utils/estadia-larga";
import { retireOverdueRegistrationsAction } from "@/actions/tickets/retire-overdue-registrations.action";

const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase();

function FilaEstadiaLarga({ r, vencida, ahora, resaltar, onSelect }: {
  r: TicketRegistrationForDay;
  vencida: boolean;
  ahora: number;
  resaltar?: string;
  onSelect: (id: string) => void;
}) {
  const vence = vencimientoEstadiaLarga(r);
  const fecha = vence ? venceCorto(vence, ahora) : null;
  const detalle = [UNIDAD_ESTADIA_LARGA[r.ticketTimeType] ?? r.ticketTimeType, r.lastNameCustomer || null].filter(Boolean).join(" · ");
  return (
    <button
      type="button"
      onClick={() => onSelect(r.id)}
      className="relative flex min-h-[68px] w-full items-center gap-3.5 overflow-hidden rounded-[20px] border border-gm-line bg-card py-2.5 pl-3 pr-3.5 text-left transition-colors hover:border-gm-yellow/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gm-yellow active:scale-[0.99]"
    >
      <span className="flex max-w-[120px] shrink-0 flex-col items-start gap-1.5">
        {r.vehiclePlateCustomer ? (
          <PlateChip plate={r.vehiclePlateCustomer} size="sm" highlight={resaltar} />
        ) : (
          <span className="inline-flex h-[33px] min-w-[96px] shrink-0 items-center justify-center rounded-[7px] border-[1.5px] border-dashed border-muted-foreground/60 px-2 text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground">Sin patente</span>
        )}
        <VehicleTypeBadge code={r.vehicleType} />
      </span>
      <span className="min-w-0 flex-1">
        {/* Sin cortar: «Hasta mañana 08:47» es lo que importa de la fila; en una pantalla angosta pasa a
            dos renglones antes que perder la hora. */}
        <span className={cn("gm-tnum flex items-start gap-1.5 text-[15px] font-bold leading-snug", vencida ? "text-gm-aviso" : "text-gm-yellow")}>
          {vencida && <span aria-hidden className="mt-[7px] size-[7px] shrink-0 rounded-full bg-gm-aviso" />}
          <span className="min-w-0">{!fecha ? "Sin vencimiento" : vencida ? `Venció ${fecha}` : `Hasta ${fecha}`}</span>
        </span>
        <span className="block text-[13px] leading-snug text-muted-foreground">
          {detalle}{detalle ? " · " : ""}
          {r.paid ? <span className="font-semibold text-gm-ok">Pagado</span> : <span className="font-semibold text-gm-aviso">Debe {formatImporte(r.price)}</span>}
        </span>
      </span>
      <ChevronRight className="size-[18px] shrink-0 text-gm-texto-tenue" aria-hidden />
      <span aria-hidden className={cn("absolute inset-x-0 bottom-0 h-[3px]", vencida ? "bg-gm-aviso/70" : "bg-gm-yellow/60")} />
    </button>
  );
}

export function DayRegistrationsPanel({
  active,
  overdue,
  isOverdue,
  onSelect,
  ahora = Date.now(),
}: {
  active: TicketRegistrationForDay[];
  overdue: TicketRegistrationForDay[];
  isOverdue: (r: TicketRegistrationForDay) => boolean;
  onSelect: (id: string) => void;
  ahora?: number;
}) {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const buscado = normalizar(busqueda.trim());
  const coincide = (r: TicketRegistrationForDay) => !buscado || [r.vehiclePlateCustomer, r.lastNameCustomer].some((v) => !!v && normalizar(v).includes(buscado));
  const filas = active.filter(coincide);
  // Las vencidas primero; dentro de cada grupo, la que vence antes arriba.
  const orden = (a: TicketRegistrationForDay, b: TicketRegistrationForDay) => (vencimientoEstadiaLarga(a)?.getTime() ?? Infinity) - (vencimientoEstadiaLarga(b)?.getTime() ?? Infinity);
  const grupos = [
    { id: "vencidos", titulo: "Vencidos", alerta: true, filas: filas.filter(isOverdue).sort(orden) },
    { id: "vigentes", titulo: "Vigentes", alerta: false, filas: filas.filter((r) => !isOverdue(r)).sort(orden) },
  ].filter((g) => g.filas.length);

  if (active.length === 0)
    return <p className="py-8 text-center text-sm text-muted-foreground">No hay abonos por día/semana/mes activos.</p>;

  const eliminarVencidos = overdue.length > 0 && (
    <ConfirmActionDialog
      trigger={
        <button type="button" className="ml-auto inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 text-[12px] font-semibold text-gm-peligro transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gm-yellow">
          <Trash2 className="size-3.5" aria-hidden />Eliminar vencidos
        </button>
      }
      title="¿Eliminar los abonos vencidos?"
      description={`Se van a sacar ${overdue.length} abono${overdue.length === 1 ? "" : "s"} vencido${overdue.length === 1 ? "" : "s"} de esta lista.`}
      tone="danger"
      actionLabel="Eliminar vencidos"
      onConfirm={async () => {
        const result = await retireOverdueRegistrationsAction(overdue.map((r) => r.id));
        if ("error" in result && result.error) {
          toast.error(result.error);
        } else {
          toast.success("Abonos vencidos eliminados de la lista");
          router.refresh();
        }
      }}
    >
      No se borra el registro ni afecta lo cobrado — solo deja de aparecer acá, como si
      se hubiera registrado la salida.
    </ConfirmActionDialog>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden />
        <label htmlFor="buscar-estadia-larga" className="sr-only">Buscar abono por patente o apellido</label>
        <input
          id="buscar-estadia-larga"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar patente o apellido"
          autoComplete="off"
          spellCheck={false}
          className="h-12 w-full rounded-full border-[1.5px] border-border bg-card pl-11 pr-4 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-gm-yellow"
        />
      </div>

      {grupos.length ? grupos.map((g) => (
        <section key={g.id} aria-label={g.titulo} className="flex flex-col gap-2">
          <div className="flex min-h-9 items-center gap-2 px-1">
            <p className={cn("flex items-center gap-2 text-[13px] font-bold", g.alerta ? "text-gm-aviso" : "text-gm-texto-2")}>
              <span aria-hidden className={cn("size-2 rounded-full", g.alerta ? "bg-gm-aviso" : "bg-gm-yellow")} />
              {g.titulo}<span className="gm-mono font-semibold text-muted-foreground">{g.filas.length}</span>
            </p>
            {g.alerta && eliminarVencidos}
          </div>
          <AnimatedScrollList label={`${g.titulo}: desplazá para ver más`}>
            {g.filas.map((r) => <FilaEstadiaLarga key={r.id} r={r} vencida={g.alerta} ahora={ahora} resaltar={busqueda} onSelect={onSelect} />)}
          </AnimatedScrollList>
        </section>
      )) : (
        <p className="py-8 text-center text-sm text-muted-foreground">No hay abonos que coincidan con la búsqueda.</p>
      )}
    </div>
  );
}
