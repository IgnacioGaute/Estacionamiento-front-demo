'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

const sinSuscripcion = () => () => {};
const frenaAlFinal = (t: number) => 1 - Math.pow(1 - t, 4);
// Por debajo de esto la cifra va directa: contar de 0 a 3 autos no muestra ninguna magnitud y,
// mientras cuenta, muestra un dato que no es el real.
const MINIMO_PARA_CONTAR = 100;

// Sin matchMedia no hay forma de saber qué prefiere la persona: se muestra el valor directo.
function reducirMovimiento() {
  return typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Una cifra que, al entrar a la pantalla, sube desde 0 hasta su valor. `duracion` y `curva` se
// toman del gráfico que la acompaña, así el número sube junto con el trazo en vez de terminar antes.
// Solo cuando el componente nace en el navegador (se llegó navegando): si la página vino entera del
// servidor (una recarga), el número ya está pintado y bajarlo a 0 se vería como un parpadeo. Tampoco
// cuenta de nuevo cuando el valor cambia después (otro período): ahí va directo. Con «reducir
// movimiento», siempre directo. Los pasos intermedios van redondeados; el último es el valor exacto.
export function useCifraAnimada(valor: number, { duracion = 700, curva = frenaAlFinal }: { duracion?: number; curva?: (t: number) => number } = {}) {
  // false mientras se hidrata lo que mandó el servidor; true si el primer render ya es del navegador.
  const enNavegador = useSyncExternalStore(sinSuscripcion, () => true, () => false);
  const [contando, setContando] = useState(() => enNavegador && Number.isFinite(valor) && Math.abs(valor) >= MINIMO_PARA_CONTAR && !reducirMovimiento());
  const inicial = useRef(valor);
  const [mostrado, setMostrado] = useState(0);

  useEffect(() => {
    if (!contando) return;
    if (valor !== inicial.current) { setContando(false); return; }
    const comienzo = performance.now();
    let cuadro = requestAnimationFrame(function paso(ahora) {
      const t = Math.min(1, Math.max(0, (ahora - comienzo) / duracion));
      if (t < 1) {
        setMostrado(Math.round(valor * curva(t)));
        cuadro = requestAnimationFrame(paso);
      } else setContando(false);
    });
    // Si se desmonta o cambia el valor a mitad de camino, se corta (y el próximo efecto decide).
    return () => cancelAnimationFrame(cuadro);
  }, [contando, valor, duracion, curva]);

  return contando && valor === inicial.current ? mostrado : valor;
}
