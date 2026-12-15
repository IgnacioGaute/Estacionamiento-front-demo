/** @jest-environment jsdom */
import { act, fireEvent, render, screen } from '@testing-library/react';
import ScannerButton from './scanner-button';

jest.mock('@/components/tenant-provider', () => ({ useTenant: () => ({ playaId: 'playa' }) }));
jest.mock('next-auth/react', () => ({ useSession: () => ({ data: { token: 'test' } }) }));
jest.mock('@/services/scanner.service', () => ({ startScanner: jest.fn() }));
jest.mock('@/services/customers.service', () => ({ getCustomerById: jest.fn() }));
jest.mock('@/actions/receipts/create-receipt.action', () => ({ historialReceiptsAction: jest.fn() }));
jest.mock('@/components/parking-receipt-delivery', () => ({ ParkingReceiptDelivery: () => null }));
jest.mock('../tickets/components/close-ticket-panel', () => ({ CloseTicketPanel: () => null }));
jest.mock('./open-scanner-dialog', () => ({ OpenScannerDialog: () => null }));
jest.mock('@/lib/toast', () => ({ toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn() } }));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

function montar() {
  render(<><ScannerButton hideControls isDialogOpen={false} /><button type="button">Ver movimientos</button></>);
  return { lector: screen.getByLabelText('Lector de tickets'), boton: screen.getByRole('button', { name: 'Ver movimientos' }) };
}

test('el campo del lector queda fuera del orden de Tab y tiene nombre', () => {
  const { lector } = montar();
  expect(lector).toHaveAttribute('tabindex', '-1');
  expect(lector).not.toHaveAttribute('aria-hidden');
});

test('Tab, flechas, Escape y el espacio no devuelven el foco al lector', () => {
  const { lector, boton } = montar();
  for (const key of ['Tab', 'ArrowDown', 'Escape', ' ', 'Shift']) {
    boton.focus();
    fireEvent.keyDown(boton, { key });
    act(() => { jest.advanceTimersByTime(200); });
    expect(document.activeElement).toBe(boton);
    fireEvent.keyUp(boton, { key });
  }
  expect(document.activeElement).not.toBe(lector);
});

test('un carácter tipeado fuera de un campo es una lectura: el foco vuelve al lector', () => {
  const { lector, boton } = montar();
  boton.focus();
  fireEvent.keyDown(boton, { key: '7' });
  act(() => { jest.advanceTimersByTime(200); });
  expect(document.activeElement).toBe(lector);
});
