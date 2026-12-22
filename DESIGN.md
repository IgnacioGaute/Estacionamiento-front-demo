---
name: Estacionamiento (Garage Mitre)
description: Sistema de la cochera para operadores y administradores; cartel retro de garage sobre negro cálido.
colors:
  background: "#12100D"
  foreground: "#F2EDE3"
  popover: "#1A1814"
  signal-yellow: "#F5C219"
  signal-yellow-deep: "#E6A40A"
  signal-orange: "#E64D1E"
  signal-orange-deep: "#B83A14"
  ink: "#201204"
  muted: "#1F1D19"
  surface-2: "#22201B"
  surface-3: "#28251F"
  line: "#2F2A23"
  line-strong: "#463F35"
  muted-foreground: "#A59B8D"
  texto-2: "#D9D1C4"
  texto-tenue: "#877C6E"
  destructive: "#E65437"
  peligro: "#F08875"
  aviso: "#F0724C"
  atencion: "#F0A338"
  ok: "#3DD68C"
  falta: "#FF4D3D"
  hondo: "#0C0B09"
  medio-mp: "#3ABFF8"
  medio-transfer: "#A689FA"
typography:
  display:
    fontFamily: "Oswald, system-ui, sans-serif"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "0.04em"
  headline:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "32px"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "\"ss01\", \"cv11\""
  label:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0.12em"
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "13px"
    fontWeight: 700
    lineHeight: 1.3
    fontFeature: "\"tnum\""
rounded:
  plate: "4px"
  sm: "4px"
  md: "6px"
  lg: "8px"
  control: "16px"
  card: "22px"
  panel: "24px"
  dock: "28px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.signal-yellow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    height: "36px"
    padding: "8px 16px"
  button-primary-hover:
    backgroundColor: "{colors.signal-yellow-deep}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    height: "36px"
  button-ghost:
    textColor: "{colors.muted-foreground}"
    rounded: "{rounded.lg}"
  dialog-primary-action:
    backgroundColor: "{colors.signal-yellow}"
    textColor: "{colors.ink}"
    typography: "{typography.display}"
    rounded: "{rounded.control}"
    height: "58px"
  dialog-primary-action-disabled:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.muted-foreground}"
  input-field:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.control}"
    height: "48px"
  card:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.card}"
    padding: "16px"
---

# Design System: Estacionamiento (Garage Mitre)

## Overview

**Creative North Star: "Cartel retro de garage"**

Es la identidad vigente, definida en `src/app/globals.css` y descrita acá tal como está: amarillo y
naranja de señalización sobre un negro cálido, «manchado de aceite». El tema es oscuro siempre (no
hay modo claro en la app; la landing tiene su propia paleta). Lo que se toca es amarillo; lo que avisa
es naranja; los límites llevan el rayado de cinta de precaución.

La app es de operación (modo Operate): el operador la usa con el celular, de pie y con una mano, en la
entrada y la salida de la playa; el administrador la usa en la computadora. Por eso la expresión vive
en detalles precisos (la patente con su franja azul, las hebras de carbono en las tarjetas, la cinta
en el borde de los diálogos, los títulos de Oswald en mayúsculas) y no en decoración: cada pantalla
se lee de un vistazo y las acciones principales son grandes.

**Key Characteristics:**
- Tema oscuro fijo, negro cálido con bordes tostados; sin grises fríos.
- Amarillo de señalización para la acción principal; naranja y rojo para avisos y faltantes.
- Oswald en mayúsculas para títulos de acción; Archivo para el texto; JetBrains Mono para patentes, horas e importes.
- Superficies planas que se separan por tono y borde; sombras solo en lo que flota.
- Cinta de precaución (rayado amarillo y negro) arriba de cada diálogo.

## Colors

Una paleta de señalización vial sobre negro cálido, con cuatro pasos de texto y colores de estado que
pasan AA en texto chico sobre las superficies.

### Primary
- **Amarillo de señalización** (#F5C219, `--gm-yellow`, también `--primary` y `--ring`): la acción
  principal, el anillo de foco, la tarjeta «Adentro ahora», los chips activos.
- **Amarillo hondo** (#E6A40A, `--gm-yellow-deep`): el hover del amarillo.
- **Tinta** (#201204, `--gm-ink`): el texto sobre amarillo.

### Secondary
- **Naranja de señalización** (#E64D1E, `--gm-orange`): la variante naranja del botón y la luz de la escena de carga; (#B83A14) su hover.

### Neutral
- **Fondo** (#12100D, `--background`, `--card`, `--gm-surface`): fondo y tarjetas, del mismo negro.
- **Popover** (#1A1814): menús y paneles flotantes.
- **Superficie 2 y 3** (#22201B, #28251F): campos, filas destacadas, botones deshabilitados.
- **Línea y línea fuerte** (#2F2A23, #463F35): bordes de tarjetas y de campos.
- **Hondo** (#0C0B09): barra lateral, barra del celular y login, más oscuros que el fondo.
- **Texto en cuatro pasos:** foreground (#F2EDE3), texto-2 (#D9D1C4), muted-foreground (#A59B8D) y
  texto-tenue (#877C6E, lo más apagado que llega a 4,5:1 sobre el fondo).

### Estados
- **Aviso** (#F0724C): algo para revisar. **Atención** (#F0A338): pendiente sin urgencia.
- **Ok** (#3DD68C): confirmado o al día. **Peligro** (#F08875): texto de borrar o de error.
- **Destructive** (#E65437): fondos y bordes de peligro (no como texto chico).
- **Falta** (#FF4D3D): lo que falta para confirmar, bajo el botón principal.
- **Medios de pago:** efectivo usa Ok; QR (#3ABFF8); transferencia (#A689FA).

### Named Rules
**The Amarillo Es Acción Rule.** El amarillo marca lo que se toca o lo que está elegido; no se usa
como decoración ni para avisos.

**The Cuatro Pasos Rule.** El texto usa solo foreground, texto-2, muted-foreground y texto-tenue; nada
más apagado que texto-tenue, que es el límite de 4,5:1.

## Typography

**Display:** Oswald (variable 400–700), en mayúsculas con tracking abierto: títulos de diálogo y de
acción («REGISTRAR ENTRADA»). **Body:** Archivo (400–800) con las alternativas `ss01` y `cv11`.
**Mono:** JetBrains Mono (400–600) con números tabulares, para patentes, horas, importes y códigos.
Las tres viven en el repo (`src/fonts`) y se cargan con `next/font/local`.

### Hierarchy
- **Cifra grande** (Oswald 700, 96px, line-height 0.84): el total de «Adentro ahora».
- **Headline** (Archivo 700, 32px; 40px desde sm, tracking -0.025em): el título de la pantalla.
- **Display** (Oswald 600, 16–22px, tracking 0.03–0.05em, mayúsculas): títulos de diálogo y botones de acción.
- **Title** (Archivo 600, 15px): títulos de filas y tarjetas.
- **Body** (Archivo 400, 14px; 13px secundario): texto corrido y descripciones.
- **Label** (Archivo 700, 11px, mayúsculas, tracking 0.12–0.16em): etiquetas de sección y de campo.
- **Mono** (JetBrains Mono 700, 13–26px): patentes, permanencias, horas e importes.

## Layout

Contenedor centrado con `px-4` en el celular y `p-6` desde sm; las secciones se separan con 16px
(`gap-4`) y los grupos internos con 8–12px. Puntos de corte de Tailwind (sm 640, md 768, lg 1024,
xl 1280) y una variante propia `short:` (alto máximo 720px) que compacta los diálogos en celulares
bajos. En el celular, la operación lleva una barra fija abajo (Entrada · Escanear · Salida) y los
diálogos son hojas apoyadas abajo; en la computadora, el mostrador a la izquierda y el tablero de la
playa por tramos a la derecha.

## Elevation & Depth

Plana con capas tonales: las superficies se separan por tono (fondo, superficie 2, superficie 3) y
por bordes cálidos. Las tarjetas llevan «hebras» (líneas diagonales finas que se desvanecen hacia
abajo) en vez de un gris más claro. Las sombras quedan para lo que flota, y los botones y la patente
tienen un relieve interno abajo, como piezas físicas.

**La administración es de vidrio** (pedido del dueño, 2026-12-22). Dentro del `<main data-transiciones>`
del admin, las tarjetas, tablas y paneles (los mismos contenedores que llevan hebras) son
semitransparentes sobre un fondo ambiental hecho solo con los colores del sistema: un resplandor del
amarillo de señalización arriba a la derecha, uno naranja abajo a la izquierda y un cálido neutro, muy
tenues. El panel lleva desenfoque de 16px, borde fino al 8,5% del texto, un reflejo discreto arriba en
lugar de las hebras y una sombra suave; un panel dentro de otro no vuelve a desenfocar. Solo el fondo
es transparente: el texto y los datos quedan nítidos. Las tablas llevan el encabezado translúcido,
separadores al 7% y la fila resaltada al pasar el mouse. Con «reducir transparencia» o sin soporte de
desenfoque, el panel vuelve a ser casi opaco. Los tokens están en `globals.css` (`--gm-vidrio-*`). La
operación (fuera del admin) sigue plana, con hebras. No usar los violetas, turquesas ni rosas de la
referencia.

**Shadow Vocabulary:**
- Diálogo: `0 30px 80px -12px rgba(0,0,0,0.7)`; hoja del celular `0 -20px 60px -12px rgba(0,0,0,0.6)`.
- Barra del celular: `0 18px 40px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.04)`.
- Tarjeta amarilla «Adentro ahora»: `0 18px 40px -16px rgba(0,0,0,0.7)`.
- Relieve de botón: `inset 0 -2px 0 rgba(0,0,0,0.18)`.
- Panel de vidrio (admin): `inset 0 1px 0 hsl(38 40% 95% / 0.07), 0 1px 2px rgb(0 0 0 / 0.35), 0 22px 44px -24px rgb(0 0 0 / 0.8)`.

## Shapes

Curvas generosas en lo grande y ajustadas en lo chico: tarjetas de 22px, paneles del panel 24px,
la barra del celular 28px, campos y botones de diálogo 16px, botones comunes 8px (`--radius`),
chips y segmentados redondos. La patente tiene 4px y borde negro. Los diálogos llevan arriba la cinta
de precaución (5–6px de rayado amarillo y tinta a 45°).

## Components

**Botón principal.** Amarillo con texto tinta y relieve interno; 36px de alto (44px en el celular), radio 8px; hover amarillo hondo; foco con anillo amarillo; deshabilitado al 50%. Variantes: naranja, outline, secondary, ghost y link amarillo.

**Botón principal de diálogo.** Ancho completo en el celular, 58px de alto, radio 16px: la acción en Oswald y debajo, en mono, sobre qué (patente, importe) o lo que falta en rojo con un punto que palpita. Deshabilitado en superficie 3.

**Campo de patente.** Superficie 2, borde de 2px en línea fuerte, radio 16px, 60px de alto, texto mono grande en mayúsculas; foco con borde amarillo y halo suave.

**Patente (PlateChip).** La chapa Mercosur: blanco hueso (#F4F2EC), franja azul (#1E4FA8) arriba, borde negro, texto mono en negrita.

**Segmentado (Rubber Segment).** Pista oscura y pastilla amarilla que se estira al cambiar de opción; con muchas opciones se desliza de costado. Respeta «reducir movimiento».

**Tarjeta.** Fondo negro con hebras, borde en línea, radio 22px. En la administración, de vidrio (ver «Elevation & Depth»): al pasar de una pantalla a otra, los contenedores viajan y cambian de tamaño hasta su lugar nuevo, con el mismo vidrio (`components/transicion-paneles.tsx`).

**Diálogo de acción.** Hoja apoyada abajo en el celular, centrada desde sm; cinta de precaución arriba, título en Oswald, pie fijo con el botón principal.

**Botón de mantener presionado (HoldButton).** Para borrar: se llena mientras se mantiene apretado; funciona con teclado.

## Do's and Don'ts

### Do:
- **Do** usar el amarillo de señalización (#F5C219) para la acción principal y el foco.
- **Do** escribir patentes, horas e importes en JetBrains Mono con números tabulares.
- **Do** mantener los textos en los cuatro pasos (foreground, texto-2, muted-foreground, texto-tenue).
- **Do** usar los colores de estado de `globals.css` (aviso, atención, ok, peligro, falta) en vez de naranjas o rojos sueltos.
- **Do** dejar cada animación con su alternativa para «reducir movimiento».

### Don't:
- **Don't** agregar un modo claro ni grises fríos: el fondo es negro cálido (#12100D).
- **Don't** usar destructive (#E65437) como texto chico: para texto va peligro (#F08875).
- **Don't** usar texto más apagado que texto-tenue (#877C6E).
- **Don't** mostrar importes, medios de pago ni caja en una playa gratuita.
