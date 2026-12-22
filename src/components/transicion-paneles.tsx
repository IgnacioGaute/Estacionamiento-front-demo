'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { anclada, emparejar, parecidas, visible, type Caja } from '@/lib/transicion-paneles';

// Transición entre pantallas de la administración: las tarjetas y paneles no desaparecen y vuelven
// a aparecer, viajan. Next.js reemplaza la pantalla vieja por la nueva de una vez, así que antes de
// navegar se mide cada panel visible (y se copia su contenido); cuando llega la pantalla nueva, antes
// de pintarla, cada panel nuevo se empareja con uno viejo y un contenedor con su mismo borde, fondo
// y radio viaja del lugar y tamaño viejos a los nuevos. Se animan posición, ancho y alto de verdad
// (no una escala), así que nada se estira: adentro, el contenido viejo y el nuevo, cada uno a su
// tamaño natural, se cruzan mientras el contenedor todavía se acomoda; al llegar, queda el panel
// real. Cuando los datos reemplazan al esqueleto en su lugar, no
// hay otro viaje: se cruzan ahí mismo. Lo que no tiene pareja sale o entra de forma discreta, y el
// texto viejo que no está en paneles (títulos, filtros) se desvanece. Si se cambia de pantalla a
// mitad de camino, cada contenedor sigue desde donde está. El menú lateral y la barra superior
// quedan fuera. Con «reducir movimiento», solo un fundido corto.
//
// Panel: un elemento con forma de tarjeta (bordes redondeados, borde o fondo, de cierto tamaño) que
// no está dentro de otro. `data-panel` fuerza que lo sea y `data-panel="no"`, que no.

const DURACION = 480;
const DURACION_EN_EL_LUGAR = 260;
const CURVA = 'cubic-bezier(0.45, 0, 0.2, 1)';
const MAXIMO_NODOS_COPIA = 4000;

// imagen y filtro (el reflejo y el desenfoque del vidrio) no se animan: el contenedor toma los del
// panel al que va, así viaja con el mismo vidrio con el que aterriza.
type Estilo = { fondo: string; borde: string; anchoBorde: string; radio: string; sombra: string; imagen: string; filtro: string };
// propia: el bloque es de la pantalla a la que se llegó (un esqueleto que espera sus datos), no de
// la que se está dejando.
type Medida = { caja: Caja; estilo: Estilo; copia?: HTMLElement; propia?: boolean };
type Origen = Medida & { fantasma?: HTMLElement };
type Destino = { el: HTMLElement; caja: Caja; estilo: Estilo };
type Vuelo = { fantasma: HTMLElement; destino: HTMLElement; copiado: HTMLElement | null; hasta: Caja; animaciones: Animation[]; reserva: number; fin: number };
type Texto = { el: Element; caja: Caja; copia: HTMLElement };

const px = (n: number) => `${n}px`;
const reducirMovimiento = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const SIN_MARCO: Estilo = { fondo: 'transparent', borde: 'transparent', anchoBorde: '0px', radio: '0px', sombra: 'none', imagen: 'none', filtro: 'none' };

function cajaDe(el: Element): Caja {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, ancho: r.width, alto: r.height };
}

function estiloDe(el: Element): Estilo {
  const s = getComputedStyle(el);
  return {
    fondo: s.backgroundColor, borde: s.borderTopColor, anchoBorde: s.borderTopWidth, radio: s.borderTopLeftRadius, sombra: s.boxShadow,
    imagen: s.backgroundImage, filtro: s.backdropFilter || s.getPropertyValue('-webkit-backdrop-filter') || 'none',
  };
}

// En viaje, la mitad del desenfoque: detrás del contenedor casi siempre está el fondo ambiental, que
// ya es liso, y redibujar el desenfoque completo en cada cuadro mientras cambia de tamaño hacía
// perder cuadros.
function ponerVidrio(f: HTMLElement, e: Estilo) {
  const filtro = e.filtro.replace(/blur\(([\d.]+)px\)/, (_, r: string) => `blur(${Math.round(parseFloat(r) / 2)}px)`);
  f.style.backgroundImage = e.imagen;
  f.style.backdropFilter = filtro;
  f.style.setProperty('-webkit-backdrop-filter', filtro);
}

function esPanel(el: Element): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  const marca = el.dataset.panel;
  if (marca === 'no') return false;
  if (marca !== undefined) return true;
  // Primero la clase (barato); el estilo calculado solo para los candidatos.
  if (!el.className.includes('rounded') || !(el.className.includes('border') || el.className.includes('bg-'))) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 120 || r.height < 56) return false;
  const s = getComputedStyle(el);
  if (!(parseFloat(s.borderTopLeftRadius) >= 10)) return false;
  const conBorde = parseFloat(s.borderTopWidth) >= 1 && s.borderTopStyle !== 'none';
  const conFondo = s.backgroundColor !== 'transparent' && !/rgba\(\d+, \d+, \d+, 0\)/.test(s.backgroundColor);
  return conBorde || conFondo;
}

const esEsqueleto = (el: Element) => !!el.closest('[aria-busy="true"]');

// Una copia del contenido a su tamaño natural, anclada arriba a la izquierda del contenedor (que la
// recorta). `viva`: la del panel que llega conserva sus animaciones, así avanza a la par del real y
// al aterrizar se cambian sin salto; la del que se va queda quieta.
function copiar(el: HTMLElement, caja: Caja, estilo: Estilo, viva = false) {
  if (el.getElementsByTagName('*').length > MAXIMO_NODOS_COPIA) return undefined;
  const copia = el.cloneNode(true) as HTMLElement;
  copia.removeAttribute('id');
  copia.removeAttribute('inert');
  copia.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  // Un lienzo (el cometa del Panel) se copia vacío: se le pasa el dibujo.
  const lienzos = el.querySelectorAll('canvas');
  const copias = copia.querySelectorAll('canvas');
  lienzos.forEach((lienzo, i) => { try { copias[i]?.getContext('2d')?.drawImage(lienzo, 0, 0); } catch { /* un lienzo sin dibujo queda vacío */ } });
  const borde = parseFloat(estilo.anchoBorde) || 0;
  copia.classList.add(viva ? 'gm-fantasma__nueva' : 'gm-fantasma__copia');
  Object.assign(copia.style, {
    position: 'absolute', left: px(-borde), top: px(-borde), width: px(caja.ancho), height: px(caja.alto),
    margin: '0', background: 'transparent', borderColor: 'transparent', boxShadow: 'none', backdropFilter: 'none', visibility: 'visible', opacity: viva ? '0' : '1', transform: 'none',
  });
  copia.style.setProperty('-webkit-backdrop-filter', 'none');
  return copia;
}

function crearMotor(raiz: HTMLElement) {
  const capa = document.createElement('div');
  capa.className = 'gm-fantasmas';
  capa.setAttribute('aria-hidden', 'true');
  document.body.append(capa);

  const medidas = new WeakMap<Element, Medida>();
  const ocultos = new Map<HTMLElement, { animacion: Animation; inerte: boolean }>();
  const vuelos = new Set<Vuelo>();
  let paneles: HTMLElement[] = [];
  let textos: Texto[] = [];
  let ventanaHasta = 0;
  let cuadro = 0;

  // Los paneles de primer nivel: no se entra en un panel ya encontrado.
  function escanear() {
    const encontrados: HTMLElement[] = [];
    const pila = Array.from(raiz.children).reverse();
    while (pila.length) {
      const el = pila.pop()!;
      if (esPanel(el)) { encontrados.push(el); continue; }
      for (let i = el.children.length - 1; i >= 0; i--) pila.push(el.children[i]);
    }
    return encontrados;
  }

  function remedir() {
    paneles = escanear();
    for (const p of paneles) {
      const antes = medidas.get(p);
      medidas.set(p, { caja: cajaDe(p), estilo: estiloDe(p), copia: antes?.copia, propia: antes?.propia });
    }
  }

  function programarRemedicion() {
    if (cuadro || vuelos.size) return;
    cuadro = requestAnimationFrame(() => { cuadro = 0; remedir(); });
  }

  // Un bloque de la pantalla a la que se llegó. El esqueleto guarda una copia para cruzarse con
  // sus datos cuando lleguen.
  function guardarPropio(el: HTMLElement, caja = cajaDe(el), estilo = estiloDe(el)) {
    const m: Medida = { caja, estilo, propia: true };
    if (esEsqueleto(el) && visible(caja, innerHeight, innerWidth)) m.copia = copiar(el, caja, estilo);
    medidas.set(el, m);
  }

  // El texto visible que no está en un panel (títulos, descripciones, filtros), para que se
  // desvanezca en lugar de cortarse.
  function recolectarTextos() {
    const lista: Texto[] = [];
    const visitar = (n: Element) => {
      if (paneles.includes(n as HTMLElement)) return;
      if (paneles.some((p) => n.contains(p))) { for (const hijo of Array.from(n.children)) visitar(hijo); return; }
      const caja = cajaDe(n);
      if (caja.ancho < 1 || caja.alto < 1 || !visible(caja, innerHeight, innerWidth, 0) || n.getElementsByTagName('*').length > 400) return;
      const copia = n.cloneNode(true) as HTMLElement;
      copia.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
      copia.classList.add('gm-fantasma__copia');
      Object.assign(copia.style, { position: 'absolute', left: '0', top: '0', width: px(caja.ancho), height: px(caja.alto), margin: '0', color: getComputedStyle(n).color });
      lista.push({ el: n, caja, copia });
    };
    for (const hijo of Array.from(raiz.children)) visitar(hijo);
    return lista;
  }

  // Está por empezar una navegación: se mide lo que se ve y se copia su contenido. A mitad de otra
  // transición también: lo que ya aterrizó viaja con su contenido; lo que todavía espera, con el suyo.
  function prepararse() {
    ventanaHasta = performance.now() + 10000;
    textos = [];
    if (reducirMovimiento()) return;
    remedir();
    for (const p of paneles) {
      if (ocultos.has(p)) continue;
      const m = medidas.get(p)!;
      m.propia = false;
      m.copia = visible(m.caja, innerHeight, innerWidth) ? copiar(p, m.caja, m.estilo) : undefined;
    }
    textos = recolectarTextos();
  }

  function abrirVentana() {
    ventanaHasta = Math.max(ventanaHasta, performance.now() + 3000);
  }

  // El panel real espera invisible (y sin recibir clics ni foco) mientras su contenedor viaja. Con
  // una animación que retiene la opacidad en 0 y no con visibility: hidden, que los hijos con
  // transition-all (los botones) heredan con demora y quedaban flotando a la vista.
  function ocultar(el: HTMLElement) {
    if (ocultos.has(el)) return;
    ocultos.set(el, { animacion: el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1e9, fill: 'both' }), inerte: el.inert });
    el.inert = true;
  }
  function mostrar(el: HTMLElement) {
    const o = ocultos.get(el);
    if (!o) return;
    o.animacion.cancel();
    el.inert = o.inerte;
    ocultos.delete(el);
  }

  function fundirHijos(el: HTMLElement, duracion: number, desde = 0) {
    for (const hijo of Array.from(el.children)) if (hijo instanceof HTMLElement || hijo instanceof SVGElement) hijo.animate([{ opacity: desde }, { opacity: 1 }], { duration: duracion, easing: 'ease-out' });
  }

  function crearFantasma(caja: Caja, estilo: Estilo, contenido?: HTMLElement) {
    const f = document.createElement('div');
    f.className = 'gm-fantasma';
    Object.assign(f.style, {
      left: px(caja.x), top: px(caja.y), width: px(caja.ancho), height: px(caja.alto),
      backgroundColor: estilo.fondo, borderColor: estilo.borde, borderWidth: estilo.anchoBorde, borderRadius: estilo.radio, boxShadow: estilo.sombra,
    });
    ponerVidrio(f, estilo);
    if (contenido) f.append(contenido);
    capa.append(f);
    return f;
  }

  const marco = (c: Caja, e: Estilo) => ({
    left: px(c.x), top: px(c.y), width: px(c.ancho), height: px(c.alto),
    backgroundColor: e.fondo, borderColor: e.borde, borderWidth: e.anchoBorde, borderRadius: e.radio, boxShadow: e.sombra,
  });

  function aterrizar(v: Vuelo) {
    if (!vuelos.delete(v)) return;
    clearTimeout(v.reserva);
    if (v.destino.isConnected) {
      mostrar(v.destino);
      // Si el contenedor ya traía el contenido de este bloque, ya se veía: aparece sin otro fundido.
      if (v.copiado !== v.destino) fundirHijos(v.destino, 180, 0.2);
      guardarPropio(v.destino);
    }
    v.fantasma.remove();
  }

  function seguir(v: Vuelo, duracion: number) {
    v.fin = performance.now() + duracion;
    clearTimeout(v.reserva);
    // Si el navegador no termina la animación (pestaña en segundo plano), el panel aparece igual.
    v.reserva = window.setTimeout(() => aterrizar(v), duracion + 600);
    v.animaciones[0].finished.then(() => aterrizar(v), () => {});
  }

  // El bloque que se completa en su lugar (el esqueleto que recibe sus datos): no viaja. El
  // esqueleto se desvanece encima mientras aparece el contenido.
  function cruzarEnElLugar(o: Origen, d: Destino) {
    if (o.copia) {
      const f = crearFantasma(o.caja, o.estilo, o.copia);
      const quitar = () => f.remove();
      f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-out', fill: 'forwards' }).finished.then(quitar, quitar);
    }
    fundirHijos(d.el, 200, 0.2);
  }

  function volar(o: Origen, d: Destino) {
    if (!o.fantasma && o.propia && anclada(o.caja, d.caja)) { cruzarEnElLugar(o, d); return; }
    const f = o.fantasma ?? crearFantasma(o.caja, o.estilo, o.copia);
    ponerVidrio(f, d.estilo);
    ocultar(d.el);
    const duracion = parecidas(o.caja, d.caja) ? DURACION_EN_EL_LUGAR : DURACION;
    const animaciones = [f.animate([marco(o.caja, o.estilo), marco(d.caja, d.estilo)], { duration: duracion, easing: CURVA, fill: 'forwards' })];
    // Los dos contenidos se cruzan adentro del contenedor que todavía se acomoda, sin que quede
    // vacío: el viejo se sostiene y se va al final de la primera mitad; el nuevo aparece rápido desde
    // el 30 %. Si el contenedor ya venía vacío (cambió de rumbo a mitad de otro viaje), el nuevo entra
    // enseguida.
    const viejos = Array.from(f.querySelectorAll<HTMLElement>(':scope > .gm-fantasma__copia, :scope > .gm-fantasma__nueva'));
    const visibleAhora = Math.min(1, viejos.reduce((s, c) => s + parseFloat(getComputedStyle(c).opacity), 0));
    for (const viejo of viejos) {
      animaciones.push(viejo.animate([{ opacity: getComputedStyle(viejo).opacity }, { opacity: 0 }], { duration: duracion * 0.5, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' }));
    }
    const nuevo = copiar(d.el, d.caja, d.estilo, true);
    if (nuevo) {
      f.append(nuevo);
      animaciones.push(nuevo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: duracion * 0.5, delay: duracion * 0.3 * visibleAhora, easing: 'cubic-bezier(0, 0, 0.2, 1)', fill: 'both' }));
    }
    const v: Vuelo = { fantasma: f, destino: d.el, copiado: nuevo ? d.el : null, hasta: d.caja, animaciones, reserva: 0, fin: 0 };
    vuelos.add(v);
    seguir(v, duracion);
  }

  // El bloque al que iba se completó con otro tamaño (el esqueleto que recibió sus datos): el
  // contenedor cambia de rumbo desde donde está, en el tiempo que le quedaba.
  function reencaminar(v: Vuelo, d: Destino) {
    const geometria = v.animaciones[0];
    try { geometria.commitStyles(); } catch { /* ya no se ve */ }
    geometria.cancel();
    const resta = Math.max(160, v.fin - performance.now());
    v.animaciones[0] = v.fantasma.animate([marco(cajaDe(v.fantasma), estiloDe(v.fantasma)), marco(d.caja, d.estilo)], { duration: resta, easing: 'cubic-bezier(0.2, 0, 0.2, 1)', fill: 'forwards' });
    v.hasta = d.caja;
    seguir(v, resta);
  }

  function salir(o: Origen) {
    const f = o.fantasma ?? crearFantasma(o.caja, o.estilo, o.copia);
    const quitar = () => f.remove();
    f.animate([{ opacity: getComputedStyle(f).opacity, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.96)' }], { duration: 200, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' }).finished.then(quitar, quitar);
  }

  function entrar(el: HTMLElement) {
    el.animate([{ opacity: 0, transform: 'translateY(8px) scale(0.98)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: DURACION * 0.35, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' });
  }

  // El texto viejo se va rápido y el nuevo aparece recién al final de esa salida: cruzados a la vez
  // se veían encimados, porque las cabeceras de dos pantallas no quedan exactamente en el mismo lugar.
  const SALIDA_TEXTO = 90;
  function desvanecerTexto(t: Texto) {
    const f = crearFantasma(t.caja, SIN_MARCO, t.copia);
    f.style.overflow = 'visible';
    const quitar = () => f.remove();
    f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SALIDA_TEXTO, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' }).finished.then(quitar, quitar);
  }

  // El texto nuevo que no está en un panel (títulos, descripciones) aparece con un fundido corto.
  function fundirTextos(registros: MutationRecord[], nuevos: Set<HTMLElement>, duracion: number, retardo = 0) {
    const agregados = new Set<Element>();
    for (const r of registros) r.addedNodes.forEach((n) => { if (n instanceof Element && n.isConnected && raiz.contains(n)) agregados.add(n); });
    const raices = [...agregados].filter((n) => ![...agregados].some((otro) => otro !== n && otro.contains(n)));
    const lista = [...nuevos];
    const fundir = (n: Element) => {
      if (nuevos.has(n as HTMLElement)) return;
      if (!lista.some((p) => n.contains(p))) {
        if (n instanceof HTMLElement || n instanceof SVGElement) n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: duracion, delay: retardo, easing: 'ease-out', fill: 'backwards' });
        return;
      }
      for (const hijo of Array.from(n.children)) fundir(hijo);
    };
    raices.forEach(fundir);
  }

  function transicionar(removidos: HTMLElement[], nuevos: HTMLElement[], registros: MutationRecord[]) {
    const limites = raiz.getBoundingClientRect();
    capa.style.clipPath = `inset(0 0 0 ${Math.max(0, limites.left)}px)`;
    if (reducirMovimiento()) {
      for (const n of nuevos) { n.animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' }); guardarPropio(n); }
      fundirTextos(registros, new Set(nuevos), 140);
      return;
    }
    const alto = innerHeight, ancho = innerWidth;
    const destinos: Destino[] = nuevos.map((el) => ({ el, caja: cajaDe(el), estilo: estiloDe(el) }));
    const origenes: Origen[] = [];
    const enCamino = new Set<HTMLElement>();
    // Contenedores en camino cuyo destino se fue (llegaron los datos al esqueleto, u otra navegación).
    for (const v of [...vuelos]) {
      enCamino.add(v.destino);
      if (v.destino.isConnected) continue;
      const k = destinos.findIndex((d) => anclada(v.hasta, d.caja));
      if (k >= 0) {
        // Lo reemplazó el mismo bloque completo: el viaje sigue, hacia él.
        const d = destinos[k];
        destinos.splice(k, 1);
        mostrar(v.destino);
        v.destino = d.el;
        ocultar(d.el);
        if (!parecidas(v.hasta, d.caja)) reencaminar(v, d);
        continue;
      }
      // Si no, el contenedor se detiene donde está y sale desde ahí hacia la pantalla nueva.
      vuelos.delete(v);
      clearTimeout(v.reserva);
      for (const a of v.animaciones) { try { a.commitStyles(); } catch { /* ya no se ve */ } a.cancel(); }
      mostrar(v.destino);
      origenes.push({ caja: cajaDe(v.fantasma), estilo: estiloDe(v.fantasma), fantasma: v.fantasma });
    }
    for (const r of removidos) {
      if (enCamino.has(r)) continue;
      const m = medidas.get(r);
      if (m && visible(m.caja, alto, ancho)) origenes.push(m);
    }
    const enVista = destinos.filter((d) => visible(d.caja, alto, ancho));
    const { pares, salen, entran } = emparejar(origenes.map((o) => o.caja), enVista.map((d) => d.caja), limites.width);
    for (const [i, j] of pares) volar(origenes[i], enVista[j]);
    for (const i of salen) salir(origenes[i]);
    for (const j of entran) entrar(enVista[j].el);
    const textosQueSeVan = textos.filter((t) => !t.el.isConnected);
    textosQueSeVan.forEach(desvanecerTexto);
    textos = [];
    fundirTextos(registros, new Set(nuevos), 200, textosQueSeVan.length ? SALIDA_TEXTO * 0.8 : 0);
    for (const d of destinos) if (!ocultos.has(d.el)) guardarPropio(d.el, d.caja, d.estilo);
  }

  // Corre después de que React cambió el DOM y antes de que se pinte.
  const observador = new MutationObserver((registros) => {
    if (performance.now() > ventanaHasta) { programarRemedicion(); return; }
    const antes = new Set(paneles);
    const ahora = escanear();
    const removidos = paneles.filter((p) => !p.isConnected);
    const nuevos = ahora.filter((p) => !antes.has(p));
    paneles = ahora;
    if (!removidos.length && !nuevos.length) return;
    // Después de este cambio solo se esperan los datos que reemplazan al esqueleto.
    ventanaHasta = performance.now() + 2500;
    transicionar(removidos, nuevos, registros);
  });
  observador.observe(raiz, { childList: true, subtree: true });

  const alTocar = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const enlace = (e.target as Element | null)?.closest?.('a');
    if (!enlace?.href || enlace.target === '_blank' || enlace.hasAttribute('download')) return;
    try {
      const destino = new URL(enlace.href, window.location.href);
      if (destino.origin !== window.location.origin || destino.pathname.startsWith('/offline')) return;
      if (destino.pathname === window.location.pathname && destino.search === window.location.search) return;
      prepararse();
    } catch { /* una dirección rara no corta la navegación */ }
  };
  document.addEventListener('click', alTocar, true);
  window.addEventListener('popstate', prepararse);
  window.addEventListener('scroll', programarRemedicion, { capture: true, passive: true });
  window.addEventListener('resize', programarRemedicion);
  cuadro = requestAnimationFrame(() => { cuadro = 0; remedir(); });

  return {
    abrirVentana,
    destruir() {
      observador.disconnect();
      document.removeEventListener('click', alTocar, true);
      window.removeEventListener('popstate', prepararse);
      window.removeEventListener('scroll', programarRemedicion, { capture: true });
      window.removeEventListener('resize', programarRemedicion);
      cancelAnimationFrame(cuadro);
      for (const v of vuelos) clearTimeout(v.reserva);
      vuelos.clear();
      for (const el of [...ocultos.keys()]) mostrar(el);
      capa.remove();
    },
  };
}

// Va una sola vez en el layout de la administración, que no se desmonta al navegar. El contenido
// que cambia es el del elemento marcado con data-transiciones (el <main>).
export function TransicionPaneles() {
  const pathname = usePathname();
  const motor = useRef<ReturnType<typeof crearMotor> | null>(null);

  useEffect(() => {
    const raiz = document.querySelector<HTMLElement>('[data-transiciones]');
    if (!raiz) return;
    const m = crearMotor(raiz);
    motor.current = m;
    return () => { m.destruir(); motor.current = null; };
  }, []);

  // Una navegación que no empezó con un clic (router.push, atrás): corre en el mismo cambio que la
  // pantalla nueva, antes de que el observador lo vea.
  useLayoutEffect(() => { motor.current?.abrirVentana(); }, [pathname]);

  return null;
}
