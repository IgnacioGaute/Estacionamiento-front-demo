'use client';

// Corregir la patente o el tipo de vehículo de la estadía que se está cobrando: se cargó Auto y era
// Camioneta, o la patente con un carácter mal. Con otro tipo el cobro pasa a la tarifa de ese tipo y
// el importe se actualiza en el momento. También los datos del cliente que se cargaron al entrar
// (apellido, WhatsApp o DNI, modelo), solo los que tiene: no cambian lo que se cobra. Queda en la
// Actividad con el usuario.

import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { VehicleTypeButtons } from '@/components/vehicle-type-options';
import { cn } from '@/lib/utils';
import { corregirDatosEstadiaAction } from '@/actions/tickets/corregir-datos.action';
import type { CambiosEstadia, ResumenSalida } from '@/services/tickets.service';
import { isBarcodeOrigin } from '@/utils/ticket-registration.utils';
import { sanitizePlateInput } from '@/utils/plate.utils';
import { ModeloVehiculoInput } from './modelo-vehiculo-input';

type CampoCliente = 'lastNameCustomer' | 'phoneCustomer' | 'documentoCustomer' | 'modeloVehiculo';
const CAMPOS: { campo: CampoCliente; etiqueta: string }[] = [
  { campo: 'lastNameCustomer', etiqueta: 'Apellido' },
  { campo: 'phoneCustomer', etiqueta: 'WhatsApp' },
  { campo: 'documentoCustomer', etiqueta: 'DNI' },
  { campo: 'modeloVehiculo', etiqueta: 'Modelo del vehículo' },
];
// Cómo lo guarda el servidor, para no contar como cambio un espacio o un punto de más.
const comoSeGuarda = (campo: CampoCliente, valor: string) =>
  campo === 'phoneCustomer' ? valor.trim().replace(/[\s()+-]/g, '')
    : campo === 'documentoCustomer' ? valor.replace(/[\s.-]/g, '')
      : valor.trim().replace(/\s+/g, ' ');

const etiqueta = 'text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground';
const campoTexto = 'h-11 w-full rounded-xl border-[1.5px] border-gm-line-strong bg-gm-surface-2 px-3 text-base outline-none transition-colors focus:border-gm-yellow disabled:opacity-60';

export function EditarDatosEstadia({ summary, onCorregido, propuesta }: {
  summary: Pick<ResumenSalida, 'registration'>;
  onCorregido: (summary: ResumenSalida) => void;
  // Se llegó eligiendo una patente parecida: abre ya con la patente escrita, para confirmarla.
  propuesta?: string | null;
}) {
  const r = summary.registration;
  const tarjeta = isBarcodeOrigin(r);
  const tipoActual = r.vehicleType ?? r.ticket?.vehicleType ?? 'AUTO';
  // Los datos del cliente que tiene la estadía: esos se pueden corregir.
  const camposCliente = CAMPOS.filter(({ campo }) => !!r[campo]);
  const originales = Object.fromEntries(camposCliente.map(({ campo }) => [campo, r[campo] ?? ''])) as Partial<Record<CampoCliente, string>>;
  const proponer = !tarjeta && !!propuesta && sanitizePlateInput(propuesta) !== sanitizePlateInput(r.licensePlateOriginal ?? '');
  const [abierto, setAbierto] = useState(proponer);
  const [patente, setPatente] = useState(proponer ? propuesta! : '');
  const [tipo, setTipo] = useState(tipoActual);
  const [tipoValido, setTipoValido] = useState(true);
  const [datos, setDatos] = useState(originales);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const abrir = () => {
    setPatente(r.licensePlateOriginal ?? '');
    setTipo(tipoActual);
    setDatos(originales);
    setError('');
    setAbierto(true);
  };
  const cambioPatente = !tarjeta && sanitizePlateInput(patente) !== sanitizePlateInput(r.licensePlateOriginal ?? '') && !!sanitizePlateInput(patente);
  const cambioTipo = tipo !== tipoActual;
  const cambiosCliente = camposCliente.filter(({ campo }) => comoSeGuarda(campo, datos[campo] ?? '') !== comoSeGuarda(campo, originales[campo] ?? ''));
  // Sin patente, el apellido es lo que identifica la estadía: no se puede dejar vacío.
  const faltaApellido = !!r.noPlate && 'lastNameCustomer' in originales && !(datos.lastNameCustomer ?? '').trim();
  // El tipo solo tiene que ser válido si se cambia: corregir la patente no espera a que carguen los tipos.
  const listo = (cambioPatente || cambioTipo || cambiosCliente.length > 0) && (!cambioTipo || tipoValido) && !faltaApellido && !enviando;

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listo) return;
    setEnviando(true);
    setError('');
    const cambios: CambiosEstadia = {
      ...(cambioPatente ? { licensePlate: patente.trim() } : {}),
      ...(cambioTipo ? { vehicleType: tipo } : {}),
      // Vacío borra el dato.
      ...Object.fromEntries(cambiosCliente.map(({ campo }) => [campo, (datos[campo] ?? '').trim()])),
    };
    try {
      const result = await corregirDatosEstadiaAction(r.id, cambios);
      if (result.error || !result.summary) { setError(result.error || 'No se pudo corregir la estadía.'); return; }
      setAbierto(false);
      onCorregido(result.summary);
    } catch {
      setError('No se pudo corregir la estadía. Revisá la conexión e intentá de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  // Cerrado: una pastilla chica, como «¿Entró antes?», que no compite con el importe. El área
  // táctil sigue siendo de 44 px.
  if (!abierto) {
    return (
      <button type="button" onClick={abrir}
        aria-label={tarjeta ? (camposCliente.length ? 'Corregir tipo de vehículo o datos del cliente' : 'Corregir tipo de vehículo') : camposCliente.length ? 'Corregir patente, tipo o datos del cliente' : 'Corregir patente o tipo'}
        className="group inline-flex h-11 shrink-0 items-center rounded-full focus-visible:outline-none">
        <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-gm-yellow/30 px-3 text-[13px] font-semibold text-gm-yellow transition-colors group-hover:bg-gm-yellow/10 group-focus-visible:ring-2 group-focus-visible:ring-gm-yellow">
          <Pencil className="size-3.5" aria-hidden />Corregir
        </span>
      </button>
    );
  }
  // data-abierto: la fila del resumen esconde el tipo y los otros botones mientras se corrige.
  return (
    <form data-abierto onSubmit={guardar} className="w-full min-w-0 space-y-3 rounded-2xl border border-gm-line-strong bg-card p-3">
      {!tarjeta && (
        <div className="space-y-1.5">
          <label htmlFor="editar-patente" className={etiqueta}>Patente</label>
          <input id="editar-patente" value={patente} onChange={(e) => setPatente(e.target.value.toUpperCase())} disabled={enviando} autoComplete="off"
            className="gm-mono h-11 w-full rounded-xl border-[1.5px] border-gm-line-strong bg-gm-surface-2 px-3 text-base font-bold uppercase outline-none transition-colors focus:border-gm-yellow" />
          {proponer && (
            <p className="text-xs leading-snug text-muted-foreground">
              Entró como <span className="gm-mono font-semibold text-foreground">{r.licensePlateOriginal}</span>. Si es este auto,
              corregí la patente; si no, cancelá y se cobra como está.
            </p>
          )}
        </div>
      )}
      <div className="space-y-1.5">
        <p className={etiqueta}>Tipo de vehículo</p>
        <VehicleTypeButtons compact value={tipo} onChange={setTipo} disabled={enviando} onValidityChange={setTipoValido} />
        {cambioTipo && <p className="text-xs text-muted-foreground">Se cobra con la tarifa de este tipo, desde que entró.</p>}
      </div>
      {camposCliente.length > 0 && (
        // Uno debajo del otro: en media columna el WhatsApp no entraba entero.
        <fieldset className="grid gap-3 border-t border-border pt-3">
          <legend className="sr-only">Datos del cliente</legend>
          {camposCliente.map(({ campo, etiqueta: texto }) => {
            const id = `editar-${campo}`;
            const valor = datos[campo] ?? '';
            const cambiar = (v: string) => setDatos((d) => ({ ...d, [campo]: v }));
            return (
              <div key={campo} className="space-y-1.5">
                <label htmlFor={id} className={etiqueta}>{texto}</label>
                {campo === 'modeloVehiculo' ? (
                  <ModeloVehiculoInput id={id} value={valor} onChange={cambiar} tipoVehiculo={tipo} disabled={enviando} autoComplete="off" maxLength={60} className={campoTexto} />
                ) : (
                  <input id={id} value={valor} onChange={(e) => cambiar(e.target.value)} disabled={enviando} autoComplete="off"
                    {...(campo === 'phoneCustomer' ? { type: 'tel', inputMode: 'tel' as const, maxLength: 20 } : campo === 'documentoCustomer' ? { inputMode: 'numeric' as const, maxLength: 12 } : { maxLength: 100 })}
                    className={cn(campoTexto, campo !== 'lastNameCustomer' && 'gm-mono')} />
                )}
              </div>
            );
          })}
          {faltaApellido
            ? <p className="text-xs text-gm-peligro">Sin patente, el apellido es lo que la identifica: no puede quedar vacío.</p>
            : <p className="text-xs text-muted-foreground">Vacío borra el dato. No cambia lo que se cobra.</p>}
        </fieldset>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setAbierto(false)} disabled={enviando}
          className="min-h-11 rounded-xl border border-gm-line-strong text-[13px] font-semibold transition-colors hover:bg-gm-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gm-yellow">
          Cancelar
        </button>
        <button type="submit" disabled={!listo}
          className={cn('min-h-11 rounded-xl text-[13px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gm-yellow',
            listo ? 'bg-gm-yellow text-gm-ink hover:bg-gm-yellow-deep' : 'bg-gm-surface-3 text-muted-foreground')}>
          {enviando ? 'Guardando…' : proponer ? 'Corregir' : 'Guardar'}
        </button>
      </div>
    </form>
  );
}
