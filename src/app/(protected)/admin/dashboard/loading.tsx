import { Cargando, EsqueletoEncabezado, Hueso } from '@/components/esqueletos';

// El Panel mientras carga, con la misma forma que cuando llegan los datos: el encabezado, la fila
// de filtros, lo cobrado al lado de los autos adentro, los tres indicadores, y tus días al lado de
// cómo te pagaron. Así, al llegar, cada dato cae donde estaba su hueso. Los huesos grandes (el
// gráfico, el reloj, el calendario, la dona) van casi del tono del fondo y sin el brillo que los
// cruza: el Panel con datos es oscuro, y un bloque claro que se apaga al llegar se ve como un
// parpadeo. El reloj y la dona son aros, como los de verdad.
const TARJETA = 'flex min-w-0 flex-col gap-3 rounded-[24px] border border-border bg-card p-5 sm:p-6';
const DOS_COLUMNAS = 'grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]';
const AREA = 'bg-foreground/[0.04]';
const ARO = 'mx-auto aspect-square w-full max-w-[260px] rounded-full border-[22px] border-foreground/[0.06] bg-transparent';

function Titulo({ ancho = 'w-36' }: { ancho?: string }) {
  return <div className="space-y-2"><Hueso className={`h-3.5 ${ancho}`} /><Hueso className="h-3 w-56 max-w-full" /></div>;
}

export default function Loading() {
  return (
    <Cargando texto="Cargando el panel…" className="container mx-auto block px-4 py-4 sm:p-6">
      <EsqueletoEncabezado acciones={1} className="mb-5" />
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Hueso className="h-11 w-[34rem] max-w-full rounded-2xl" />
          <Hueso className="h-11 w-48 rounded-2xl" />
          <Hueso className="h-11 w-32 rounded-2xl" />
        </div>
        <div className={DOS_COLUMNAS}>
          <div className={TARJETA}>
            <Hueso className="h-3.5 w-40" />
            <Hueso className="h-11 w-52" />
            <Hueso className="h-3 w-72 max-w-full" />
            <Hueso shimmer={false} className={`aspect-[3/1] w-full rounded-xl ${AREA}`} />
          </div>
          <div className={TARJETA}>
            <Titulo ancho="w-28" />
            <Hueso shimmer={false} className={ARO} />
            <div className="grid grid-cols-3 gap-2">{[0, 1, 2].map((i) => <Hueso key={i} shimmer={false} className={`h-14 rounded-2xl ${AREA}`} />)}</div>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex min-w-0 flex-col gap-3.5 rounded-[24px] border border-border bg-card p-5">
              <div className="space-y-2"><Hueso className="h-3.5 w-28" /><Hueso className="h-7 w-24" /><Hueso className="h-3 w-32" /></div>
              <Hueso shimmer={false} className={`h-12 w-full rounded-lg ${AREA}`} />
            </div>
          ))}
        </div>
        <div className={DOS_COLUMNAS}>
          <div className={TARJETA}><Titulo ancho="w-24" /><Hueso shimmer={false} className={`h-44 w-full rounded-xl ${AREA}`} /></div>
          <div className={TARJETA}><Titulo ancho="w-32" /><Hueso shimmer={false} className={ARO} /></div>
        </div>
      </div>
    </Cargando>
  );
}
