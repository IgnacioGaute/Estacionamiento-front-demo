import { tenantFetch as fetch } from '@/lib/tenant-fetch';
import { getAuthHeaders } from '@/lib/auth';
import {
  CajaQrPlataforma,
  DetalleSuscripcion,
  DireccionCajaQr,
  EstadoQrDelPlan,
  QrDelPlan,
  TransferenciaDelPlan,
  MedioPagoSaas,
  MiPlan,
  PagoPlataforma,
  FacturaDelMes,
  PeriodoPago,
  Plan,
} from '@/types/suscripcion.type';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

// El backend devuelve { code, message } en los rechazos de negocio (pago que no es el último,
// prueba de una empresa que ya pagó) para que la pantalla muestre el motivo real.
async function leerError(response: Response, porDefecto: string): Promise<string> {
  try {
    const data = await response.json();
    return Array.isArray(data?.message)
      ? data.message.join('. ')
      : (data?.message ?? porDefecto);
  } catch {
    return porDefecto;
  }
}

async function pedir<T>(path: string, porDefecto: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: { ...(await getAuthHeaders()), 'Content-Type': 'application/json' },
  });
  if (!response.ok) throw new Error(await leerError(response, porDefecto));
  return response.json();
}

const enviar = (method: string, body?: unknown): RequestInit => ({
  method,
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

// ─── Super admin ───────────────────────────────────────────────────────────

export const getPlanes = () => pedir<Plan[]>('/tenancy/planes', 'No se pudieron cargar los planes.');

export const editarPlan = (
  id: string,
  cambios: { nombre?: string; precioMensual?: number; maxActivos?: number | null; activo?: boolean },
) => pedir<Plan[]>(`/tenancy/planes/${id}`, 'No se pudo guardar el plan.', enviar('PATCH', cambios));

export const getPeriodos = () =>
  pedir<PeriodoPago[]>('/tenancy/periodos', 'No se pudieron cargar los períodos de pago.');

export const editarPeriodo = (codigo: string, cambios: { nombre?: string; descuento?: number; activo?: boolean }) =>
  pedir<PeriodoPago[]>(`/tenancy/periodos/${codigo}`, 'No se pudo guardar el período.', enviar('PATCH', cambios));

export const getPagosPlataforma = (desde: string, hasta: string) =>
  pedir<PagoPlataforma[]>(
    `/tenancy/suscripciones/pagos?desde=${desde}&hasta=${hasta}`,
    'No se pudieron cargar los pagos.',
  );

// Las facturas de todas las empresas que vencen en el mes («2026-10»).
export const getFacturasDelMes = (mes: string) =>
  pedir<FacturaDelMes[]>(
    `/tenancy/suscripciones/facturas?mes=${mes}`,
    'No se pudieron cargar las facturas del mes.',
  );

export type ResultadoRevision = {
  suspendidas: number;
  bajas: number;
  facturas: number;
  // Los nombres de las empresas de cada caso (para decir a quién antes de confirmar).
  empresas?: { suspende: string[]; baja: string[]; factura: string[] };
};

export const revisarVencimientos = () =>
  pedir<ResultadoRevision>(
    '/tenancy/suscripciones/revisar',
    'No se pudo revisar los vencimientos.',
    enviar('POST'),
  );

// Lo que haría la revisión ahora, sin guardar nada.
export const previaRevision = () =>
  pedir<ResultadoRevision>(
    '/tenancy/suscripciones/revisar/previa',
    'No se pudo calcular qué haría la revisión.',
  );

export const getSuscripcion = (empresaId: string) =>
  pedir<DetalleSuscripcion>(
    `/tenancy/empresas/${empresaId}/suscripcion`,
    'No se pudo cargar el plan de la empresa.',
  );

const deEmpresa = (empresaId: string, path = '') =>
  `/tenancy/empresas/${empresaId}/suscripcion${path}`;

export const asignarPlan = (empresaId: string, playaId: string, planId: string, precio?: number) =>
  pedir<DetalleSuscripcion>(
    deEmpresa(empresaId, `/playas/${playaId}`),
    'No se pudo asignar el plan.',
    enviar('PUT', { planId, ...(precio === undefined ? {} : { precio }) }),
  );

export const editarSuscripcion = (
  empresaId: string,
  cambios: { alta?: string; pagadoHasta?: string; bonificada?: boolean; primerMesCompleto?: boolean; notas?: string | null; periodo?: string },
) => pedir<DetalleSuscripcion>(deEmpresa(empresaId), 'No se pudo guardar.', enviar('PATCH', cambios));

// Da de alta la cuenta: desde qué día es cliente y cuántos días de prueba gratis (0 = sin prueba).
export const activarCuenta = (empresaId: string, alta: string, diasPrueba: number) =>
  pedir<DetalleSuscripcion>(
    deEmpresa(empresaId, '/alta'),
    'No se pudo dar el alta.',
    enviar('POST', { alta, diasPrueba }),
  );

// Más tiempo sin pagar: alarga la prueba si nunca pagó, o es una prórroga si ya paga.
export const darDiasExtra = (empresaId: string, hasta: string, motivo: string) =>
  pedir<DetalleSuscripcion>(
    deEmpresa(empresaId, '/dias-extra'),
    'No se pudieron dar los días extra.',
    enviar('POST', { hasta, motivo }),
  );

// Suma días antes de suspender, sin cambiar el vencimiento ni lo que debe.
export const darDiasDeGracia = (empresaId: string, dias: number, motivo: string) =>
  pedir<DetalleSuscripcion>(
    deEmpresa(empresaId, '/dias-gracia'),
    'No se pudieron dar los días de gracia.',
    enviar('POST', { dias, motivo }),
  );

export type DatosPago = {
  meses: number;
  importe: number;
  medio: MedioPagoSaas;
  fecha: string;
  referencia?: string;
  nota?: string;
};

export const registrarPago = (empresaId: string, datos: DatosPago) =>
  pedir<DetalleSuscripcion>(deEmpresa(empresaId, '/pagos'), 'No se pudo registrar el pago.', enviar('POST', datos));

// Un pedido de transferencia al alias en revisión cuya transferencia no era de esta empresa.
export const descartarTransferencia = (empresaId: string) =>
  pedir<DetalleSuscripcion>(
    deEmpresa(empresaId, '/transferencia'),
    'No se pudo descartar la transferencia.',
    enviar('DELETE'),
  );

export const anularPago = (empresaId: string, facturaId: string, motivo: string) =>
  pedir<DetalleSuscripcion>(
    deEmpresa(empresaId, `/pagos/${facturaId}/anular`),
    'No se pudo anular el pago.',
    enviar('POST', { motivo }),
  );

// ─── Administrador de la empresa ───────────────────────────────────────────

export const getMiPlan = () => pedir<MiPlan>('/mi-plan', 'No se pudo cargar el plan.');

// El link de MercadoPago para pagar lo que debe (o adelantar el mes que viene).
export const pagarConMercadoPago = () =>
  pedir<{ id: string; url: string }>('/mi-plan/pagar', 'No pudimos armar el link de pago.', enviar('POST'));

// Con `tarjeta` (el token del formulario de MercadoPago) queda activo en el acto; sin ella devuelve
// el link de MercadoPago donde se confirma.
export const activarDebito = (email: string, tarjeta?: string) =>
  pedir<{ estado: 'pending' | 'authorized'; url: string | null }>(
    '/mi-plan/debito',
    'No pudimos activar el débito automático.',
    enviar('POST', { email, ...(tarjeta ? { tarjeta } : {}) }),
  );

export const desactivarDebito = () =>
  pedir<{ ok: true }>('/mi-plan/debito', 'No pudimos dar de baja el débito automático.', enviar('DELETE'));

// Un QR para pagar lo que debe desde cualquier banco o billetera, y mientras se muestra, si ya se pagó.
export const pagarConQr = () =>
  pedir<QrDelPlan>('/mi-plan/qr', 'No pudimos generar el QR.', enviar('POST'));

export const verificarQr = (ordenId: string) =>
  pedir<EstadoQrDelPlan>(`/mi-plan/qr/${encodeURIComponent(ordenId)}`, 'No pudimos revisar el pago con QR.');

// Pagar por transferencia al alias: pedirla (importe con centavos propios), revisar si ya entró y
// elegir otra forma de pago.
export const pedirTransferencia = () =>
  pedir<TransferenciaDelPlan>('/mi-plan/transferencia', 'No pudimos preparar la transferencia.', enviar('POST'));

export const verificarTransferencia = () =>
  pedir<TransferenciaDelPlan>(
    '/mi-plan/transferencia/verificar',
    'No pudimos revisar si llegó la transferencia.',
    enviar('POST'),
  );

export const cancelarTransferencia = () =>
  pedir<TransferenciaDelPlan>('/mi-plan/transferencia', 'No pudimos cancelar la transferencia.', enviar('DELETE'));

// ─── QR del plan en la cuenta de la plataforma (super admin) ───────────────

export const getCajaQrPlataforma = () =>
  pedir<CajaQrPlataforma>('/tenancy/plataforma/qr', 'No se pudo consultar el QR de la plataforma.');

export const getProvinciasQrPlataforma = () =>
  pedir<{ id: string; nombre: string }[]>('/tenancy/plataforma/qr/provincias', 'No se pudieron cargar las provincias.');

export const getCiudadesQrPlataforma = (provinciaId: string) =>
  pedir<{ id: string; nombre: string }[]>(
    `/tenancy/plataforma/qr/provincias/${encodeURIComponent(provinciaId)}/ciudades`,
    'No se pudieron cargar las ciudades.',
  );

export type ResultadoCajaQr =
  | (CajaQrPlataforma & { creada?: true })
  | { creada: false; motivo: string; sugerencia: { calle: string; numero: string; provincia: string | null; latitud: number; longitud: number } };

export const crearCajaQrPlataformaConUbicacion = (latitud: number, longitud: number) =>
  pedir<ResultadoCajaQr>('/tenancy/plataforma/qr/con-ubicacion', 'No se pudo crear la caja.', enviar('POST', { latitud, longitud }));

export const crearCajaQrPlataforma = (direccion: DireccionCajaQr) =>
  pedir<CajaQrPlataforma>('/tenancy/plataforma/qr', 'No se pudo crear la caja.', enviar('POST', direccion));

// Al volver de MercadoPago: pregunta por los pagos de la empresa y asienta los aprobados.
export const verificarPagos = () =>
  pedir<{ acreditados: number }>('/mi-plan/verificar', 'No pudimos verificar el pago.', enviar('POST'));
