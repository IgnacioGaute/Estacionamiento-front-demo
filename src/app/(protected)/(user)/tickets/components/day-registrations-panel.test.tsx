/** @jest-environment jsdom */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { DayRegistrationsPanel } from './day-registrations-panel';
import type { TicketRegistrationForDay } from '@/types/ticket-registration-for-day.type';

jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh: jest.fn() }), usePathname: () => '/tickets' }));
jest.mock('@/actions/tickets/retire-overdue-registrations.action', () => ({ retireOverdueRegistrationsAction: jest.fn() }));
// La lista con desplazamiento usa IntersectionObserver, que jsdom no tiene: acá alcanza con sus hijos.
jest.mock('@/components/animated-scroll-list', () => ({
  AnimatedScrollList: ({ children, label }: { children: React.ReactNode; label: string }) => <div role="list" aria-label={label}>{children}</div>,
}));

const ahora = new Date('2026-12-15T15:00:00-03:00').getTime();
const pase = (id: string, desde: string, extra: Partial<TicketRegistrationForDay> = {}) => ({
  id, ticketTimeType: 'DIA', days: 1, desde, createdAt: desde, vehicleType: 'AUTO', vehiclePlateCustomer: null, lastNameCustomer: null,
  paid: true, price: 8000, retired: false, ...extra,
}) as unknown as TicketRegistrationForDay;

const vencido = pase('v', '2026-12-13T09:00:00-03:00', { vehiclePlateCustomer: 'AA111AA', paid: false });
const vigente = pase('a', '2026-12-15T08:47:00-03:00', { vehiclePlateCustomer: 'BB222BB', lastNameCustomer: 'Gómez' });
const isOverdue = (r: TicketRegistrationForDay) => r.id === 'v';

test('como «Por hora»: buscador, primero los vencidos y cada fila con hasta cuándo y si está pagado', () => {
  const onSelect = jest.fn();
  render(<DayRegistrationsPanel active={[vigente, vencido]} overdue={[vencido]} isOverdue={isOverdue} onSelect={onSelect} ahora={ahora} />);
  expect(screen.getByLabelText('Buscar abono por patente o apellido')).toBeInTheDocument();
  const [primero, segundo] = screen.getAllByRole('region');
  expect(primero).toHaveAccessibleName('Vencidos');
  expect(segundo).toHaveAccessibleName('Vigentes');
  expect(within(primero).getByRole('button', { name: /AA111AA/ })).toHaveTextContent(/Venció ayer 09:00.*Debe/);
  expect(within(segundo).getByRole('button', { name: /BB222BB/ })).toHaveTextContent(/Hasta mañana 08:47.*Día · Gómez · Pagado/);
  // El de los vencidos ofrece sacarlos de la lista; el de los vigentes, no.
  expect(within(primero).getByRole('button', { name: /Eliminar vencidos/ })).toBeInTheDocument();
  expect(within(segundo).queryByRole('button', { name: /Eliminar vencidos/ })).not.toBeInTheDocument();
  fireEvent.click(within(segundo).getByRole('button', { name: /BB222BB/ }));
  expect(onSelect).toHaveBeenCalledWith('a');
});

test('la búsqueda filtra por patente o apellido, sin tildes', () => {
  render(<DayRegistrationsPanel active={[vigente, vencido]} overdue={[vencido]} isOverdue={isOverdue} onSelect={jest.fn()} ahora={ahora} />);
  fireEvent.change(screen.getByLabelText('Buscar abono por patente o apellido'), { target: { value: 'gomez' } });
  expect(screen.getAllByRole('region')).toHaveLength(1);
  expect(screen.getByRole('button', { name: /BB222BB/ })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Buscar abono por patente o apellido'), { target: { value: 'ZZZ' } });
  expect(screen.getByText('No hay abonos que coincidan con la búsqueda.')).toBeInTheDocument();
});

test('sin abonos lo dice como las demás listas, sin buscador', () => {
  render(<DayRegistrationsPanel active={[]} overdue={[]} isOverdue={isOverdue} onSelect={jest.fn()} ahora={ahora} />);
  expect(screen.getByText('No hay abonos por día/semana/mes activos.')).toBeInTheDocument();
  expect(screen.queryByLabelText('Buscar abono por patente o apellido')).not.toBeInTheDocument();
});
