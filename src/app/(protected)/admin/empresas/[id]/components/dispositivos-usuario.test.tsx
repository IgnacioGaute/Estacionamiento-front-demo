/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';
import type { DispositivosDeUsuario } from '@/types/dispositivos.type';
import { comoEntra, DispositivosUsuario, resumenDispositivos } from './dispositivos-usuario';

jest.mock('@/actions/notificaciones/notificaciones.action', () => ({}));
const hace = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString();
const datos = (usuarioId: string, notificaciones: number, aperturas: DispositivosDeUsuario['aperturas']) => ({ usuarioId, notificaciones, aperturas });

test('dice si entra con la app, con el navegador o desde la computadora', () => {
  expect(comoEntra(undefined)).toBe('Sin datos todavía');
  // Aunque hoy haya entrado por la computadora, lo que se quiere saber es si tiene la app.
  expect(comoEntra(datos('a', 0, [{ sistema: 'computadora', instalada: false, ultimaVez: hace(0) }, { sistema: 'ios', instalada: true, ultimaVez: hace(3) }]))).toBe('App en iPhone · hace 3 días');
  expect(comoEntra(datos('a', 0, [{ sistema: 'android', instalada: false, ultimaVez: hace(1) }]))).toBe('Sin la app: navegador del Android · ayer');
  expect(comoEntra(datos('a', 0, [{ sistema: 'computadora', instalada: true, ultimaVez: hace(0) }]))).toBe('Solo desde la computadora · hoy');
});

test('las notificaciones se muestran para el administrador y no para el operador', () => {
  const { rerender } = render(<DispositivosUsuario admin datos={datos('a', 2, [])} />);
  expect(screen.getByText('Notificaciones en 2 equipos')).toBeInTheDocument();
  rerender(<DispositivosUsuario admin datos={undefined} />);
  expect(screen.getByText('Sin notificaciones')).toBeInTheDocument();
  rerender(<DispositivosUsuario admin={false} datos={undefined} />);
  expect(screen.queryByText(/otificaciones/)).not.toBeInTheDocument();
});

test('el resumen cuenta administradores con notificaciones y usuarios con la app en el celular', () => {
  const app = (sistema: 'ios' | 'computadora') => [{ sistema, instalada: true, ultimaVez: hace(0) }];
  const mapa = new Map([datos('a', 1, app('ios')), datos('b', 0, []), datos('c', 0, app('computadora'))].map((d) => [d.usuarioId, d]));
  expect(resumenDispositivos([{ id: 'a', role: 'ADMIN' }, { id: 'b', role: 'ADMIN' }, { id: 'c', role: 'USER' }], mapa))
    .toBe('1 de 2 administradores con notificaciones · 1 de 3 con la app en el celular');
});
