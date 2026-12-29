// Lo que el super admin les escribió a las empresas (Plataforma → Avisos).
export type AvisoPlataforma = {
  id: string;
  titulo: string;
  mensaje: string;
  paraTodas: boolean;
  createdAt: string;
  empresas: { id: string; nombre: string; administradores: number; leyeron: number }[];
};
export type AvisosPlataforma = { data: AvisoPlataforma[]; meta: { totalItems: number; currentPage: number; totalPages: number } };
export type NuevoAvisoPlataforma = { id: string; titulo: string; mensaje: string; paraTodas?: boolean; empresaIds?: string[] };
export type ResultadoEnvio = { id: string; repetido: boolean; empresas: number; sinPlaya: string[] };
