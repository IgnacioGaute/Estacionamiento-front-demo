// La cuenta de cada empresa con la plataforma: plan por playa, alta, vencimiento y pagos. Las
// fechas de día vienen como "YYYY-MM-DD" (días de Argentina): se muestran con `diaAR`, nunca con
// `new Date()`, que las corre un día para atrás.

export type EstadoCuenta =
  | 'SIN_ACTIVAR'
  | 'BONIFICADA'
  | 'PRUEBA'
  | 'AL_DIA'
  | 'VENCIDA'
  | 'SUSPENDIDA'
  | 'BAJA';

export type MotivoSuspension = 'FALTA_DE_PAGO' | 'MANUAL';

export type MedioPagoSaas = 'TRANSFERENCIA' | 'EFECTIVO' | 'MERCADOPAGO' | 'OTRO';

export type Plan = {
  id: string;
  codigo: string;
  nombre: string;
  // null = sin límite.
  maxActivos: number | null;
  incluyeCocheras: boolean;
  precioMensual: number;
  activo?: boolean;
  orden?: number;
  // Cuántas playas y empresas lo tienen asignado (solo en la lista del super admin).
  playas?: number;
  empresas?: number;
};

export type LineaPlan = {
  playaId: string;
  playa: string;
  planId: string;
  plan: string;
  codigo: string;
  maxActivos: number | null;
  incluyeCocheras: boolean;
  // Precio pactado; `precioLista` es el del catálogo hoy.
  precio: number;
  precioLista: number;
  desde: string;
};

// Lo mínimo para los avisos del menú: viaja en el contexto de cada pedido.
export type SituacionCuenta = {
  estado: EstadoCuenta;
  // Último día cubierto (prueba o pago).
  venceEl: string | null;
  // El día siguiente: el de la factura del período que sigue, que vence ese mismo día.
  proximoVencimiento: string | null;
  diasParaVencer: number | null;
  // Días desde el vencimiento sin pagar (0 si no venció o vence hoy).
  diasDeAtraso: number;
  suspendeEl: string | null;
  // Días de margen después del vencimiento: 5, o 10 con débito automático (MercadoPago reintenta).
  diasDeGracia: number;
  enPrueba: boolean;
  debeSuspenderse: boolean;
  motivoSuspension: MotivoSuspension | null;
  // Solo en el contexto del menú: lo que debe (factura pendiente) o lo que paga por período.
  aPagar?: number;
  // Solo en el contexto del menú: tiene débito automático confirmado.
  conDebito?: boolean;
  // Solo en el contexto del menú: cada cuántos meses paga (para decir «por mes» o «cada 3 meses»).
  periodoMeses?: number;
};

// Cada cuánto paga una empresa: mensual, trimestral, anual. `descuento` es un porcentaje entero.
export type PeriodoPago = {
  codigo: string;
  nombre: string;
  meses: number;
  descuento: number;
  // Solo en la lista del super admin.
  activo?: boolean;
  orden?: number;
  empresas?: number;
};

// El débito automático de MercadoPago. `pending`: lo pidió pero todavía no cargó la tarjeta
// (`url` es donde lo termina); `authorized`: activo; `paused`: lo pausó desde MercadoPago.
export type DebitoAutomatico = {
  estado: 'pending' | 'authorized' | 'paused';
  email: string | null;
  url: string | null;
};

export type ResumenCuenta = SituacionCuenta & {
  alta: string;
  pruebaHasta: string | null;
  pagadoHasta: string | null;
  prorrogaHasta: string | null;
  bonificada: boolean;
  primerMesCompleto?: boolean;
  suspendidaEl: string | null;
  mensual: number;
  // Cada cuánto paga, con los meses y el descuento congelados al asignárselo.
  periodo: PeriodoPago;
  // Lo que paga cada período: lo mensual por los meses, con el descuento.
  importePeriodo: number;
  // La próxima factura, emitida o no. En prueba es el primer pago: lo que queda del mes cuando
  // termina la prueba gratis, proporcional o con mensualidad entera según lo acordado. Después, cada período desde el día 1.
  proximaFactura?: { desde: string; hasta: string; importe: number; proporcional: boolean } | null;
  planes: LineaPlan[];
  facturaPendiente: {
    id: string;
    importe: number;
    desde: string;
    hasta: string;
    meses: number;
    descuento: number;
  } | null;
  ultimoPago: { fecha: string; importe: number; medio: MedioPagoSaas | null } | null;
  debito: DebitoAutomatico | null;
};

export type FacturaSaas = {
  id: string;
  desde: string;
  hasta: string;
  meses: number;
  importe: number;
  // Descuento por período con que se calculó (porcentaje entero).
  descuento: number;
  detalle: { playaId: string; playa: string; planId: string; plan: string; precio: number }[];
  estado: 'PENDIENTE' | 'PAGADA' | 'ANULADA';
  pagadaEl: string | null;
  medio: MedioPagoSaas | null;
  referencia: string | null;
  // Solo en la vista del super admin.
  nota?: string | null;
  motivoAnulacion?: string | null;
  anuladaEl?: string | null;
  registradaPor?: string | null;
};

export type UsoPlaya = {
  playaId: string;
  nombre: string;
  inquilinos: boolean;
  plan: LineaPlan | null;
  // Paga con el descuento de playa adicional.
  adicional: boolean;
  activos: number;
  // Máximo de estadías abiertas a la vez en los últimos 30 días.
  pico: number;
  diasExcedidos: number;
  serie: { dia: string; pico: number }[];
};

export type DetalleSuscripcion = {
  cuenta: ResumenCuenta;
  notas: string | null;
  // Un pago por transferencia al alias que la empresa pidió y todavía no entró. En revisión, con
  // las operaciones de MercadoPago que podrían ser el pago (se registra a mano).
  transferencia?: {
    importe: number;
    base: number;
    desde: string;
    vence: string;
    estado: 'ESPERANDO' | 'REVISION';
    operaciones: string[];
  } | null;
  // Transferencias que entraron por el importe de un pedido ya cerrado (pagó por otro medio, canceló
  // o venció): la empresa pudo haber pagado dos veces.
  transferenciasSinPedido?: { importe: number; motivo: string; cerradoEl: string; operaciones: string[] }[];
  playas: UsoPlaya[];
  facturas: FacturaSaas[];
  historial: {
    accion: string;
    entidad: string;
    detalle: Record<string, unknown> | null;
    fecha: string;
    usuario: string | null;
  }[];
};

export type MiPlan = {
  cuenta: ResumenCuenta;
  playas: { playaId: string; nombre: string; plan: LineaPlan | null }[];
  // La lista de planes, para mostrarle dónde está parado.
  catalogo: Plan[];
  // Los períodos de pago que se ofrecen, para mostrarle cuánto ahorraría.
  periodos: PeriodoPago[];
  facturas: FacturaSaas[];
  // Datos de transferencia y WhatsApp de la plataforma, si están configurados.
  comoPagar: string | null;
  contacto: string | null;
  // La plataforma cobra con MercadoPago (pago con link y débito automático).
  mercadoPago: boolean;
  // Pagar con un QR desde cualquier banco o billetera (cobra en la cuenta de la plataforma).
  mercadoPagoQr: boolean;
  // Con la clave pública, el débito se activa cargando la tarjeta en el panel (sin cuenta de
  // MercadoPago); sin ella, se confirma en MercadoPago.
  mercadoPagoClavePublica: string | null;
  // Transferencia al alias de la plataforma, que el sistema reconoce sola. `transferencia` es el
  // pedido abierto (null si no se ofrece).
  transferenciaAlias?: boolean;
  transferencia?: TransferenciaDelPlan | null;
};

// Pagar por transferencia al alias: el importe exacto lleva centavos propios de la empresa, que es
// lo que la identifica en la transferencia. En revisión, la confirma el super admin.
export type TransferenciaDelPlan =
  | { estado: 'SIN_PEDIDO' }
  | { estado: 'PAGADA' }
  | {
      estado: 'ESPERANDO' | 'REVISION';
      importe: number;
      base: number;
      desde: string;
      vence: string;
      alias: string;
      cvu: string | null;
      titular: string | null;
    };

export type PagoPlataforma = {
  id: string;
  empresaId: string;
  empresa: string;
  importe: number;
  meses: number;
  medio: MedioPagoSaas | null;
  referencia: string | null;
  pagadaEl: string;
  desde: string;
  hasta: string;
  estado: 'PAGADA' | 'ANULADA';
};

// Una factura de cualquier empresa en la vista de cobros del mes. Vence el día que empieza su
// período (`desde`); `diasDeAtraso` solo en las pendientes ya vencidas.
export type FacturaDelMes = {
  id: string;
  empresaId: string;
  empresa: string;
  importe: number;
  meses: number;
  estado: 'PENDIENTE' | 'PAGADA' | 'ANULADA';
  medio: MedioPagoSaas | null;
  desde: string;
  hasta: string;
  pagadaEl: string | null;
  diasDeAtraso: number;
};

// El QR para pagar el plan: lo que se muestra mientras se espera el pago.
export type QrDelPlan = {
  ordenId: string;
  qrData: string;
  importe: number;
  desde: string;
  hasta: string;
  vence: string;
};

export type EstadoQrDelPlan = { pagada: boolean; vencida: boolean; acreditado: boolean };

// La caja de MercadoPago de la plataforma para ese QR (super admin).
export type CajaQrPlataforma = { configurado: boolean; caja: { direccion: string | null } | null };

export type DireccionCajaQr = {
  calle: string;
  numero: string;
  ciudad: string;
  provincia: string;
  latitud: number;
  longitud: number;
  referencia?: string;
};
