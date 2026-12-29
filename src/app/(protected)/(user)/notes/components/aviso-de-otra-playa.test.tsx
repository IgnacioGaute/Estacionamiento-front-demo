/** @jest-environment jsdom */
// Tocar una notificación de otra playa no cambia la elegida: puede haber un cobro a medio hacer.
import { fireEvent, render, screen } from '@testing-library/react';
import { selectPlayaAction } from '@/actions/tenancy/context.action';
import { AvisoDeOtraPlaya } from './aviso-de-otra-playa';

let busqueda = '';
jest.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(busqueda) }));
jest.mock('@/actions/tenancy/context.action', () => ({ selectPlayaAction: jest.fn(async () => ({ error: 'sin red' })) }));
jest.mock('@/components/tenant-provider', () => ({ useTenant: () => ({ playaId: 'p1', context: { playas: [{ id: 'p1', nombre: 'Mitre' }, { id: 'p2', nombre: 'Colón' }] } }) }));
jest.mock('@/lib/toast', () => ({ toast: { error: jest.fn() } }));

test('ofrece ir a la otra playa y solo cambia al tocar; la propia o una ajena no muestran nada', async () => {
  const { rerender } = render(<AvisoDeOtraPlaya />);
  for (const b of ['playa=p1', 'playa=de-otra-empresa']) { busqueda = b; rerender(<AvisoDeOtraPlaya />); expect(screen.queryByRole('status')).toBeNull(); }
  busqueda = 'playa=p2'; rerender(<AvisoDeOtraPlaya />);
  expect(screen.getByRole('status')).toHaveTextContent('El aviso que tocaste es de Colón');
  expect(selectPlayaAction).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Ir a Colón' }));
  expect(selectPlayaAction).toHaveBeenCalledWith('p2');
  expect(await screen.findByRole('button', { name: 'Ir a Colón' })).toBeEnabled();
});
