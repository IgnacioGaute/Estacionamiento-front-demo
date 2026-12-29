'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Megaphone, Search, Send } from 'lucide-react';
import { getEmpresasAction } from '@/actions/tenancy/tenancy.action';
import { enviarAvisoPlataformaAction, listarAvisosPlataformaAction } from '@/actions/tenancy/avisos-plataforma.action';
import { ConfirmActionDialog } from '@/components/confirm-action-dialog';
import { Tarjeta } from '@/components/plataforma/mono';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import type { AvisosPlataforma } from '@/types/aviso-plataforma.type';
import type { EmpresaConDetalle } from '@/types/tenancy.type';

const TITULO_MAX = 80, MENSAJE_MAX = 1000;
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const cuando = new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
const opcion = (activa: boolean) => cn('min-h-10 flex-1 rounded-lg px-3 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gm-yellow',
  activa ? 'bg-gm-yellow text-gm-ink' : 'text-muted-foreground hover:text-foreground');

// Escribirles a las empresas desde la plataforma: el aviso queda en Avisos de sus playas (lo ven sus
// administradores, no los operadores) y les llega como notificación a quienes las activaron.
export function AvisosPlataformaPanel({ empresaInicial }: { empresaInicial?: string }) {
  const [empresas, setEmpresas] = useState<EmpresaConDetalle[] | null>(null);
  const [enviados, setEnviados] = useState<AvisosPlataforma | null>(null);
  const [errorEmpresas, setErrorEmpresas] = useState('');
  const [errorEnviados, setErrorEnviados] = useState('');
  const [pagina, setPagina] = useState(1);
  const [todas, setTodas] = useState(false);
  const [elegidas, setElegidas] = useState<Set<string>>(() => new Set(empresaInicial ? [empresaInicial] : []));
  const [busqueda, setBusqueda] = useState('');
  const [titulo, setTitulo] = useState('');
  const [mensaje, setMensaje] = useState('');
  // El mismo identificador mientras no se confirme el envío: reintentar no lo manda dos veces.
  const id = useRef<string | null>(null);

  const cargarEnviados = async (p: number) => {
    const r = await listarAvisosPlataformaAction(p);
    if (r.avisos) { setEnviados(r.avisos); setErrorEnviados(''); } else setErrorEnviados(r.error ?? '');
  };
  useEffect(() => {
    void getEmpresasAction().then((r) => { setEmpresas(r.empresas ?? []); setErrorEmpresas(r.error ?? ''); });
  }, []);
  useEffect(() => { void cargarEnviados(pagina); }, [pagina]);

  // Una empresa dada de baja no entra al sistema.
  const disponibles = useMemo(() => (empresas ?? []).filter((e) => e.estado !== 'BAJA').sort((a, b) => a.nombre.localeCompare(b.nombre)), [empresas]);
  const texto = busqueda.trim().toLowerCase();
  const visibles = disponibles.filter((e) => !texto || e.nombre.toLowerCase().includes(texto) || e.playas.some((p) => p.nombre.toLowerCase().includes(texto)));
  const destino = todas ? disponibles : disponibles.filter((e) => elegidas.has(e.id));
  const administradores = destino.reduce((n, e) => n + e.usuarios.filter((u) => u.role === 'ADMIN').length, 0);
  const listo = destino.length > 0 && !!titulo.trim() && !!mensaje.trim();

  const alternar = (empresa: string) => setElegidas((s) => { const n = new Set(s); if (!n.delete(empresa)) n.add(empresa); return n; });
  async function enviar() {
    id.current ??= crypto.randomUUID();
    const r = await enviarAvisoPlataformaAction({ id: id.current, titulo: titulo.trim(), mensaje: mensaje.trim(), ...(todas ? { paraTodas: true } : { empresaIds: destino.map((e) => e.id) }) });
    if (!r.resultado) { toast.error(r.error ?? 'No se pudo enviar el aviso.'); return false; }
    const { sinPlaya, repetido, empresas: n } = r.resultado;
    toast.success(repetido ? 'El aviso ya se había enviado.' : `Aviso enviado a ${plural(n, 'empresa', 'empresas')}.`,
      sinPlaya.length ? { description: `No tienen playa donde recibirlo: ${sinPlaya.join(', ')}.` } : undefined);
    id.current = null;
    setTitulo(''); setMensaje(''); setElegidas(new Set()); setTodas(false);
    if (pagina === 1) await cargarEnviados(1); else setPagina(1);
    return true;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="m-0 text-2xl font-semibold leading-tight tracking-[-0.02em]">Avisos</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">Escribiles a los administradores de cada empresa. Queda en sus Avisos y les llega como notificación si las activaron.</p>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Tarjeta className="gap-5">
          <h2 className="text-[15px] font-semibold">Nuevo aviso</h2>
          <fieldset className="space-y-2.5">
            <legend className="mb-2 text-[13px] font-medium">Para</legend>
            <div className="flex gap-1 rounded-xl border border-border bg-background p-1">
              <button type="button" aria-pressed={!todas} onClick={() => setTodas(false)} className={opcion(!todas)}>Elegir empresas</button>
              <button type="button" aria-pressed={todas} onClick={() => setTodas(true)} className={opcion(todas)}>Todas</button>
            </div>
            {errorEmpresas && <p role="alert" className="text-[13px] text-gm-peligro">{errorEmpresas}</p>}
            {!todas && <>
              <label className="relative block">
                <span className="sr-only">Buscar una empresa</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar empresa o playa" className="pl-9" />
              </label>
              <ul className="max-h-56 overflow-y-auto rounded-xl border border-border">
                {visibles.map((e) => (
                  <li key={e.id} className="border-b border-border last:border-b-0">
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 text-[14px] transition-colors hover:bg-gm-surface-2">
                      <Checkbox checked={elegidas.has(e.id)} onCheckedChange={() => alternar(e.id)} aria-label={e.nombre} />
                      <span className="min-w-0 flex-1 truncate">{e.nombre}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{e.estado === 'SUSPENDIDA' ? 'Suspendida' : e.playas.length ? plural(e.playas.length, 'playa', 'playas') : 'Sin playas'}</span>
                    </label>
                  </li>
                ))}
                {empresas && !visibles.length && <li className="p-4 text-[13px] text-muted-foreground">Ninguna empresa coincide.</li>}
                {!empresas && <li className="p-4 text-[13px] text-muted-foreground">Cargando empresas…</li>}
              </ul>
            </>}
            <p className="text-[13px] text-muted-foreground" aria-live="polite">
              {destino.length ? `${plural(destino.length, 'empresa', 'empresas')} · ${plural(administradores, 'administrador', 'administradores')}` : 'Todavía no elegiste ninguna.'}
            </p>
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor="aviso-titulo">Título</Label>
            <Input id="aviso-titulo" value={titulo} maxLength={TITULO_MAX} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej.: Mantenimiento del sábado" />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor="aviso-mensaje">Mensaje</Label>
              <span className="text-xs tabular-nums text-muted-foreground">{mensaje.length}/{MENSAJE_MAX}</span>
            </div>
            <Textarea id="aviso-mensaje" value={mensaje} maxLength={MENSAJE_MAX} rows={5} onChange={(e) => setMensaje(e.target.value)} />
          </div>
          <ConfirmActionDialog
            trigger={<Button type="button" className="h-11 w-full" disabled={!listo}><Send />Enviar aviso</Button>}
            icon={Megaphone}
            tone="info"
            title="Enviar aviso"
            description={`A ${plural(destino.length, 'empresa', 'empresas')} (${plural(administradores, 'administrador', 'administradores')}).`}
            actionLabel="Enviar"
            onConfirm={enviar}
          >
            <p className="font-semibold text-foreground">{titulo.trim()}</p>
            <p className="mt-1 max-h-48 overflow-y-auto whitespace-pre-wrap break-words">{mensaje.trim()}</p>
            <p className="mt-3 text-[13px]">Una vez enviado no se puede editar ni borrar.</p>
          </ConfirmActionDialog>
        </Tarjeta>

        <Tarjeta className="gap-1">
          <h2 className="text-[15px] font-semibold">Enviados</h2>
          {errorEnviados && <p role="alert" className="mt-2 text-[13px] text-gm-peligro">{errorEnviados}</p>}
          {!enviados && !errorEnviados && <p className="py-6 text-[13px] text-muted-foreground">Cargando…</p>}
          {enviados && !enviados.data.length && <p className="py-6 text-[13px] text-muted-foreground">Todavía no enviaste avisos. Acá vas a ver quién los leyó.</p>}
          <ul>
            {enviados?.data.map((a) => {
              const total = a.empresas.reduce((n, e) => n + e.administradores, 0);
              const leyeron = a.empresas.reduce((n, e) => n + e.leyeron, 0);
              return (
                <li key={a.id} className="border-t border-border py-4 first:border-t-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="min-w-0 break-words text-[14px] font-semibold">{a.titulo}</h3>
                    <time dateTime={a.createdAt} className="shrink-0 font-mono text-xs text-muted-foreground">{cuando.format(new Date(a.createdAt))}</time>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-gm-texto-2">{a.mensaje}</p>
                  <details className="group mt-2 text-[13px]">
                    <summary className="w-fit cursor-pointer text-muted-foreground hover:text-foreground">
                      {a.paraTodas ? 'Todas' : plural(a.empresas.length, 'empresa', 'empresas')} · {total && leyeron === total ? 'lo leyeron todos' : `lo leyeron ${leyeron} de ${total}`}
                    </summary>
                    <ul className="mt-2 space-y-1">
                      {a.empresas.map((e) => (
                        <li key={e.id} className="flex justify-between gap-3">
                          <span className="min-w-0 truncate">{e.nombre}</span>
                          <span className={cn('shrink-0', e.administradores && e.leyeron === e.administradores ? 'text-gm-ok' : 'text-muted-foreground')}>
                            {!e.administradores ? 'Sin administradores' : e.leyeron === e.administradores ? 'Leído' : e.leyeron ? `${e.leyeron} de ${e.administradores}` : 'Sin leer'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              );
            })}
          </ul>
          {enviados && enviados.meta.totalPages > 1 && (
            <div className="flex items-center justify-between gap-3 border-t border-border pt-3 text-[13px] text-muted-foreground">
              <Button type="button" variant="outline" size="sm" disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)}>Más nuevos</Button>
              <span>{pagina} de {enviados.meta.totalPages}</span>
              <Button type="button" variant="outline" size="sm" disabled={pagina >= enviados.meta.totalPages} onClick={() => setPagina((p) => p + 1)}>Anteriores</Button>
            </div>
          )}
        </Tarjeta>
      </div>
    </div>
  );
}
