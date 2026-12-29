export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { AvisosPlataformaPanel } from './components/avisos-plataforma-panel';

export default async function AvisosPlataformaPage({ searchParams }: { searchParams: Promise<{ empresa?: string }> }) {
  // Solo el super admin. La ruta además figura en las secciones de plataforma del middleware.
  const session = await auth();
  if ((session?.user?.role ?? '').toUpperCase() !== 'SUPER_ADMIN') redirect('/tickets');
  const { empresa } = await searchParams;
  return (
    <div className="container mx-auto max-w-7xl px-4 py-6 sm:p-8">
      <AvisosPlataformaPanel empresaInicial={empresa} />
    </div>
  );
}
