import { summary, previousTariff } from './offline-operations.js';

const $ = id => document.getElementById(id);
const money = n => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n || 0);
const localTime = value => { const d = new Date(value); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const now = () => new Date(Math.floor(Date.now() / 1000) * 1000).toISOString();
const methods = [['CASH','Efectivo'],['TRANSFER','Transferencia verificada']];
// Sin medio preseleccionado: el operador elige cómo le pagaron, como en la pantalla con conexión.
const choose = label => [['', label]];
const operationLabels = { PLATE_ENTRY:'Entrada por patente', CARD_ENTRY:'Entrada con tarjeta', CLOSE:'Salida', ADVANCE:'Anticipo', DISCOUNT:'Descuento', PARTIAL_CASH:'Pago parcial en efectivo', EDIT:'Corrección de datos', EDIT_ENTRY:'Corrección de ingreso', DELETE:'Ingreso eliminado por error', PASS_ENTRY:'Alta de estadía', PASS_UPDATE:'Cobro / retiro de estadía', SHIFT_OPEN:'Apertura de turno', SHIFT_CLOSE:'Cierre de turno', CASH_MOVEMENT:'Retiro / aporte', BOX_MOVEMENT:'Ingreso / gasto', ENTRY:'Entrada', EXIT:'Salida' };
function el(tag, text, className) { const node = document.createElement(tag); if (text !== undefined) node.textContent = text; if (className) node.className = className; return node; }
function button(text, click, secondary = true) { const b = el('button', text, secondary ? 'secondary' : ''); b.type = 'button'; b.onclick = click; return b; }
const numeric = (key, label, value = 0) => ({ key, label, type: 'number', value, min: 0, required: true });
const text = (key, label, value = '', required = false) => ({ key, label, value, required });
const select = (key, label, options, value) => ({ key, label, options, value });
// Con efectivo, con cuánto pagó es opcional (para calcular el vuelto): si se indica, se guarda con la
// operación y el servidor calcula el vuelto al sincronizar; si no, queda sin informar (nunca se
// asume que pagó justo).
const cashFields = when => [
  { key: 'received', label: 'Con cuánto pagó (opcional, para calcular el vuelto)', type: 'number', value: '', min: 0, when },
];
function declaredCash(d, cash) {
  // Un campo numérico vacío llega como 0: es «no indicado».
  if (!d.received) return undefined;
  if (!Number.isSafeInteger(d.received) || d.received < 0) throw new Error('Lo que entregó va en pesos enteros.');
  if (d.received < cash) throw new Error('Le falta entregar ' + money(cash - d.received) + '. Corregí el importe o cobrá el resto por transferencia.');
  return d.received;
}
// Los campos de la pantalla que no van en la operación (y los medios sin elegir).
function clean(d) { delete d.received; for (const key of ['paymentMetodo', 'method']) if (d[key] === '') delete d[key]; return d; }
export function createOfflineWorkspace({ getState, commit, isBusy, showReceipt }) {
  let mounted = false, dialog, lastCash = null;
  const s = getState;
  const types = current => [...s().types.map(t => [t.code, t.name]), ...(current && !s().types.some(t => t.code === current) ? [[current, current + ' (tipo del ingreso)']] : [])];
  const free = v => (v?.modalidad ?? s().modalidad) === 'GRATUITO';
  function show(title, fields, submit, { description, label = 'Guardar pendiente', shortcuts = [] } = {}) {
    dialog?.remove(); dialog = el('dialog', undefined, 'operation-dialog'); dialog.setAttribute('aria-labelledby', 'operation-title');
    const heading = el('div', undefined, 'section-heading'), h = el('h2', title); h.id = 'operation-title';
    heading.append(h, button('Cerrar', () => dialog.close())); dialog.append(heading);
    if (description) dialog.append(el('p', description, 'operation-hint'));
    const form = el('form'), controls = {}, wrappers = {};
    for (const f of fields) {
      const wrapper = el('div', undefined, 'operation-field'), labelEl = el('label', f.label);
      const input = el(f.options ? 'select' : 'input'); input.id = 'operation-' + f.key; input.name = f.key; labelEl.htmlFor = input.id;
      if (f.options) for (const [value, name] of f.options) { const option = el('option', name); option.value = value; input.append(option); }
      else { input.type = f.type || 'text'; if (f.type === 'number') { input.min = f.min ?? 0; input.step = 1; input.max = 100000000; } }
      if (f.type === 'checkbox') input.checked = !!f.value; else if (f.value !== undefined) input.value = f.value;
      input.required = !!f.required; if (f.type !== 'number') input.maxLength = f.maxLength ?? 255; if (f.inputMode) input.inputMode = f.inputMode;
      wrapper.append(labelEl, input); if (f.hint) wrapper.append(el('small', f.hint)); form.append(wrapper); controls[f.key] = input; wrappers[f.key] = wrapper;
    }
    const values = () => Object.fromEntries(fields.map(f => [f.key, f.type === 'checkbox' ? controls[f.key].checked : f.type === 'number' ? Number(controls[f.key].value) : controls[f.key].value]));
    const update = () => fields.forEach(f => { const hidden = !!f.when && !f.when(values()); wrappers[f.key].hidden = hidden; controls[f.key].disabled = hidden; });
    form.oninput = update; form.onchange = update; update();
    const error = el('p', '', 'operation-error'); error.setAttribute('role', 'alert');
    const actions = el('div', undefined, 'actions');
    for (const [name, action] of shortcuts) actions.append(button(name, action));
    const save = el('button', label); save.type = 'submit'; actions.append(save);
    form.append(error, actions); dialog.append(form); document.body.append(dialog);
    const thisDialog = dialog;
    form.onsubmit = async event => {
      event.preventDefault(); if (isBusy()) return;
      save.disabled = true; error.textContent = '';
      try { await submit(values()); thisDialog.close(); }
      catch (e) { error.textContent = e.message; }
      finally { save.disabled = false; }
    };
    dialog.showModal(); controls[fields[0]?.key]?.focus();
  }
  function entry() {
    const mode = $('entry-mode').value;
    const options = types();
    if (mode === 'CARD') return show('Ingreso con tarjeta', [select('ticketId','Tarjeta', s().cards.map(c => [c.id, c.codeBar + ' · ' + c.vehicleType]))], d => commit('CARD_ENTRY', crypto.randomUUID(), d));
    const noPlate = mode === 'NAME';
    // Como con conexión, todo a mano: el apellido, el contacto (DNI en la playa gratuita, teléfono si
    // cobra) y el modelo, opcionales. Sin patente, el apellido es lo que identifica al vehículo.
    const contacto = free() ? { ...text('documentoCustomer', 'DNI (opcional)'), inputMode: 'numeric', maxLength: 12 } : text('phoneCustomer', 'Teléfono (opcional)');
    show(noPlate ? 'Ingreso sin patente' : 'Registrar entrada', [
      ...(noPlate ? [] : [text('licensePlate','Patente', $('plate').value.toUpperCase(), true)]),
      select('vehicleType','Vehículo', options, $('vehicle').value), text('lastNameCustomer', noPlate ? 'Apellido / identificación del cliente' : 'Apellido (opcional)', '', noPlate), contacto,
      { ...text('modeloVehiculo', 'Modelo del vehículo (opcional)'), maxLength: 60 }, text('casilleroNumber','Casillero (opcional)'),
      ...(!noPlate ? [{key:'duplicateOverride',label:'Confirmo otro ingreso de la misma patente',type:'checkbox',when:d=>s().vehicles.some(v=>!v.departed && v.plate===d.licensePlate?.toUpperCase().replace(/[^A-Z0-9]/g,''))},{...text('duplicateOverrideReason','Motivo del ingreso duplicado','',true),when:d=>!!d.duplicateOverride}] : []),
    ], async d => {
      if (noPlate) d.noPlate = true;
      if (!d.duplicateOverride) { delete d.duplicateOverride; delete d.duplicateOverrideReason; }
      // Como los guarda el servidor: el teléfono y el DNI solo con dígitos, el modelo sin espacios de más.
      if (d.phoneCustomer) d.phoneCustomer = d.phoneCustomer.replace(/[\s()+-]/g,'');
      if (d.documentoCustomer) d.documentoCustomer = d.documentoCustomer.replace(/[\s.-]/g,'');
      if (d.modeloVehiculo) d.modeloVehiculo = d.modeloVehiculo.trim().replace(/\s+/g,' ');
      for (const key of ['phoneCustomer','documentoCustomer','modeloVehiculo','casilleroNumber','lastNameCustomer']) if (!d[key]) delete d[key];
      await commit('PLATE_ENTRY', crypto.randomUUID(), d); $('plate').value = '';
    }, { description: free() ? 'Se carga a mano. Apellido, DNI y modelo son opcionales' + (noPlate ? ', salvo el apellido: identifica al vehículo.' : '.') : 'Podés agregar el anticipo o la duración prevista desde el detalle del vehículo.' });
  }
  // El último cobro en efectivo guardado en este equipo: se muestra con el vuelto, aclarando que
  // todavía no lo confirmó el servidor (queda pendiente hasta sincronizar).
  function showCash(entry) { lastCash = entry; render(); }
  function cashBanner() {
    const box = $('offline-last-cash');
    if (!box) return;
    box.hidden = !lastCash;
    if (!lastCash) return;
    const pending = s().pending.some(op => op.registrationId === lastCash.registrationId && op.action === lastCash.action);
    box.replaceChildren(
      el('strong', 'Último cobro en efectivo · ' + (pending ? 'guardado en este equipo, pendiente de sincronizar' : 'sincronizado')),
      el('p', lastCash.plate + ' · ' + money(lastCash.total) + ' ' + lastCash.medio + (lastCash.received === undefined ? ' · sin informar con cuánto pagó' : ' · entregó ' + money(lastCash.received))),
      ...(lastCash.received === undefined ? [] : [el('p', 'Vuelto: ' + money(lastCash.received - lastCash.cash), 'offline-change')]),
      button('Ocultar', () => { lastCash = null; render(); }),
    );
  }
  function payment(v) {
    const quoteAt = now(), totals = summary(s(), v, quoteAt);
    const charges = totals.saldo > 0 || totals.refund > 0;
    const fields = [
      ...(charges ? [{ ...select('method', totals.refund ? 'Devolución del anticipo excedente' : 'Pago recibido', [...choose(totals.refund ? 'Elegí cómo devolviste' : 'Elegí cómo pagó'), ...methods, ...(!totals.refund && totals.saldo ? [['MIXED','Efectivo + transferencia'],['COURTESY','Cortesía / sin cobrar con motivo']] : [])]), required: true }] : []),
      { ...numeric('cash','Parte recibida en efectivo', Math.floor(totals.saldo / 2)), when: d => d.method === 'MIXED' },
      ...cashFields(d => !totals.refund && (d.method === 'CASH' || d.method === 'MIXED')),
      { ...text('motivo','Motivo de la cortesía', '', true), when: d => d.method === 'COURTESY' },
      { key: 'earlier', label: 'El vehículo se fue antes', type: 'checkbox', value: false },
      { key: 'salidaEn', label: 'Hora real de salida', type: 'datetime-local', value: localTime(quoteAt), required: true, when: d => d.earlier },
    ];
    show('Confirmar salida · ' + v.plate, free(v) ? [] : fields, async d => {
      const departure = d.earlier ? new Date(d.salidaEn).toISOString() : quoteAt;
      const current = summary(s(), v, departure);
      const data = free(v) ? {} : { expectedPrice: current.price, expectedCollected: current.collected, closeType: d.method === 'COURTESY' ? 'COURTESY' : current.saldo ? 'PAYMENT' : 'NO_CHARGE' };
      let cash = 0;
      if (!free(v)) {
        if (d.method === 'COURTESY') data.motivo = d.motivo;
        else if (current.saldo && d.method === 'MIXED') data.pagos = [{ metodo: 'CASH', importe: d.cash }, { metodo: 'TRANSFER', importe: current.saldo - d.cash }];
        else if (current.saldo) data.metodo = d.method;
        if (current.refund) data.refundMetodo = d.method;
        if (d.earlier) data.salidaEn = departure;
        // Con efectivo: con cuánto pagó la parte en efectivo, si se indicó (si no alcanza, no se confirma).
        cash = !current.saldo ? 0 : d.method === 'CASH' ? current.saldo : d.method === 'MIXED' ? d.cash : 0;
        const received = cash > 0 ? declaredCash(d, cash) : undefined;
        if (received !== undefined) data.efectivoRecibido = received;
      }
      const save = async () => {
        await commit('CLOSE', v.id, data, quoteAt);
        if (cash > 0) showCash({ registrationId: v.id, action: 'CLOSE', plate: v.plate, total: current.saldo, cash, received: data.efectivoRecibido, medio: data.pagos ? 'efectivo + transferencia' : 'en efectivo' });
      };
      if (d.earlier) return show('Confirmar la salida anterior', [], save, { description: 'Salida: ' + new Date(departure).toLocaleString('es-AR') + ' · Total: ' + money(current.price) + ' · A cobrar: ' + money(current.saldo) + ' · A devolver: ' + money(current.refund) + (cash && data.efectivoRecibido !== undefined ? ' · Vuelto: ' + money(data.efectivoRecibido - cash) : ''), label: 'Confirmar salida y cobro' });
      await save();
    }, { description: free(v) ? undefined : 'Total ' + money(totals.price) + ' · Anticipos ' + money(totals.collected) + ' · A cobrar ' + money(totals.saldo) + (totals.refund ? ' · A devolver ' + money(totals.refund) : '') + '. Elegí transferencia sólo si verificaste que recibiste el pago.', label: 'Guardar salida pendiente' });
  }
  function advance(v) {
    show('Anticipo · ' + v.plate, [select('mode','Importe o tarifa', [['AMOUNT','Editar total de anticipos'],['PLANNED','Cobrar duración prevista'],['DURATION','Sólo indicar duración prevista']]), numeric('amount','Total de anticipos cobrados', v.collected), { ...numeric('minutes','Duración prevista en minutos', v.expectedUptoMinutes || 60), when: d => d.mode !== 'AMOUNT' }, text('label','Nombre de la duración (opcional)', v.expectedBracketLabel || ''), select('metodo','Medio de pago o devolución', methods), text('reason','Motivo si reducís el anticipo')], async d => {
      const data = { metodo: d.metodo, adjustmentReason: d.reason };
      if (d.mode === 'PLANNED') data.chargeFullPlannedStay = true;
      else if (d.mode === 'AMOUNT') data.advancePaidAmount = d.amount;
      if (d.mode !== 'AMOUNT') Object.assign(data, { expectedUptoMinutes: d.minutes, expectedBracketLabel: d.label });
      await commit('ADVANCE', v.id, data);
    }, { description: 'Ingresá el total de anticipos que queda cobrado. Se registra sólo la diferencia; una reducción genera una devolución con motivo.' });
  }
  function discount(v, preset) {
    const at = now(), totals = summary(s(), v, at), prior = previousTariff(s(), v, at);
    show('Descuento · ' + v.plate, [numeric('monto','Importe a descontar', preset ?? Math.min(totals.saldo, prior?.amount || 0)), text('motivo','Motivo obligatorio', '', true)], d => commit('DISCOUNT', v.id, { ...d, expectedPrice: totals.price, expectedCollected: totals.collected }, at), { description: 'Saldo actual: ' + money(totals.saldo) + (prior ? '. Tarifa anterior: ' + money(prior.price) + '.' : '.'), shortcuts: [...(prior ? [['Aplicar tarifa anterior', () => discount(v, prior.amount)]] : []), ['Descontar todo el saldo', () => discount(v, totals.saldo)]] });
  }
  function detail(v) {
    const at = now(), totals = summary(s(), v, at);
    const actions = [];
    actions.push(['Registrar salida', () => payment(v)]);
    if (!free(v)) {
      actions.push(['Anticipo / duración prevista', () => advance(v)], ['Descuento', () => discount(v)]);
      if (totals.saldo > 1) actions.push(['Cobrar una parte en efectivo', () => show('Parte en efectivo', [numeric('importe','Importe cobrado', 1), ...cashFields(() => true)], async d => {
        const efectivoRecibido = declaredCash(d, d.importe);
        await commit('PARTIAL_CASH', v.id, { importe: d.importe, efectivoRecibido, expectedPrice: totals.price, expectedCollected: totals.collected }, at);
        showCash({ registrationId: v.id, action: 'PARTIAL_CASH', plate: v.plate, total: d.importe, cash: d.importe, received: efectivoRecibido, medio: 'en efectivo · resto al salir' });
      }, { description: 'El resto podrá cobrarse por transferencia al registrar la salida.' })]);
    }
    actions.push(['Corregir patente o vehículo', () => show('Corregir estadía', [...(v.entryMode === 'BARCODE' ? [] : [text('licensePlate','Patente', v.noPlate ? '' : v.plate, true)]), select('vehicleType','Tipo de vehículo', types(v.vehicleType), v.vehicleType)], d => commit('EDIT', v.id, d))]);
    if (Date.now() - Date.parse(v.entry) <= 900000) actions.push(['Corregir hora de ingreso', () => show('Ingreso cargado tarde', [{ key: 'entrada', label: 'Hora real de ingreso', type: 'datetime-local', value: localTime(v.entry), required: true }], d => commit('EDIT_ENTRY', v.id, { entrada: new Date(d.entrada).toISOString() }), { description: 'Hasta 24 horas hacia atrás. Disponible para ingresos cargados en los últimos 15 minutos.' })]);
    if (['ADMIN', 'SUPER_ADMIN'].includes(s().role) && !v.collected && !v.discount) actions.push(['Eliminar ingreso por error', () => show('Eliminar ingreso · ' + v.plate, [], () => commit('DELETE', v.id, {}), { description: free(v) ? 'Confirmá que fue una carga por error.' : 'Confirmá que fue una carga por error. No se elimina una estadía con cobros.', label: 'Confirmar eliminación' })]);
    // Gratuita: sin importes ni la aclaración «sin cobro».
    show('Estadía · ' + v.plate, [], () => payment(v), { description: 'Entrada: ' + new Date(v.entry).toLocaleString('es-AR') + ' · ' + v.vehicleType + (v.casilleroNumber ? ' · Casillero ' + v.casilleroNumber : '') + (v.lastNameCustomer ? ' · ' + v.lastNameCustomer : '') + (v.documentoCustomer ? ' · DNI ' + v.documentoCustomer : '') + (v.phoneCustomer ? ' · ' + v.phoneCustomer : '') + (v.modeloVehiculo ? ' · ' + v.modeloVehiculo : '') + (free(v) ? '' : ' · Total ' + money(totals.price) + ' · Anticipos ' + money(totals.collected) + ' · Saldo ' + money(totals.saldo) + '\n' + totals.breakdown.map(b => b.label + ': ' + money(b.amount)).join(' · ')), label: 'Continuar a la salida', shortcuts: actions.slice(1) });
  }
  function passEntry() {
    show('Registrar estadía', [text('vehiclePlateCustomer','Patente', '', true), select('vehicleType','Vehículo', types()), text('lastNameCustomer','Apellido (opcional)'), select('ticketTimeType','Duración', [['DIA','Días'],['SEMANA','Semanas'],['MES','Meses'],['SEMANA_Y_DIA','Semanas y días'],['MES_Y_DIA','Meses y días']]), { ...numeric('days','Cantidad de días',1), when:d=>['DIA','SEMANA_Y_DIA','MES_Y_DIA'].includes(d.ticketTimeType) }, { ...numeric('weeks','Cantidad de semanas',1), when:d=>['SEMANA','SEMANA_Y_DIA'].includes(d.ticketTimeType) }, { ...numeric('months','Cantidad de meses',1), when:d=>['MES','MES_Y_DIA'].includes(d.ticketTimeType) }, {key:'paid',label:'Ya recibí el pago',type:'checkbox'}, { ...select('paymentMetodo','Medio recibido',[...choose('Elegí cómo pagó'), ...methods]), required: true, when: d => !!d.paid }, ...cashFields(d => !!d.paid && d.paymentMetodo === 'CASH')], async d => {
      if (!['DIA','SEMANA_Y_DIA','MES_Y_DIA'].includes(d.ticketTimeType)) delete d.days;
      if (!['SEMANA','SEMANA_Y_DIA'].includes(d.ticketTimeType)) delete d.weeks;
      if (!['MES','MES_Y_DIA'].includes(d.ticketTimeType)) delete d.months;
      const rate = type => s().passPrices.find(p=>p.ticketTimeType===type && p.vehicleType===d.vehicleType)?.ticketTimePrice;
      const price = (d.days || 0)*(rate('DIA') || 0)+(d.weeks || 0)*(rate('SEMANA') || 0)+(d.months || 0)*(rate('MES') || 0);
      const cash = d.paid && d.paymentMetodo === 'CASH' ? price : 0;
      const received = cash ? declaredCash(d, cash) : undefined;
      clean(d); if (!d.paid) delete d.paymentMetodo; if (received !== undefined) d.efectivoRecibido = received;
      const id = crypto.randomUUID();
      show('Confirmar estadía · ' + d.vehiclePlateCustomer, [], async () => {
        await commit('PASS_ENTRY', id, d);
        if (cash) showCash({ registrationId: id, action: 'PASS_ENTRY', plate: d.vehiclePlateCustomer, total: price, cash, received, medio: 'en efectivo' });
      }, { description: 'Total: '+money(price)+' · '+(d.paid?'Pago recibido':'Queda pendiente de pago')+(cash && received !== undefined ? ' · Vuelto: '+money(received - cash) : ''), label:'Confirmar estadía pendiente' });
    });
  }
  function passDetail(p) {
    show('Estadía · '+p.vehiclePlateCustomer, [{key:'paid',label:'Pago recibido',type:'checkbox',value:!!p.paid}, { ...select('paymentMetodo','Medio de pago',[...(p.paymentMetodo==='MERCADOPAGO'?[['KEEP','Conservar pago por Mercado Pago']]:p.paid?[]:choose('Elegí cómo pagó')),...methods],p.paymentMetodo==='MERCADOPAGO'?'KEEP':p.paid ? p.paymentMetodo || 'CASH' : ''), required: true, when: d => !!d.paid }, ...cashFields(d => !p.paid && !!d.paid && d.paymentMetodo === 'CASH'), {key:'retired',label:'El vehículo se retira',type:'checkbox',value:!!p.retired}], async d=>{
      // Se cobra ahora en efectivo: con cuánto pagó, si se indicó.
      const cash = !p.paid && d.paid && d.paymentMetodo === 'CASH' ? p.price : 0;
      const received = cash ? declaredCash(d, cash) : undefined;
      clean(d); if(d.paymentMetodo==='KEEP' || !d.paid)delete d.paymentMetodo; if (received !== undefined) d.efectivoRecibido = received;
      await commit('PASS_UPDATE',p.id,d);
      if (cash) showCash({ registrationId: p.id, action: 'PASS_UPDATE', plate: p.vehiclePlateCustomer, total: p.price, cash, received, medio: 'en efectivo' });
    }, { description:'Total '+money(p.price)+' · '+p.ticketTimeType+'. Los cambios de cobro se registran como movimientos de ajuste.' });
  }
  function forgottenEntry() {
    show('Vehículo que se va sin ingreso registrado',[text('licensePlate','Patente','',true),select('vehicleType','Vehículo',types()),{key:'entrada',label:'Hora real de ingreso',type:'datetime-local',value:localTime(Date.now()-3600000),required:true}],async d=>{
      const entrada=new Date(d.entrada).toISOString(), id=crypto.randomUUID();
      if(Date.now()-Date.parse(entrada)>86400000 || Date.parse(entrada)>=Date.now()) throw new Error('Indicá un ingreso dentro de las últimas 24 horas.');
      await commit('PLATE_ENTRY',id,{licensePlate:d.licensePlate,vehicleType:d.vehicleType});
      await commit('EDIT_ENTRY',id,{entrada});
      payment(s().vehicles.find(v=>v.id===id));
    },{description:'Se guarda el ingreso con su hora real y después confirmás la salida y el cobro.'});
  }
  function mount() {
    if(mounted) return; mounted=true;
    const mode=el('select'); mode.id='entry-mode'; for(const [value,name] of [['PLATE','Por patente'],['NAME','Sin patente / por apellido'],...(s().cards?.length?[['CARD','Tarjeta / código de barras']]:[])]) {const o=el('option',name);o.value=value;mode.append(o);}
    const label=el('label','Identificación');label.htmlFor=mode.id;$('entry').prepend(label,mode);
    // Sin patente se esconde el campo y también su rótulo (quedaba «Patente» suelto).
    mode.onchange=()=>{const plate=mode.value==='PLATE';$('plate').required=plate;$('plate').hidden=!plate;const label=document.querySelector('label[for="plate"]');if(label)label.hidden=!plate;};
    $('entry').after(button('Se va sin ingreso registrado',forgottenEntry));
    const panel=el('section',undefined,'offline-extra-panel');panel.id='offline-extra'; $('receipts-section').before(panel);
    // Qué necesita internet vale para toda la pantalla: va bajo el resumen de pendientes, no arriba
    // del título de las estadías por día, semana o mes.
    const hint=el('p','','operation-hint offline-note');hint.id='offline-note';document.querySelector('.workspace-summary').after(hint);
    const lastCashBox=el('section',undefined,'offline-last-cash');lastCashBox.id='offline-last-cash';lastCashBox.hidden=true;lastCashBox.setAttribute('role','status');lastCashBox.setAttribute('aria-label','Último cobro en efectivo');hint.after(lastCashBox);
    const staysTitle=el('h2','Estadías por día, semana o mes');staysTitle.id='offline-stays-title';
    panel.append(staysTitle,button('Registrar estadía',passEntry));panel.lastChild.id='offline-new-pass';
    panel.append(el('div'));panel.lastChild.id='offline-passes';
    const pending=el('details');pending.append(el('summary','Operaciones pendientes'),button('Guardar respaldo',()=>{const blob=new Blob([JSON.stringify(s(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='respaldo-operaciones-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}),el('div'));pending.lastChild.id='offline-queue';panel.append(pending);
  }
  function render() {
    if(s()?.operationVersion!==3) return;
    mount(); $('exit').hidden=true; cashBanner();
    // La playa gratuita no tiene pagos por QR ni verificación bancaria: no se nombran.
    $('offline-note').textContent=free()?'La cámara para leer patentes y el asistente necesitan internet. El resto de las operaciones de este equipo se guardan como pendientes.':'La cámara para leer patentes, el asistente, los pagos por QR y la verificación bancaria necesitan internet. El resto de las operaciones de este equipo se guardan como pendientes.';
    const q=$('search').value.toUpperCase().replace(/[^A-Z0-9]/g,'');
    const vehicles=s().vehicles.filter(v=>!v.departed && (!q || [v.plate,v.lastNameCustomer,v.casilleroNumber,v.phoneCustomer,v.documentoCustomer].some(x=>String(x||'').toUpperCase().replace(/[^A-Z0-9]/g,'').includes(q))));
    $('rows').replaceChildren(...vehicles.map(v=>{const row=el('div',undefined,'row');row.append(el('strong',v.plate),el('p',v.vehicleType+' · '+new Date(v.entry).toLocaleString('es-AR')));const actions=el('div',undefined,'actions');actions.append(button('Ver opciones',()=>{try{detail(v);}catch(e){$('status').textContent=e.message;}}),button('Registrar salida',()=>{try{payment(v);}catch(e){$('status').textContent=e.message;}},false)); if(!free(v)&&s().receiptDelivery?.print) actions.append(button('Comprobante de entrada',()=>showReceipt((s().receipts||[]).find(r=>r.registrationId===v.id&&r.kind==='ENTRY') || {id:v.id,registrationId:v.id,kind:'ENTRY',plate:v.plate,vehicleType:v.vehicleType,entry:v.entry,occurredAt:v.entry,business:s().business,historical:true})));row.append(actions);return row;}));
    if(!vehicles.length) $('rows').textContent='No hay vehículos activos en esta búsqueda.';
    $('offline-new-pass').hidden=free();$('offline-stays-title').hidden=free();
    $('offline-passes').replaceChildren(...(s().passes||[]).filter(p=>!p.retired).map(p=>{const row=el('div',undefined,'row');row.append(el('strong',p.vehiclePlateCustomer),el('p',p.vehicleType+' · '+p.ticketTimeType+' · '+money(p.price)+' · '+(p.paid?'Pagado':'Pendiente de pago')),button('Cobro y retiro',()=>passDetail(p)));return row;}));
    $('offline-queue').replaceChildren(...s().pending.map(op=>{const row=el('div',undefined,'row');row.append(el('strong',operationLabels[op.action||op.kind]||'Operación pendiente'),el('p',new Date(op.occurredAt).toLocaleString('es-AR')+(op.error?' · '+op.error:'')));return row;}));
  }
  return {render,entry};
}
