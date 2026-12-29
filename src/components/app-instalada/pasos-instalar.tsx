'use client';

import type { ReactNode } from 'react';
import { MoreVertical, Share } from 'lucide-react';
import { esChromeIos } from '@/lib/dispositivo';

const Icono = ({ children }: { children: ReactNode }) => <span className="inline-flex translate-y-0.5 text-foreground [&_svg]:size-4" aria-hidden>{children}</span>;

// Los pasos para agregar el sistema a la pantalla de inicio. En el iPhone es la única forma: Apple no
// deja instalar con un botón. En Android se usan cuando el navegador no ofrece el suyo.
export function PasosInstalar({ sistema }: { sistema: 'ios' | 'android' }) {
  const pasos: ReactNode[] = sistema === 'ios'
    ? [
        esChromeIos()
          ? <>Tocá el menú <Icono><MoreVertical /></Icono> de Chrome y elegí «Compartir».</>
          : <>Tocá Compartir <Icono><Share /></Icono> en la barra de Safari (si no lo ves, está en el menú «···»).</>,
        <>Bajá y elegí «Agregar a pantalla de inicio».</>,
        <>Tocá «Agregar» y abrí el sistema desde el ícono nuevo. La primera vez te pide iniciar sesión.</>,
      ]
    : [
        <>Tocá el menú <Icono><MoreVertical /></Icono> del navegador.</>,
        <>Elegí «Instalar app» o «Agregar a pantalla principal».</>,
        <>Confirmá y abrí el sistema desde el ícono nuevo.</>,
      ];
  return (
    <ol className="space-y-2.5 text-[13px] leading-snug text-foreground">
      {pasos.map((paso, i) => (
        <li key={i} className="flex items-start gap-2.5">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-gm-surface-3 text-[12px] font-bold text-gm-yellow">{i + 1}</span>
          <span className="pt-0.5">{paso}</span>
        </li>
      ))}
    </ol>
  );
}
