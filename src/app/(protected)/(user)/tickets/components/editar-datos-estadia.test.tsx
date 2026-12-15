/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EditarDatosEstadia } from './editar-datos-estadia';
import { corregirDatosEstadiaAction } from '@/actions/tickets/corregir-datos.action';
import { getVehicleTypesAction } from '@/actions/tickets/vehicle-types.action';
import type { CloseSummary } from '@/services/tickets.service';

jest.mock('next/navigation', () => ({ usePathname: () => '/tickets' }));
jest.mock('@/actions/tickets/corregir-datos.action', () => ({ corregirDatosEstadiaAction: jest.fn() }));
jest.mock('@/actions/tickets/vehicle-types.action', () => {
  // La interfaz usa cargarTiposDeVehiculoAction ({ tipos } o { error, fallo }); se arma sobre el mock de siempre.
  const getVehicleTypesAction = jest.fn();
  return { getVehicleTypesAction, cargarTiposDeVehiculoAction: () => getVehicleTypesAction().then((tipos: unknown) => ({ tipos }), () => ({ error: 'No pudimos cargar los tipos de vehículo.', fallo: { categoria: 'servidor', transitorio: true, reintentarEnMs: null } })) };
});
const summary = (vehicleType = 'AUTO', price = 1000) => ({ registration: { id: 'reg', vehicleType, entryMode: 'PLATE', licensePlateOriginal: 'AB123CD' }, previewBracket: { price } } as unknown as CloseSummary);
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getVehicleTypesAction).mockResolvedValue([{ code: 'AUTO', name: 'Auto', enabled: true }, { code: 'CAMIONETA', name: 'Camioneta', enabled: true }]);
});

test('cambiar el tipo devuelve el cobro con la tarifa nueva', async () => {
  jest.mocked(corregirDatosEstadiaAction).mockResolvedValue({ summary: summary('CAMIONETA', 2500) });
  const onCorregido = jest.fn();
  render(<EditarDatosEstadia summary={summary()} onCorregido={onCorregido} />);
  fireEvent.click(screen.getByRole('button', { name: /Corregir patente o tipo/}));
  fireEvent.click(await screen.findByRole('radio', { name: 'Camioneta' }));
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(corregirDatosEstadiaAction).toHaveBeenCalledWith('reg', { vehicleType: 'CAMIONETA' }));
  expect(onCorregido).toHaveBeenCalledWith(expect.objectContaining({ previewBracket: { price: 2500 } }));
});

test('corregir la patente manda solo la patente y muestra el error si ya está adentro', async () => {
  jest.mocked(corregirDatosEstadiaAction).mockResolvedValue({ code: 'DUPLICATE_ACTIVE_PLATE', error: 'Esa patente ya está adentro en otra estadía.' });
  render(<EditarDatosEstadia summary={summary()} onCorregido={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: /Corregir patente o tipo/}));
  fireEvent.change(screen.getByLabelText('Patente'), { target: { value: 'ab128cd' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(corregirDatosEstadiaAction).toHaveBeenCalledWith('reg', { licensePlate: 'AB128CD' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('ya está adentro');
});

test('sin cambios no se puede guardar', async () => {
  render(<EditarDatosEstadia summary={summary()} onCorregido={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: /Corregir patente o tipo/}));
  await screen.findByRole('radio', { name: 'Auto' });
  expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
});

test('elegida desde una patente parecida: abre con la escrita y se confirma con «Corregir»', async () => {
  jest.mocked(corregirDatosEstadiaAction).mockResolvedValue({ summary: summary() });
  const onCorregido = jest.fn();
  render(<EditarDatosEstadia summary={summary()} onCorregido={onCorregido} propuesta="AB123CB" />);
  expect(screen.getByLabelText('Patente')).toHaveValue('AB123CB');
  expect(screen.getByText(/Entró como/)).toHaveTextContent('AB123CD');
  fireEvent.click(screen.getByRole('button', { name: 'Corregir' }));
  await waitFor(() => expect(corregirDatosEstadiaAction).toHaveBeenCalledWith('reg', { licensePlate: 'AB123CB' }));
  expect(onCorregido).toHaveBeenCalled();
});

test('cancelar la corrección propuesta deja la patente como entró', () => {
  render(<EditarDatosEstadia summary={summary()} onCorregido={jest.fn()} propuesta="AB123CB" />);
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(screen.getByRole('button', { name: /Corregir patente o tipo/ })).toBeInTheDocument();
  expect(corregirDatosEstadiaAction).not.toHaveBeenCalled();
});

test('con datos del cliente se corrigen los que tiene: vacío los borra y no cambia lo que se cobra', async () => {
  jest.mocked(corregirDatosEstadiaAction).mockResolvedValue({ summary: summary() });
  const conDatos = { registration: { id: 'reg', vehicleType: 'AUTO', entryMode: 'PLATE', licensePlateOriginal: 'AB123CD', lastNameCustomer: 'Perez', modeloVehiculo: 'Fiat Uno' } } as unknown as CloseSummary;
  render(<EditarDatosEstadia summary={conDatos} onCorregido={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: /Corregir patente, tipo o datos del cliente/ }));
  await screen.findByRole('radio', { name: 'Auto' });
  // Solo los que tiene: sin WhatsApp ni DNI cargados, esos campos no aparecen.
  expect(screen.getByLabelText('Apellido')).toHaveValue('Perez');
  expect(screen.getByLabelText('Modelo del vehículo')).toHaveValue('Fiat Uno');
  expect(screen.queryByLabelText('WhatsApp')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('DNI')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Apellido'), { target: { value: 'Pérez ' } });
  fireEvent.change(screen.getByLabelText('Modelo del vehículo'), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(corregirDatosEstadiaAction).toHaveBeenCalledWith('reg', { lastNameCustomer: 'Pérez', modeloVehiculo: '' }));
});

test('sin patente el apellido no puede quedar vacío', async () => {
  const sinPatente = { registration: { id: 'reg', vehicleType: 'AUTO', entryMode: 'PLATE', noPlate: true, lastNameCustomer: 'Gómez' } } as unknown as CloseSummary;
  render(<EditarDatosEstadia summary={sinPatente} onCorregido={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: /Corregir patente, tipo o datos del cliente/ }));
  await screen.findByRole('radio', { name: 'Auto' });
  fireEvent.change(screen.getByLabelText('Apellido'), { target: { value: '  ' } });
  expect(screen.getByText(/el apellido es lo que la identifica/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
});

test('si la propuesta es igual a la patente de la entrada, no abre nada', () => {
  render(<EditarDatosEstadia summary={summary()} onCorregido={jest.fn()} propuesta="AB123CD" />);
  expect(screen.queryByLabelText('Patente')).not.toBeInTheDocument();
});
