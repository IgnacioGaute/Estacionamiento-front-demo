'use client';

// Piezas del inicio de «Entradas y salidas»: la tarjeta amarilla con lo que hay adentro, la fila
// de cada vehículo, la lista completa agrupada por hace cuánto están y la barra de abajo del
// celular (Entrada · Escanear · Salida). Las decisiones de qué abrir las toma ticket.card.tsx.

import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, BadgePercent, CarFront, ChevronDown, ChevronLeft, ChevronRight, Search, Banknote, Wallet } from 'lucide-react';
import { formatImporte } from '@/components/pricing-breakdown';
import { AnimatedScrollList } from '@/components/animated-scroll-list';
import { PlateChip } from '@/components/plate-chip';
import { VehicleTypeBadge } from '@/components/vehicle-type-badge';
import { cn, tinte } from '@/lib/utils';
import { Segmento } from '@/components/ui/segmento';
import { useTenant } from '@/components/tenant-provider';
import { TicketRegistration } from '@/types/ticket-registration.type';
import { Ticket } from '@/types/ticket.type';
import { TicketRegistrationForDay } from '@/types/ticket-registration-for-day.type';
import { anticipoDe, isBarcodeOrigin, isOverdue, isTicketActive, latestRegistrationForTicket, minutesSinceEntry } from '@/utils/ticket-registration.utils';
import { cuandoEntro, formatEstadia, progresoEnTramo, tramoDe, tramoInfo, TRAMOS, type Tramo } from '@/utils/estadia';
import { DayRegistrationsPanel } from './day-registrations-panel';
import { estaAdentro, estadiasDeDosHoras, estadiasLargas, HORAS_ESTADIA_LARGA, useConfirmadas } from './estadias-largas';

export { estaAdentro, estadiasLargas, HORAS_ESTADIA_LARGA };

// Sin tildes antes de quitar lo que no es letra o número: «Gómez» se encuentra escribiendo «gomez».
export const normalizar = (valor: string) => valor.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export const NARANJA_AVISO = 'hsl(var(--gm-aviso))';

// La línea fina al pie de cada vehículo: el color de su tramo, llena según cuánto le falta para
// pasar al siguiente. Si se pasó del tiempo avisado, naranja.
export function LineaTramo({ minutos, pasado }: { minutos: number; pasado: boolean }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-white/[0.05]">
      <span
        className="block h-full rounded-r-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
        style={{ width: `${Math.max(4, Math.round(progresoEnTramo(minutos) * 100))}%`, background: pasado ? NARANJA_AVISO : tramoInfo(minutos).color }}
      />
    </span>
  );
}

// ── Tarjeta principal ─────────────────────────────────────────────────────────

export function InicioHero({
  total,
  porHora,
  ahora,
  excedidos,
  vencidas,
  turno,
  onExcedidos,
  onVencidas,
  onZona,
}: {
  total: number;
  porHora: TicketRegistration[];
  ahora: number;
  excedidos: number;
  vencidas: number;
  turno: React.ReactNode;
  onExcedidos: () => void;
  onVencidas: () => void;
  // Con tramo, la lista baja hasta ese grupo; sin tramo («Ver todos»), arranca arriba.
  onZona: (tramo?: Tramo) => void;
}) {
  return (
    <section aria-label="La playa ahora" className="relative overflow-hidden rounded-[26px] bg-gm-yellow text-gm-ink shadow-[0_18px_40px_-16px_rgba(0,0,0,0.7)]">
      <div aria-hidden className="h-2.5" style={{ backgroundImage: 'repeating-linear-gradient(135deg, hsl(var(--gm-ink)) 0 9px, hsl(var(--gm-yellow)) 9px 18px)' }} />
      {/* La «E» del cartel de estacionamiento, apenas marcada. */}
      <span aria-hidden className="pointer-events-none absolute -right-4 top-8 grid size-[140px] place-items-center rounded-[30px] border-[10px] border-gm-ink/[0.08] font-display text-[104px] font-bold leading-none text-gm-ink/[0.08]">E</span>
      <div className="relative flex flex-col gap-1 px-[18px] pb-4 pt-3.5">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-gm-ink/70">Adentro ahora</p>
        <p className="flex items-baseline gap-2.5">
          <span className="font-display text-[84px] font-bold leading-[0.92] tracking-[-0.01em] tabular-nums">{total}</span>
          <span className="text-base font-bold">{total === 1 ? 'vehículo' : 'vehículos'}</span>
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {turno}
          {excedidos > 0 && (
            <button type="button" onClick={onExcedidos} className="inline-flex h-[34px] items-center gap-1 rounded-full bg-gm-ink pl-3 pr-2 text-[13px] font-bold text-gm-aviso transition-transform active:scale-95">
              {excedidos === 1 ? '1 superó el tiempo avisado' : `${excedidos} superaron el tiempo avisado`}
              <ChevronRight className="size-4" aria-hidden />
            </button>
          )}
          {vencidas > 0 && (
            <button type="button" onClick={onVencidas} className="inline-flex h-[34px] items-center gap-1 rounded-full bg-gm-ink pl-3 pr-2 text-[13px] font-bold text-gm-aviso transition-transform active:scale-95">
              {vencidas === 1 ? '1 estadía larga vencida' : `${vencidas} estadías largas vencidas`}
              <ChevronRight className="size-4" aria-hidden />
            </button>
          )}
        </div>
      </div>
      <TiempoAdentro porHora={porHora} ahora={ahora} onZona={onZona} />
    </section>
  );
}

// ── Hace cuánto están: una línea de tiempo con un punto por vehículo ───────────

// Los mismos tres tramos que las columnas de la computadora, en chico: cada uno con su color, cuántos
// hay y una fila de cocheras (una por vehículo, en naranja los que se pasaron del tiempo avisado).
// Un tramo vacío muestra cocheras libres en vez de un hueco.
const COCHERAS_A_LA_VISTA = 5;

function TiempoAdentro({ porHora, ahora, onZona }: { porHora: TicketRegistration[]; ahora: number; onZona: (tramo?: Tramo) => void }) {
  // «Por hora» separa de Día/Sem/Mes; en la playa gratuita no hay otra clase de estadía.
  const { cobroHabilitado } = useTenant();
  // Las cocheras se ocupan una tras otra al abrir el inicio.
  const [listo, setListo] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setListo(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const zonas = TRAMOS.map((zona) => {
    const autos = porHora
      .map((r) => ({ r, minutos: minutesSinceEntry(r, ahora) ?? 0, pasado: isOverdue(r, ahora) }))
      .filter(({ minutos }) => tramoDe(minutos) === zona.id)
      .sort((a, b) => Number(b.pasado) - Number(a.pasado) || b.minutos - a.minutos);
    const pasados = autos.filter((a) => a.pasado).length;
    // Si no entran todas, se deja lugar para el «+N».
    const visibles = autos.length > COCHERAS_A_LA_VISTA + 1 ? autos.slice(0, COCHERAS_A_LA_VISTA) : autos;
    return { ...zona, cantidad: autos.length, pasados, visibles, resto: autos.length - visibles.length };
  });

  return (
    <div className="relative bg-card px-[18px] pb-4 pt-3.5 text-foreground">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          Hace cuánto están{cobroHabilitado && <span className="font-medium normal-case tracking-normal"> · por hora</span>}
        </p>
        {porHora.length > 0 && (
          <button type="button" onClick={() => onZona()} className="-my-2 inline-flex min-h-9 items-center gap-0.5 rounded-full pl-2 text-xs font-semibold text-gm-yellow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gm-yellow">
            Ver todos<ChevronRight className="size-3.5" aria-hidden />
          </button>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {zonas.map((zona, z) => (
          <button
            key={zona.id}
            type="button"
            onClick={() => onZona(zona.id)}
            aria-label={`${zona.cantidad} ${zona.label.toLowerCase()}${zona.pasados ? `, ${zona.pasados} superaron el tiempo avisado` : ''}. Ver la lista`}
            className="flex min-h-[104px] min-w-0 flex-col rounded-[16px] border bg-gm-surface-2 p-2.5 text-left transition-[background-color,transform] hover:bg-gm-surface-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gm-yellow active:scale-[0.97]"
            style={{ borderColor: zona.cantidad ? tinte(zona.color, 35) : 'hsl(var(--gm-line))' }}
          >
            <span className="flex w-full items-start justify-between gap-1">
              {/* El 0 sigue apagado, pero legible: #5C554B daba 2,2:1 y este 3,9:1. */}
              <span className="font-display text-[34px] font-bold leading-none tabular-nums" style={{ color: zona.cantidad ? 'hsl(var(--foreground))' : 'hsl(var(--gm-texto-tenue))' }}>
                {zona.cantidad}
              </span>
              <span aria-hidden className="mt-1 size-2.5 shrink-0 rounded-full" style={{ background: zona.color }} />
            </span>
            <span className="mt-1 text-[12px] font-semibold leading-tight text-gm-texto-2">{zona.label}</span>
            <span aria-hidden className="mt-auto flex flex-wrap items-center gap-[3px] pt-2">
              {zona.cantidad === 0
                ? Array.from({ length: 3 }, (_, i) => <span key={i} className="h-[13px] w-[9px] rounded-[3px] border border-dashed border-gm-line-strong" />)
                : zona.visibles.map((a, i) => (
                  <span
                    key={a.r.id}
                    className="h-[13px] w-[9px] rounded-[3px] transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none"
                    style={{
                      background: a.pasado ? NARANJA_AVISO : zona.color,
                      transform: listo ? 'scale(1)' : 'scale(0.2)',
                      opacity: listo ? 1 : 0,
                      transitionDelay: `${Math.min(z * 90 + i * 45, 600)}ms`,
                    }}
                  />
                ))}
              {zona.resto > 0 && <span className="gm-mono ml-0.5 text-[11px] font-bold text-muted-foreground">+{zona.resto}</span>}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Un vehículo ───────────────────────────────────────────────────────────────

// ── Aviso de estadías largas ──────────────────────────────────────────────────

// El lugar fijo de los autos de más de 4 h que nadie confirmó. El aviso que salta al cruzar las 4 h
// es uno solo (o uno agrupado) y, si nadie lo contesta, el auto queda acá «sin confirmar». Violeta
// como «Más de 4 h» del tablero: no es un tiempo vencido (eso es naranja) sino un «fijate si sigue».
// Discreta mientras es reciente; pasada una hora sin respuesta sube de tono, sin más avisos encima.
// Al cerrar el turno el repaso los pide igual. Los de 2 a 4 h se informan aparte, sin pedir nada.
const MINUTOS_SIN_RESPUESTA = (HORAS_ESTADIA_LARGA + 1) * 60;
const patenteDe = (r: TicketRegistration) => r.licensePlateOriginal || r.lastNameCustomer || 'Sin patente';

const BOTON_FILA = 'min-h-11 shrink-0 rounded-xl px-2 text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2';

// Un auto de la franja, en una línea: patente y tiempo apilados a la izquierda y, al lado, lo que se
// puede hacer con él. «Se fue antes» registra la salida con la tarifa que le correspondía (ver
// se-fue-antes).
function FilaEstadia({ r, minutos, tono, onSigue, onSeFueAntes, onCobrar }: {
  r: TicketRegistration;
  minutos: number;
  tono: 'violeta' | 'azul';
  onSigue?: () => void;
  onSeFueAntes?: () => void;
  onCobrar: () => void;
}) {
  const { cobroHabilitado } = useTenant();
  const patente = patenteDe(r);
  return (
    <li className="flex min-h-[56px] items-center gap-1.5 px-1.5 py-1.5">
      <span className="min-w-0 flex-1">
        <span className="gm-mono block truncate text-[13px] font-bold">{patente}</span>
        <span className={cn('gm-mono block truncate text-[12px]', tono === 'violeta' ? 'text-violet-200' : 'text-blue-300')}>{formatEstadia(minutos)}</span>
      </span>
      {/* 8 px entre botones: «Sigue» y «Se fue antes» son decisiones opuestas y con 4 px el pulgar
          se equivocaba de una a otra. */}
      <span className="flex shrink-0 items-center gap-2">
        {onSigue && (
          <button type="button" onClick={onSigue} aria-label={`${patente} sigue en la playa`}
            className={cn(BOTON_FILA, 'border border-gm-line-strong text-gm-texto-2 hover:border-violet-300/60 focus-visible:ring-violet-300')}>
            Sigue
          </button>
        )}
        {onSeFueAntes && (
          <button type="button" onClick={onSeFueAntes} aria-label={`${patente} se fue antes`}
            className={cn(BOTON_FILA, 'border border-gm-line-strong text-gm-texto-2 hover:border-gm-yellow/40 focus-visible:ring-gm-yellow')}>
            Se fue antes
          </button>
        )}
        <button type="button" onClick={onCobrar} aria-label={`${cobroHabilitado ? 'Cobrar' : 'Registrar la salida de'} ${patente}`}
          className={cn(BOTON_FILA, 'bg-gm-yellow/[0.12] font-bold text-gm-yellow hover:bg-gm-yellow/20 focus-visible:ring-gm-yellow')}>
          {cobroHabilitado ? 'Cobrar' : 'Salida'}
        </button>
      </span>
    </li>
  );
}

function DeDosHoras({ estadias, onCobrar, onSeFueAntes }: {
  estadias: { r: TicketRegistration; minutos: number }[];
  onCobrar: (id: string) => void;
  onSeFueAntes?: (r: TicketRegistration) => void;
}) {
  return (
    <ul className="divide-y divide-blue-400/10">
      {estadias.map(({ r, minutos }) => (
        <FilaEstadia key={r.id} r={r} minutos={minutos} tono="azul" onCobrar={() => onCobrar(r.id)} onSeFueAntes={onSeFueAntes && (() => onSeFueAntes(r))} />
      ))}
    </ul>
  );
}

// `onSeFueAntes`: abre «Se fue antes» para ese auto (el inicio guarda el diálogo).
export function AvisoEstadiasLargas({ registros, ahora, onCobrar, onSeFueAntes }: {
  registros: TicketRegistration[];
  ahora: number;
  onCobrar: (id: string) => void;
  onSeFueAntes?: (r: TicketRegistration) => void;
}) {
  const { cobroHabilitado } = useTenant();
  const { confirmada, confirmar } = useConfirmadas();
  const [abierto, setAbierto] = useState(false);
  // Al desplegar, la pantalla baja hasta mostrar la lista (en el celular quedaba abajo, tapada).
  const franjaRef = useRef<HTMLElement>(null);
  const alternar = () => {
    const abrir = !abierto;
    setAbierto(abrir);
    if (abrir) requestAnimationFrame(() => franjaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const pendientes = estadiasLargas(registros, ahora).filter(({ r }) => !confirmada(r.id, ahora));
  const deDosHoras = estadiasDeDosHoras(registros, ahora);
  if (!pendientes.length && !deDosHoras.length) return null;

  // Solo autos de 2 a 4 h: una línea azul, para tener en cuenta.
  if (!pendientes.length)
    return (
      <section ref={franjaRef} aria-label="Autos con más de 2 horas" className="scroll-mt-24 overflow-hidden rounded-2xl border border-blue-400/20 bg-blue-400/[0.05]">
        <button type="button" aria-expanded={abierto} onClick={alternar}
          className="flex min-h-11 w-full items-center gap-2.5 px-3.5 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-300">
          <span aria-hidden className="size-2 shrink-0 rounded-full bg-blue-400" />
          <span className="min-w-0 flex-1 truncate text-[13px] text-gm-texto-2">
            {deDosHoras.length === 1
              ? <><strong className="gm-mono font-semibold text-blue-100">{patenteDe(deDosHoras[0].r)}</strong> pasó las 2 h</>
              : <><strong className="font-semibold text-blue-100">{deDosHoras.length} autos</strong> pasaron las 2 h</>}
          </span>
          <ChevronDown aria-hidden className={cn('size-4 shrink-0 text-blue-300 transition-transform', abierto && 'rotate-180')} />
        </button>
        {abierto && <div className="border-t border-blue-400/15 px-2 pb-1"><DeDosHoras estadias={deDosHoras} onCobrar={onCobrar} onSeFueAntes={onSeFueAntes} /></div>}
      </section>
    );

  const [primera] = pendientes;
  const varias = pendientes.length > 1;
  const sinRespuesta = pendientes.some((e) => e.minutos >= MINUTOS_SIN_RESPUESTA);
  return (
    <section ref={franjaRef} aria-label="Autos sin confirmar" className={cn('scroll-mt-24 overflow-hidden rounded-2xl border', sinRespuesta ? 'border-[1.5px] border-violet-400 bg-[#2A2240]' : 'border-violet-400/30 bg-violet-400/[0.06]')}>
      <button type="button" aria-expanded={abierto} onClick={alternar}
        className="flex min-h-[52px] w-full items-center gap-2.5 px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-300">
        <span aria-hidden className="gm-mono grid h-6 min-w-6 shrink-0 place-items-center rounded-full bg-violet-400 px-1.5 text-xs font-bold text-[#1B1230]">{pendientes.length}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-foreground">
            {varias ? `${pendientes.length} autos sin confirmar` : <><span className="gm-mono">{patenteDe(primera.r)}</span> sin confirmar</>}
          </span>
          {/* La pregunta pasa a una segunda línea antes que cortarse en la columna angosta. */}
          <span className={cn('block text-[12px] leading-snug', sinRespuesta ? 'text-violet-100' : 'text-muted-foreground')}>
            {sinRespuesta
              ? (cobroHabilitado
                ? (varias ? '¿Siguen en la playa? Si se fueron, cobralos.' : '¿Sigue en la playa? Si se fue, cobralo.')
                : (varias ? '¿Siguen en la playa? Si se fueron, registrá las salidas.' : '¿Sigue en la playa? Si se fue, registrá la salida.'))
              : `${varias ? 'El más largo lleva' : 'Lleva'} ${formatEstadia(primera.minutos)}`}
          </span>
        </span>
        <span className="shrink-0 text-[13px] font-semibold text-violet-200">Revisar</span>
        <ChevronDown aria-hidden className={cn('size-4 shrink-0 text-violet-200 transition-transform', abierto && 'rotate-180')} />
      </button>
      {abierto && (
        <div className="border-t border-violet-400/15 px-2 pb-2 pt-1">
          <ul className="divide-y divide-violet-400/10">
            {pendientes.map(({ r, minutos }) => (
              <FilaEstadia key={r.id} r={r} minutos={minutos} tono="violeta" onSigue={() => confirmar([r.id])}
                onSeFueAntes={onSeFueAntes && (() => onSeFueAntes(r))} onCobrar={() => onCobrar(r.id)} />
            ))}
          </ul>
          {varias && (
            <button type="button" onClick={() => confirmar(pendientes.map(({ r }) => r.id))}
              className="mt-1 min-h-11 w-full rounded-xl border border-dashed border-gm-line-strong text-[13px] font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
              Siguen todos
            </button>
          )}
          {deDosHoras.length > 0 && (
            <div className="mt-2 border-t border-violet-400/15 pt-1">
              <p className="px-1.5 pb-0.5 pt-1.5 text-xs font-semibold text-blue-300">{deDosHoras.length === 1 ? 'Pasó las 2 h' : `Pasaron las 2 h · ${deDosHoras.length}`}</p>
              <DeDosHoras estadias={deDosHoras} onCobrar={onCobrar} onSeFueAntes={onSeFueAntes} />
            </div>
          )}
        </div>
      )}
    </section>
  );
}

// La franja de una estadía con anticipo: verde mientras lo pagado alcanza, naranja cuando se pasó.
// Siempre recuerda que la salida hay que registrarla igual.
export function AvisoAnticipo({ r, ahora }: { r: TicketRegistration; ahora: number }) {
  const anticipo = anticipoDe(r, ahora);
  if (!anticipo) return null;
  return (
    <span className={cn(
      'flex w-full min-w-0 items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-semibold',
      anticipo.vencido ? 'bg-gm-aviso/15 text-gm-aviso' : 'bg-gm-ok/12 text-gm-ok',
    )}>
      <Wallet className="size-3.5 shrink-0" aria-hidden />
      <span className="min-w-0 truncate">
        <strong className="font-bold">Anticipo {formatImporte(anticipo.monto)}</strong>
        {anticipo.vencido
          ? ` · se pasó${anticipo.hasta ? ` de las ${anticipo.hasta}` : ''}: cobrá la diferencia`
          : `${anticipo.hasta ? ` · hasta ${anticipo.hasta}` : ''} · registrá la salida al irse`}
      </span>
    </span>
  );
}

// La estadía ya tiene un descuento: se ve antes de abrirla, y al cobrarla se corrige ese mismo.
export function AvisoDescuento({ r }: { r: TicketRegistration }) {
  if (!r.descuento || r.departureTime) return null;
  return (
    <span className="flex w-full min-w-0 items-center gap-1.5 rounded-lg bg-gm-yellow/12 px-2 py-1 text-[12px] font-semibold text-gm-yellow">
      <BadgePercent className="size-3.5 shrink-0" aria-hidden />
      <span className="min-w-0 truncate"><strong className="font-bold">Descuento {formatImporte(r.descuento)}</strong></span>
    </span>
  );
}

export function VehiculoFila({ r, ahora, onSelect, resaltar }: {
  r: TicketRegistration;
  ahora: number;
  onSelect: (r: TicketRegistration) => void;
  resaltar?: string;
}) {
  const minutos = minutesSinceEntry(r, ahora) ?? 0;
  const pasado = isOverdue(r, ahora);
  const ficha = isBarcodeOrigin(r) ? (r.ticket?.codeBar ?? r.codeBarTicket ?? '—') : null;
  const detalle = [
    r.lastNameCustomer || null,
    `Entró ${cuandoEntro(r)}`,
    r.casilleroNumber ? `Casillero ${r.casilleroNumber}` : null,
    pasado && r.expectedBracketLabel ? `avisó ${r.expectedBracketLabel}` : null,
  ].filter(Boolean).join(' · ');
  return (
    <button
      type="button"
      onClick={() => onSelect(r)}
      className="relative flex min-h-[68px] w-full items-center gap-3.5 overflow-hidden rounded-[20px] border border-gm-line bg-card py-2.5 pl-3 pr-3.5 text-left transition-colors hover:border-gm-yellow/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gm-yellow active:scale-[0.99]"
    >
      <span className="flex max-w-[120px] shrink-0 flex-col items-start gap-1.5">
        {ficha ? (
          <span className="gm-mono inline-flex h-[33px] min-w-[96px] shrink-0 items-center justify-center rounded-[7px] border-[1.5px] border-gm-line-strong bg-gm-surface-3 px-2 text-[14px] font-bold">Ficha {ficha}</span>
        ) : r.noPlate ? (
          <span className="inline-flex h-[33px] min-w-[96px] shrink-0 items-center justify-center rounded-[7px] border-[1.5px] border-dashed border-muted-foreground/60 px-2 text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground">Sin patente</span>
        ) : (
          <PlateChip plate={r.licensePlateOriginal || '—'} size="sm" highlight={resaltar} />
        )}
        <VehicleTypeBadge code={r.vehicleType ?? r.ticket?.vehicleType} modelo={r.modeloVehiculo} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="gm-mono flex items-center gap-1.5 text-base font-bold" style={{ color: pasado ? NARANJA_AVISO : tramoInfo(minutos).color }}>
          {pasado && <span aria-hidden className="size-[7px] rounded-full bg-gm-aviso" />}
          {formatEstadia(minutos)}
          {pasado && <span className="sr-only">, superó el tiempo avisado</span>}
        </span>
        <span className="block truncate text-[13px] text-muted-foreground">{detalle}</span>
        <span className="mt-1 flex flex-col gap-1 empty:hidden"><AvisoAnticipo r={r} ahora={ahora} /><AvisoDescuento r={r} /></span>
      </span>
      <ChevronRight className="size-[18px] shrink-0 text-gm-texto-tenue" aria-hidden />
      <LineaTramo minutos={minutos} pasado={pasado} />
    </button>
  );
}

// ── Encabezado de las vistas internas (lista completa, comprobantes) ──────────

// Reemplaza al del inicio: volver, de dónde se viene y el título, sin repetir «Entradas y salidas»
// en grande arriba de otro título.
export function EncabezadoVista({ titulo, cantidad, onVolver, acciones }: {
  titulo: string;
  cantidad?: number;
  onVolver: () => void;
  acciones?: React.ReactNode;
}) {
  return (
    <header className="flex items-center gap-3">
      <button type="button" onClick={onVolver} aria-label="Volver al inicio" className="grid size-11 shrink-0 place-items-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-gm-yellow/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gm-yellow">
        <ChevronLeft className="size-[22px]" aria-hidden />
      </button>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-muted-foreground">Entradas y salidas</p>
        <h1 className="truncate text-[26px] font-bold leading-tight tracking-tight">
          {titulo}
          {cantidad !== undefined && <span className="gm-mono ml-2 text-lg font-semibold text-muted-foreground">{cantidad}</span>}
        </h1>
      </div>
      {acciones && <div className="shrink-0">{acciones}</div>}
    </header>
  );
}

// ── Lista completa ────────────────────────────────────────────────────────────

export type FiltroVehiculos = 'hora' | 'excedidos' | 'dia';

export function TodosLosVehiculos({
  activos,
  ahora,
  filtro,
  onFiltro,
  onSelect,
  onVolver,
  diaActivos,
  diaVencidos,
  esDiaVencido,
  onSelectDia,
  fichas,
  listaRef,
  diaRef,
  acciones,
}: {
  // A la derecha del título (el botón de Ayuda): esta vista reemplaza el encabezado del inicio.
  acciones?: React.ReactNode;
  activos: TicketRegistration[];
  ahora: number;
  filtro: FiltroVehiculos;
  onFiltro: (filtro: FiltroVehiculos) => void;
  onSelect: (r: TicketRegistration) => void;
  onVolver: () => void;
  diaActivos: TicketRegistrationForDay[];
  diaVencidos: TicketRegistrationForDay[];
  esDiaVencido: (r: TicketRegistrationForDay) => boolean;
  onSelectDia: (id: string) => void;
  fichas?: React.ReactNode;
  listaRef?: (el: HTMLElement | null) => void;
  diaRef?: (el: HTMLElement | null) => void;
}) {
  const [busqueda, setBusqueda] = useState('');
  // Día/Sem/Mes son abonos pagos: en una playa gratuita no existen.
  const { cobroHabilitado } = useTenant();
  const total = activos.length + diaActivos.length;
  const pasados = activos.filter((r) => isOverdue(r, ahora));
  const conMinutos = activos
    .map((r) => ({ r, minutos: minutesSinceEntry(r, ahora) ?? 0 }))
    .sort((a, b) => a.minutos - b.minutos);
  const buscado = normalizar(busqueda);
  const coincide = (r: TicketRegistration) => !buscado || [
    r.licensePlateOriginal ?? '', r.ticket?.codeBar ?? '', r.codeBarTicket ?? '', r.lastNameCustomer ?? '', r.casilleroNumber ?? '',
  ].some((valor) => normalizar(valor).includes(buscado));

  // El filtro de los que superaron su tiempo solo existe si hay alguno: si el último sale, se
  // vuelve a la lista por hora en vez de quedar en un filtro vacío.
  useEffect(() => {
    if (filtro === 'excedidos' && pasados.length === 0) onFiltro('hora');
  }, [filtro, pasados.length, onFiltro]);

  // Con muchos vehículos, agrupados por hace cuánto están y cada grupo con su propio desplazamiento
  // (el mismo de los comprobantes): nunca una lista interminable. Los que superaron el tiempo
  // avisado van primero y solo ahí.
  const grupos = [
    { id: 'pasados', titulo: 'Superaron el tiempo avisado', alerta: true, color: NARANJA_AVISO, filas: conMinutos.filter(({ r }) => isOverdue(r, ahora)) },
    ...TRAMOS.map((t) => ({
      id: t.id,
      titulo: t.id === 'menos1' ? 'Hace menos de 1 h' : t.id === 'de1a4' ? 'De 1 a 4 h' : 'Hace más de 4 h',
      alerta: false,
      color: t.color,
      filas: conMinutos.filter(({ r, minutos }) => !isOverdue(r, ahora) && tramoDe(minutos) === t.id),
    })),
  ].filter((g) => g.filas.length);

  const filtros = [
    { value: 'hora', label: cobroHabilitado ? `Por hora · ${activos.length}` : `Todos · ${activos.length}` },
    ...(pasados.length > 0 ? [{ value: 'excedidos', label: `Tiempo superado · ${pasados.length}`, icon: <span aria-hidden className="size-[7px] rounded-full bg-gm-aviso" /> }] : []),
    ...(cobroHabilitado ? [{ value: 'dia', label: `Día/Sem/Mes · ${diaActivos.length}` }] : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      <EncabezadoVista titulo="En la playa" cantidad={total} onVolver={onVolver} acciones={acciones} />

      {/* Rubber Segment (ui/segmento); el punto naranja marca el filtro de alerta. Con una sola opción
          (playa gratuita sin nadie pasado de tiempo) no hay nada que elegir y no se muestra. */}
      {filtros.length > 1 && (
        <Segmento aria-label="Filtrar" size="lg" value={filtro} onChange={(id) => onFiltro(id as FiltroVehiculos)} items={filtros} />
      )}

      {filtro === 'dia' ? (
        // Sin tarjeta alrededor: la misma lista que «Por hora».
        <div ref={diaRef}>
          <DayRegistrationsPanel active={diaActivos} overdue={diaVencidos} isOverdue={esDiaVencido} onSelect={onSelectDia} ahora={ahora} />
        </div>
      ) : (
        <div ref={listaRef} className="flex flex-col gap-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden />
            <label htmlFor="buscar-en-la-playa" className="sr-only">Buscar vehículo adentro</label>
            <input
              id="buscar-en-la-playa"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar patente, ficha o apellido"
              autoComplete="off"
              spellCheck={false}
              className="h-12 w-full rounded-full border-[1.5px] border-border bg-card pl-11 pr-4 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-gm-yellow"
            />
          </div>

          {buscado || filtro === 'excedidos' ? (
            (() => {
              const filas = (filtro === 'excedidos' ? pasados : activos).filter(coincide);
              return filas.length ? (
                <AnimatedScrollList key={`${filtro}-${buscado}`} label="Vehículos encontrados: desplazá para ver más">
                  {filas.map((r) => <VehiculoFila key={r.id} r={r} ahora={ahora} onSelect={onSelect} resaltar={busqueda} />)}
                </AnimatedScrollList>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  {filtro === 'excedidos' && !buscado ? 'Ningún vehículo superó el tiempo avisado.' : 'No encontramos ese vehículo. Probá escaneando la patente.'}
                </p>
              );
            })()
          ) : grupos.length ? (
            grupos.map((g) => (
              <section key={g.id} id={`grupo-${g.id}`} aria-label={g.titulo} className="flex scroll-mt-28 flex-col gap-2">
                <p className={cn('flex items-center gap-2 px-1 text-[13px] font-bold', g.alerta ? 'text-gm-aviso' : 'text-gm-texto-2')}>
                  <span aria-hidden className="size-2 rounded-full" style={{ background: g.color }} />
                  {g.titulo}<span className="gm-mono font-semibold text-muted-foreground">{g.filas.length}</span>
                </p>
                <AnimatedScrollList label={`${g.titulo}: desplazá para ver más`}>
                  {g.filas.map(({ r }) => <VehiculoFila key={r.id} r={r} ahora={ahora} onSelect={onSelect} />)}
                </AnimatedScrollList>
              </section>
            ))
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">{cobroHabilitado ? 'No hay vehículos por hora adentro.' : 'No hay vehículos adentro.'}</p>
          )}

          {filtro === 'hora' && !buscado && fichas}
        </div>
      )}
    </div>
  );
}

// ── Fichas físicas (código de barras) ─────────────────────────────────────────

export function FichasEnElPlayon({ catalogo, registros, ahora, recienEscaneada, onFicha }: {
  catalogo: Ticket[];
  registros: TicketRegistration[];
  ahora: number;
  recienEscaneada: string | null;
  onFicha: (ticket: Ticket, registro: TicketRegistration) => void;
}) {
  const activas = catalogo.filter((t) => isTicketActive(t, registros));
  const { cobroHabilitado } = useTenant();
  return (
    <section aria-label="Fichas en el playón" className="rounded-[20px] border border-border bg-card p-4">
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Fichas en el playón</h3>
        {/* Sin «+ Crear»: los tickets por código de barras están ocultos por ahora y ninguna pantalla
            crea tarjetas (llevaba a Configuración, que no las tiene). */}
        <span className="gm-mono text-[11px] text-muted-foreground">{activas.length}/{catalogo.length}</span>
      </div>
      <p className="mb-3 text-xs text-muted-foreground">{cobroHabilitado ? 'Tocá una ficha activa para avisar duración o cobrar por adelantado.' : 'Tocá una ficha activa para registrar su salida.'}</p>
      {catalogo.length > 0 ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(52px,1fr))] gap-[7px]">
          {catalogo.map((t) => {
            const registro = isTicketActive(t, registros) ? latestRegistrationForTicket(t, registros) : null;
            const pasada = registro ? isOverdue(registro, ahora) : false;
            return (
              <button
                key={t.id}
                type="button"
                disabled={!registro}
                onClick={() => registro && onFicha(t, registro)}
                title={pasada ? `Ticket ${t.codeBar} · se pasó de la duración avisada` : registro ? `Ticket ${t.codeBar} · activo` : `Ticket ${t.codeBar} · libre`}
                className={cn(
                  'gm-mono grid h-[30px] min-w-0 place-items-center rounded-[7px] border px-1 font-bold transition-shadow',
                  pasada ? 'gm-ficha-vencida' : t.id === recienEscaneada && 'gm-ficha-recien',
                  // 9 px como mínimo legible; un código más largo se corta y el título lo tiene entero.
                  t.codeBar.length <= 5 ? 'text-[11px]' : t.codeBar.length <= 8 ? 'text-[9.5px]' : 'text-[9px]',
                  pasada ? 'border-destructive/60 bg-destructive text-white' : registro ? 'border-gm-yellow/60 bg-gm-yellow text-gm-ink' : 'cursor-default border-border bg-gm-surface-2 text-muted-foreground',
                )}
              >
                <span className="w-full truncate text-center">{t.codeBar}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="rounded-md border border-dashed border-border p-4 text-center text-xs text-muted-foreground">No hay tickets registrados.</p>
      )}
    </section>
  );
}

// ── Barra de abajo del celular ────────────────────────────────────────────────

// La barra entra desde 320 px. «ENTRADA» con su ícono redondo pide unos 120 px de botón, y en un
// Android de 360 (o con la letra del sistema agrandada) el botón queda más angosto: ahí suelta el
// ícono y centra el texto en vez de cortarlo debajo del círculo de escanear. Se mide el botón y no
// la pantalla (container query), así también se adapta cuando no hay escanear en el medio.
// El `truncate` es la última red: con una letra enorme el texto termina en «…», nunca encimado.
const DOCK_LADO =
  'flex h-14 min-w-0 rounded-[20px] transition-transform [container-type:inline-size] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gm-yellow';
const DOCK_DENTRO =
  'flex h-full w-full min-w-0 items-center gap-2 [@container(width<120px)]:justify-center [@container(width<120px)]:px-2.5';
const DOCK_ICONO =
  'grid size-[34px] shrink-0 place-items-center rounded-full [@container(width<120px)]:hidden';
const DOCK_TEXTO =
  'flex min-w-0 flex-col leading-[1.05] [@container(width<120px)]:items-center [@container(width<120px)]:text-center';

// `sinConfirmar`: autos de más de 4 h que nadie confirmó; Cobrar salida los muestra primero.
export function MostradorDock({ onEntrada, onSalida, escanear, entradaRef, salidaRef, sinConfirmar = 0 }: {
  onEntrada: () => void;
  onSalida: () => void;
  escanear: React.ReactNode | null;
  entradaRef?: (el: HTMLElement | null) => void;
  salidaRef?: (el: HTMLElement | null) => void;
  sinConfirmar?: number;
}) {
  const { cobroHabilitado } = useTenant();
  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-36 bg-gradient-to-b from-transparent to-background lg:hidden" />
      <nav
        aria-label="Acciones del mostrador"
        className={cn(
          'fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),14px)] z-40 grid h-[76px] items-center gap-1.5 rounded-[28px] border border-white/[0.08] bg-muted/95 px-2 shadow-[0_18px_40px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.04)] backdrop-blur lg:hidden',
          escanear ? 'grid-cols-[minmax(0,1fr)_80px_minmax(0,1fr)]' : 'grid-cols-2',
        )}
      >
        <button ref={entradaRef} type="button" onClick={onEntrada} className={cn(DOCK_LADO, 'bg-gm-yellow text-left text-gm-ink focus-visible:ring-offset-2 focus-visible:ring-offset-background')}>
          <span className={cn(DOCK_DENTRO, 'pl-1.5 pr-2.5')}>
            <span className={cn(DOCK_ICONO, 'bg-gm-ink text-gm-yellow')}><CarFront className="size-[18px]" aria-hidden /></span>
            <span className={DOCK_TEXTO}><span className="gm-display max-w-full truncate text-base tracking-[0.03em]">Entrada</span><span className="max-w-full truncate text-[11px] font-semibold opacity-70">Registrar</span></span>
          </span>
        </button>
        {escanear}
        <button ref={salidaRef} type="button" onClick={onSalida} aria-label={sinConfirmar > 0 ? `Salida: ${cobroHabilitado ? 'cobrar' : 'registrar'}. ${sinConfirmar} sin confirmar` : undefined} className={cn(DOCK_LADO, 'relative bg-gm-line text-right text-foreground')}>
          <span className={cn(DOCK_DENTRO, 'justify-end pl-2.5 pr-1.5')}>
            <span className={cn(DOCK_TEXTO, 'items-end')}><span className="gm-display max-w-full truncate text-base tracking-[0.03em]">Salida</span><span className="max-w-full truncate text-[11px] font-semibold text-muted-foreground">{cobroHabilitado ? 'Cobrar' : 'Registrar'}</span></span>
            <span className={cn(DOCK_ICONO, 'bg-background text-gm-yellow')}>{cobroHabilitado ? <Banknote className="size-[18px]" aria-hidden /> : <ArrowUpRight className="size-[18px]" strokeWidth={2.4} aria-hidden />}</span>
          </span>
          {sinConfirmar > 0 && (
            <span aria-hidden className="gm-mono absolute -right-1 -top-2 grid h-[22px] min-w-[22px] place-items-center rounded-full border-2 border-gm-line bg-violet-400 px-1 text-[11px] font-bold text-[#1B1230]">{sinConfirmar}</span>
          )}
        </button>
      </nav>
    </>
  );
}
