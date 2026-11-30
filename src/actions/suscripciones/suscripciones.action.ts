'use server';

import {
  DatosPago,
  anularPago,
  descartarTransferencia,
  asignarPlan,
  editarPeriodo,
  editarPlan,
  editarSuscripcion,
  activarCuenta,
  activarDebito,
  darDiasDeGracia,
  darDiasExtra,
  desactivarDebito,
  getMiPlan,
  pagarConMercadoPago,
  pagarConQr,
  verificarQr,
  pedirTransferencia,
  verificarTransferencia,
  cancelarTransferencia,
  getCajaQrPlataforma,
  getProvinciasQrPlataforma,
  getCiudadesQrPlataforma,
  crearCajaQrPlataforma,
  crearCajaQrPlataformaConUbicacion,
  verificarPagos,
  getPagosPlataforma,
  getFacturasDelMes,
  getPeriodos,
  getPlanes,
  getSuscripcion,
  registrarPago,
  revisarVencimientos,
  previaRevision,
} from '@/services/suscripciones.service';
import type { DireccionCajaQr } from '@/types/suscripcion.type';

const mensaje =(error: unknown, porDefecto: string) =>
  error instanceof Error ? error.message : porDefecto;

// Todas devuelven { dato } o { error }: la pantalla muestra el motivo en vez de romperse.
async function intentar<T>(fn: () => Promise<T>, porDefecto: string) {
  try {
    return { data: await fn() };
  } catch (error) {
    return { error: mensaje(error, porDefecto) };
  }
}

export const getPlanesAction = async () => intentar(getPlanes, 'No se pudieron cargar los planes.');

export const editarPlanAction = async (
  id: string,
  cambios: { nombre?: string; precioMensual?: number; maxActivos?: number | null; activo?: boolean },
) => intentar(() => editarPlan(id, cambios), 'No se pudo guardar el plan.');

export const getPeriodosAction = async () => intentar(getPeriodos, 'No se pudieron cargar los períodos de pago.');

export const editarPeriodoAction = async (
  codigo: string,
  cambios: { nombre?: string; descuento?: number; activo?: boolean },
) => intentar(() => editarPeriodo(codigo, cambios), 'No se pudo guardar el período.');

export const getPagosPlataformaAction = async (desde: string, hasta: string) =>
  intentar(() => getPagosPlataforma(desde, hasta), 'No se pudieron cargar los pagos.');

export const getFacturasDelMesAction = async (mes: string) =>
  intentar(() => getFacturasDelMes(mes), 'No se pudieron cargar las facturas del mes.');

export const revisarVencimientosAction = async () =>
  intentar(revisarVencimientos, 'No se pudo revisar los vencimientos.');

export const previaRevisionAction = async () =>
  intentar(previaRevision, 'No se pudo calcular qué haría la revisión.');

export const getSuscripcionAction = async (empresaId: string) =>
  intentar(() => getSuscripcion(empresaId), 'No se pudo cargar el plan de la empresa.');

export const asignarPlanAction = async (
  empresaId: string,
  playaId: string,
  planId: string,
  precio?: number,
) => intentar(() => asignarPlan(empresaId, playaId, planId, precio), 'No se pudo asignar el plan.');

export const editarSuscripcionAction = async (
  empresaId: string,
  cambios: { alta?: string; pagadoHasta?: string; bonificada?: boolean; primerMesCompleto?: boolean; notas?: string | null; periodo?: string },
) => intentar(() => editarSuscripcion(empresaId, cambios), 'No se pudo guardar.');

export const activarCuentaAction = async (empresaId: string, alta: string, diasPrueba: number) =>
  intentar(() => activarCuenta(empresaId, alta, diasPrueba), 'No se pudo dar el alta.');

export const darDiasExtraAction = async (empresaId: string, hasta: string, motivo: string) =>
  intentar(() => darDiasExtra(empresaId, hasta, motivo), 'No se pudieron dar los días extra.');

export const darDiasDeGraciaAction = async (empresaId: string, dias: number, motivo: string) =>
  intentar(() => darDiasDeGracia(empresaId, dias, motivo), 'No se pudieron dar los días de gracia.');

export const registrarPagoAction = async (empresaId: string, datos: DatosPago) =>
  intentar(() => registrarPago(empresaId, datos), 'No se pudo registrar el pago.');

export const descartarTransferenciaAction = async (empresaId: string) =>
  intentar(() => descartarTransferencia(empresaId), 'No se pudo descartar la transferencia.');

export const anularPagoAction = async (empresaId: string, facturaId: string, motivo: string) =>
  intentar(() => anularPago(empresaId, facturaId, motivo), 'No se pudo anular el pago.');

export const getMiPlanAction = async () => intentar(getMiPlan, 'No se pudo cargar el plan.');

export const pagarConMercadoPagoAction = async () =>
  intentar(pagarConMercadoPago, 'No pudimos armar el link de pago.');

export const pagarConQrAction = async () => intentar(pagarConQr, 'No pudimos generar el QR.');

export const verificarQrAction = async (ordenId: string) =>
  intentar(() => verificarQr(ordenId), 'No pudimos revisar el pago con QR.');

export const pedirTransferenciaAction = async () =>
  intentar(pedirTransferencia, 'No pudimos preparar la transferencia.');

export const verificarTransferenciaAction = async () =>
  intentar(verificarTransferencia, 'No pudimos revisar si llegó la transferencia.');

export const cancelarTransferenciaAction = async () =>
  intentar(cancelarTransferencia, 'No pudimos cancelar la transferencia.');

export const getCajaQrPlataformaAction = async () =>
  intentar(getCajaQrPlataforma, 'No se pudo consultar el QR de la plataforma.');

export const getProvinciasQrPlataformaAction = async () =>
  intentar(getProvinciasQrPlataforma, 'No se pudieron cargar las provincias.');

export const getCiudadesQrPlataformaAction = async (provinciaId: string) =>
  intentar(() => getCiudadesQrPlataforma(provinciaId), 'No se pudieron cargar las ciudades.');

export const crearCajaQrPlataformaConUbicacionAction = async (latitud: number, longitud: number) =>
  intentar(() => crearCajaQrPlataformaConUbicacion(latitud, longitud), 'No se pudo crear la caja.');

export const crearCajaQrPlataformaAction = async (direccion: DireccionCajaQr) =>
  intentar(() => crearCajaQrPlataforma(direccion), 'No se pudo crear la caja.');

export const activarDebitoAction = async (email: string, tarjeta?: string) =>
  intentar(() => activarDebito(email, tarjeta), 'No pudimos activar el débito automático.');

export const desactivarDebitoAction = async () =>
  intentar(desactivarDebito, 'No pudimos dar de baja el débito automático.');

/**
 * Al volver de MercadoPago: asienta lo aprobado y dice cómo quedó, para que la pantalla sepa si ya
 * puede mostrar el pago (por su id) o el débito activo. Lo demás lo vuelve a leer la página.
 */
export const verificarPagosAction = async () =>
  intentar(async () => {
    const { acreditados } = await verificarPagos();
    const plan = await getMiPlan();
    return {
      acreditados,
      debito: plan.cuenta.debito?.estado ?? null,
      pagos: plan.facturas.filter((f) => f.estado === 'PAGADA' && f.referencia).map((f) => f.referencia as string),
    };
  }, 'No pudimos verificar el pago.');
