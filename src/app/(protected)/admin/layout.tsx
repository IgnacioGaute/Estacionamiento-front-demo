import { AdminNavbarSidebar } from "@/components/navegation/admin-navbar-sidebar";
import { AppNavbar } from "@/components/navegation/app-navbar";
import { UserNavbarSidebar } from "@/components/navegation/user-navbar-sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { TransicionPaneles } from "@/components/transicion-paneles";
import { cookies } from "next/headers";
import { llevarAConfiguracionInicial } from "@/lib/configuracion-inicial.server";
import "./mobile.css";


export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await llevarAConfiguracionInicial();
  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get("sidebar:state")?.value === "true";

  return (
    // Plegada, la barra lateral deja botones de 44 px (el ancho de íconos por defecto los achica a 32).
    <SidebarProvider defaultOpen={defaultOpen} style={{ "--sidebar-width-icon": "3.5rem" } as React.CSSProperties}>
      <AppNavbar adminSidebar={<AdminNavbarSidebar/>} userSidebar={<UserNavbarSidebar/>}>
      <div className="admin-mobile flex min-w-0 flex-col flex-1 h-full">
          {/* Cada página admin ya trae su propio "container mx-auto px-4 ..." — sin padding acá
              para no duplicarlo (en mobile sumaba ~80px de aire perdido a cada lado). */}
          {/* data-transiciones: al pasar de una pantalla a otra, los paneles de adentro viajan y se
              acomodan en lugar de desaparecer (components/transicion-paneles). */}
          <main data-transiciones className="min-w-0 flex-1">{children}</main>
          <TransicionPaneles />
        </div>
      </AppNavbar>
    </SidebarProvider>
  );
}
