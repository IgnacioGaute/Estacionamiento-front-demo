'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRightLeft, CheckCircle2, Clock, Copy } from 'lucide-react';
import { toast } from 'sonner';
import LatticeLoader from '@/components/ui/lattice-loader';
import {
  cancelarTransferenciaAction,
  pedirTransferenciaAction,
  verificarTransferenciaAction,
} from '@/actions/suscripciones/suscripciones.action';
import { pesos } from '@/components/plataforma/cuenta';
import type { TransferenciaDelPlan } from '@/types/suscripcion.type';
import { tinte } from '@/lib/utils';

const VERDE = 'hsl(var(--gm-ok))';
const AMARILLO = 'hsl(var(--gm-yellow))';

// Cada cuánto se pregunta si ya entró mientras la pantalla espera (el servidor comparte una sola
// consulta a MercadoPago entre todos). Con la pestaña oculta no se pregunta: la revisión periódica
// del servidor la asienta igual.
const REVISAR_MS = 5000;

const botonPrincipal =
  'inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-gm-yellow px-5 text-[16px] font-bold text-gm-ink transition-colors hover:bg-gm-yellow-deep disabled:cursor-wait disabled:opacity-70';
const enlaceDiscreto =
  'w-fit text-[14px] font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:cursor-wait';

// El importe como se escribe en la app del banco: con coma y los dos centavos, sin separador de miles.
const paraEscribir = (n: number) => n.toFixed(2).replace('.', ',');

async function copiar(texto: string, aviso: string) {
  try {
    await navigator.clipboard.writeText(texto);
    toast.success(aviso);
  } catch {
    // Sin portapapeles no pasa nada: el dato está a la vista.
  }
}

/**
 * Pagar el plan por transferencia al alias de la plataforma. El importe lleva centavos propios: es
 * lo que nos dice que la transferencia es de esta empresa (MercadoPago no informa quién transfirió).
 * Mientras se espera, se pregunta si ya entró; al entrar, el servidor la asienta y la pantalla se
 * actualiza. Si se cierra antes, la revisión cada 5 minutos la asienta igual.
 */
export function PagarPorTransferencia({ inicial, importe }: { inicial: TransferenciaDelPlan; importe: number }) {
  const router = useRouter();
  const [pedido, setPedido] = useState<TransferenciaDelPlan>(inicial);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const actualizar = (vista: TransferenciaDelPlan) => {
    setPedido(vista);
    if (vista.estado === 'PAGADA') {
      toast.success('¡Listo! Recibimos tu transferencia.');
      router.refresh();
    }
  };

  const preparar = async () => {
    setOcupado(true);
    setError(null);
    const { data, error } = await pedirTransferenciaAction();
    setOcupado(false);
    if (!data) {
      setError(error ?? 'No pudimos preparar la transferencia. Probá de nuevo en un momento.');
      return;
    }
    actualizar(data);
  };

  const cancelar = async () => {
    setOcupado(true);
    setError(null);
    const { data, error } = await cancelarTransferenciaAction();
    setOcupado(false);
    if (!data) {
      setError(error ?? 'No pudimos cancelar la transferencia.');
      return;
    }
    actualizar(data);
  };

  const esperando = pedido.estado === 'ESPERANDO';
  useEffect(() => {
    if (!esperando) return;
    let cancelado = false;
    const revisar = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      const { data } = await verificarTransferenciaAction();
      if (cancelado || !data) return;
      if (data.estado !== 'ESPERANDO') actualizar(data);
    }, REVISAR_MS);
    return () => {
      cancelado = true;
      clearInterval(revisar);
    };
    // actualizar solo usa setters y el router: no hace falta reiniciar el intervalo por él.
  }, [esperando]);

  if (pedido.estado === 'PAGADA')
    return (
      <div role="status" className="mx-[22px] mb-[22px] flex gap-3.5 rounded-[18px] border p-5" style={{ borderColor: tinte(VERDE, 33), background: tinte(VERDE, 7) }}>
        <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0" style={{ color: VERDE }} />
        <div className="min-w-0">
          <p className="m-0 text-[16px] font-semibold text-foreground">¡Listo! Recibimos tu transferencia</p>
          <p className="m-0 mt-1 text-[14px] leading-relaxed text-gm-texto-2">Tu cuenta ya está al día. Gracias por confiarnos tu playa.</p>
        </div>
      </div>
    );

  if (pedido.estado === 'SIN_PEDIDO')
    return (
      <div className="flex flex-col gap-4 px-[22px] pb-[22px] sm:pl-[60px]">
        <p className="m-0 text-[15px] leading-relaxed text-gm-texto-2">
          Te damos el alias y el importe exacto de {pesos(importe)} con unos centavos que son solo tuyos. Transferís desde la
          app de tu banco o billetera y, apenas llega, tu cuenta queda al día sola: no hace falta que nos mandes el
          comprobante.
        </p>
        <button type="button" onClick={preparar} disabled={ocupado} className={botonPrincipal}>
          {ocupado ? (
            <>
              <LatticeLoader compact label="Procesando…" showTimer={false} cellSize={4} gap={1} />
              Preparando…
            </>
          ) : (
            <>
              <ArrowRightLeft aria-hidden className="size-4" />
              Ver los datos para transferir
            </>
          )}
        </button>
        {error && <p role="alert" className="m-0 text-[14px] leading-relaxed text-gm-peligro">{error}</p>}
      </div>
    );

  const [enteros, centavos] = paraEscribir(pedido.importe).split(',');
  return (
    <div className="flex flex-col gap-4 px-[22px] pb-[22px] sm:pl-[60px]">
      <dl className="m-0 grid gap-3 rounded-2xl border border-gm-line bg-background p-4">
        <div className="flex flex-col gap-1">
          <dt className="text-[12px] font-bold uppercase tracking-[0.1em] text-muted-foreground">Importe exacto</dt>
          <dd className="m-0 flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-[30px] font-bold leading-none tracking-[-0.02em] text-foreground">
              ${Number(enteros).toLocaleString('es-AR')}
              <span className="text-gm-yellow">,{centavos}</span>
            </span>
            <button
              type="button"
              onClick={() => copiar(paraEscribir(pedido.importe), 'Importe copiado.')}
              className="inline-flex h-10 items-center gap-2 rounded-[11px] border border-gm-line-strong px-3 text-[14px] font-semibold text-foreground hover:bg-gm-surface-2"
            >
              <Copy aria-hidden className="size-4" /> Copiar
            </button>
          </dd>
        </div>
        <Dato titulo="Alias" valor={pedido.alias} />
        {pedido.cvu && <Dato titulo="CVU" valor={pedido.cvu} />}
        {pedido.titular && (
          <div className="flex flex-col gap-0.5 border-t border-gm-line pt-3">
            <dt className="text-[12px] font-bold uppercase tracking-[0.1em] text-muted-foreground">Titular</dt>
            <dd className="m-0 text-[15px] text-foreground">{pedido.titular}</dd>
          </div>
        )}
      </dl>

      {pedido.estado === 'ESPERANDO' ? (
        <>
          <p className="m-0 rounded-xl border border-gm-yellow/40 bg-gm-yellow/[0.07] px-4 py-3 text-[14px] leading-relaxed text-foreground">
            Transferí <strong>exactamente</strong> este importe, <strong>con los centavos</strong>: así sabemos que es tuyo y
            lo acreditamos solo. Si transferís otro importe, lo tenemos que revisar a mano.
          </p>
          <div role="status" className="flex items-center gap-3.5 rounded-2xl border border-gm-line px-4 py-3">
            <span className="relative grid size-3 shrink-0" aria-hidden>
              <span className="absolute inset-0 animate-ping rounded-full bg-gm-yellow/70" />
              <span className="relative size-3 rounded-full bg-gm-yellow" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-foreground">Esperando tu transferencia</span>
              <span className="block text-[13px] text-muted-foreground">
                Suele acreditarse en menos de un minuto. Podés cerrar esta pantalla: se acredita igual. Vale hasta el{' '}
                {new Date(pedido.vence).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: 'numeric', month: 'long' })}.
              </span>
            </span>
          </div>
          <button type="button" onClick={cancelar} disabled={ocupado} className={enlaceDiscreto}>
            Prefiero pagar de otra forma
          </button>
        </>
      ) : (
        <div role="status" className="flex gap-3.5 rounded-[18px] border p-5" style={{ borderColor: tinte(AMARILLO, 33), background: tinte(AMARILLO, 7) }}>
          <Clock aria-hidden className="mt-0.5 size-5 shrink-0" style={{ color: AMARILLO }} />
          <div className="min-w-0">
            <p className="m-0 text-[16px] font-semibold text-foreground">Estamos revisando tu transferencia</p>
            <p className="m-0 mt-1 text-[14px] leading-relaxed text-gm-texto-2">
              Llegó una transferencia que no coincide exacto con el importe (o llegó más de una). La revisamos y en breve tu
              cuenta queda al día. No hace falta que transfieras de nuevo.
            </p>
          </div>
        </div>
      )}
      {error && <p role="alert" className="m-0 text-[14px] leading-relaxed text-gm-peligro">{error}</p>}
    </div>
  );
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="flex flex-col gap-1 border-t border-gm-line pt-3">
      <dt className="text-[12px] font-bold uppercase tracking-[0.1em] text-muted-foreground">{titulo}</dt>
      <dd className="m-0 flex items-center justify-between gap-3">
        <span className="min-w-0 break-all font-mono text-[16px] font-semibold text-foreground">{valor}</span>
        <button
          type="button"
          onClick={() => copiar(valor, `${titulo} copiado.`)}
          aria-label={`Copiar ${titulo.toLowerCase()}`}
          className="grid size-10 shrink-0 place-items-center rounded-[11px] border border-gm-line-strong text-muted-foreground hover:bg-gm-surface-2 hover:text-foreground"
        >
          <Copy aria-hidden className="size-4" />
        </button>
      </dd>
    </div>
  );
}
