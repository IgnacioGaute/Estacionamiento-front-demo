"use client";

// El centro de la barra superior cuando entra el super admin. Ese espacio quedaba vacío: el
// selector de playa no se dibuja para una cuenta sin empresa, así que entre el logo y el avatar
// no había nada. Acá va dónde estoy parado, un buscador de toda la plataforma y su estado.

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { EmpresaConDetalle } from "@/types/tenancy.type";
import { getEmpresasAction } from "@/actions/tenancy/tenancy.action";

type Resultado = {
  tipo: "Empresa" | "Playa" | "Usuario";
  nombre: string;
  contexto: string;
  href: string;
};

const TITULOS: Record<string, string> = {
  empresas: "Empresas",
  metricas: "Métricas",
  planes: "Planes y cobros",
  avisos: "Avisos",
};

export function PlatformBar() {
  const pathname = usePathname();
  const [empresas, setEmpresas] = useState<EmpresaConDetalle[]>([]);
  const [texto, setTexto] = useState("");
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void getEmpresasAction().then((r) => setEmpresas(r.empresas ?? []));
  }, []);

  // Ctrl/Cmd + K enfoca el buscador, como en el resto de los paneles de administración.
  useEffect(() => {
    const atajo = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    const afuera = (e: MouseEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node))
        setAbierto(false);
    };
    window.addEventListener("keydown", atajo);
    document.addEventListener("mousedown", afuera);
    return () => {
      window.removeEventListener("keydown", atajo);
      document.removeEventListener("mousedown", afuera);
    };
  }, []);

  const seccion = pathname.split("/")[2] ?? "";
  const empresaActual = useMemo(() => {
    const id = pathname.split("/")[3];
    return id ? empresas.find((e) => e.id === id) : undefined;
  }, [pathname, empresas]);

  const busqueda = texto.trim().toLowerCase();
  const resultados: Resultado[] = useMemo(() => {
    if (busqueda.length < 2) return [];
    const salida: Resultado[] = [];
    for (const empresa of empresas) {
      if (empresa.nombre.toLowerCase().includes(busqueda))
        salida.push({
          tipo: "Empresa",
          nombre: empresa.nombre,
          contexto: `${empresa.playas.length} playas · ${empresa.usuarios.length} usuarios`,
          href: `/admin/empresas/${empresa.id}`,
        });
      for (const playa of empresa.playas)
        if (playa.nombre.toLowerCase().includes(busqueda))
          salida.push({
            tipo: "Playa",
            nombre: playa.nombre,
            contexto: empresa.nombre,
            href: `/admin/empresas/${empresa.id}`,
          });
      for (const usuario of empresa.usuarios)
        if (
          `${usuario.firstName} ${usuario.lastName} ${usuario.email} ${usuario.username}`
            .toLowerCase()
            .includes(busqueda)
        )
          salida.push({
            tipo: "Usuario",
            nombre: `${usuario.firstName} ${usuario.lastName}`,
            contexto: `${usuario.role === "ADMIN" ? "Admin" : "Operador"} · ${empresa.nombre}`,
            href: `/admin/empresas/${empresa.id}`,
          });
    }
    return salida.slice(0, 8);
  }, [busqueda, empresas]);

  const activas = empresas.filter((e) => e.estado === "ACTIVA");
  const suspendidas = empresas.length - activas.length;
  // Empresas activas que todavía no pueden operar porque no tienen ninguna playa.
  const sinPlayas = activas.filter((e) => !e.playas.length).length;

  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <nav
        aria-label="Ubicación"
        className="hidden shrink-0 items-center gap-1.5 text-sm text-muted-foreground lg:flex"
      >
        <Link href="/admin/empresas" className="hover:text-foreground">
          Plataforma
        </Link>
        {TITULOS[seccion] && (
          <>
            <span className="text-muted-foreground/50">/</span>
            <Link
              href={`/admin/${seccion}`}
              className={
                empresaActual ? "hover:text-foreground" : "font-semibold text-foreground"
              }
            >
              {TITULOS[seccion]}
            </Link>
          </>
        )}
        {empresaActual && (
          <>
            <span className="text-muted-foreground/50">/</span>
            <span className="max-w-[220px] truncate font-semibold text-foreground">
              {empresaActual.nombre}
            </span>
          </>
        )}
      </nav>

      <div ref={caja} className="relative min-w-0 flex-1 md:min-w-[260px] md:max-w-md">
        <label className="flex h-11 items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.04] px-3 transition-colors focus-within:border-gm-yellow/50 focus-within:bg-white/[0.06] sm:h-10">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <span className="sr-only">Buscar en la plataforma</span>
          <input
            ref={input}
            type="text"
            value={texto}
            placeholder="Buscar empresa, playa o usuario"
            onChange={(e) => {
              setTexto(e.target.value);
              setAbierto(true);
            }}
            onFocus={() => setAbierto(true)}
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <kbd className="hidden shrink-0 rounded-md border border-white/[0.08] px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground lg:block">
            Ctrl K
          </kbd>
        </label>
        {abierto && busqueda.length >= 2 && (
          <div className="absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-2xl border border-white/[0.07] bg-gm-hondo/95 p-1.5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl">
            {!resultados.length && (
              <p className="p-4 text-sm text-muted-foreground">
                Nada coincide con «{texto}».
              </p>
            )}
            {resultados.map((r) => (
              <Link
                key={`${r.tipo}-${r.nombre}-${r.href}`}
                href={r.href}
                onClick={() => {
                  setAbierto(false);
                  setTexto("");
                }}
                className="flex items-center gap-3 rounded-lg p-2.5 hover:bg-white/[0.06]"
              >
                <span
                  className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-bold tracking-wide ${
                    r.tipo === "Empresa"
                      ? "bg-gm-yellow/15 text-gm-yellow"
                      : r.tipo === "Playa"
                        ? "bg-gm-ok/15 text-gm-ok"
                        : "bg-indigo-400/15 text-indigo-300"
                  }`}
                >
                  {r.tipo.toUpperCase()}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm">
                  {r.nombre}
                </span>
                <span className="hidden shrink-0 text-xs text-muted-foreground sm:block">
                  {r.contexto}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <Link
        href="/admin/empresas"
        aria-label="Estado de la plataforma"
        className="ml-auto hidden h-9 shrink-0 items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.04] px-3 text-[13px] text-gm-texto-2 transition-colors hover:bg-white/[0.07] hover:text-foreground xl:flex"
      >
        <span className="flex items-center gap-1.5">
          <span className="size-[7px] rounded-full bg-gm-ok" aria-hidden />
          {activas.length} activas
        </span>
        {suspendidas > 0 && (
          <>
            <span aria-hidden className="text-gm-line-strong">·</span>
            <span className="flex items-center gap-1.5">
              <span className="size-[7px] rounded-full bg-gm-aviso" aria-hidden />
              {suspendidas} suspendida{suspendidas === 1 ? "" : "s"}
            </span>
          </>
        )}
        {sinPlayas > 0 && (
          <>
            <span aria-hidden className="text-gm-line-strong">·</span>
            <span className="flex items-center gap-1.5">
              <span className="size-[7px] rounded-full bg-gm-texto-tenue" aria-hidden />
              {sinPlayas} sin playas
            </span>
          </>
        )}
      </Link>

      {/* Abre el alta en la pantalla de empresas, desde cualquier lugar de la plataforma. */}
      <Link
        href="/admin/empresas?nueva=1"
        data-tour="empresas-crear"
        aria-label="Nueva empresa"
        className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-gm-yellow px-2.5 text-sm font-bold text-gm-ink transition-colors hover:bg-gm-yellow-deep max-sm:w-11 sm:h-10 sm:px-4"
      >
        <Plus className="size-4" strokeWidth={2.5} />
        <span className="hidden sm:inline">Nueva empresa</span>
      </Link>
    </div>
  );
}
