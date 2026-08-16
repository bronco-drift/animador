/* ES: Une las dos mitades. El creador arma el SVG, el animador lo recibe. */

import { $, $$, irATab } from './comun.js';
import { iniciarLogo, svgParaAnimar } from './logo.js';
import { iniciarAnimador, cargarDesdeCreador, arrancarCon, alEntrar } from './animador.js';

iniciarAnimador();
iniciarLogo(cargarDesdeCreador);

$$('[data-tab-btn]').forEach(b => {
  b.onclick = () => {
    irATab(b.dataset.tabBtn);
    if (b.dataset.tabBtn === 'animar') alEntrar();
  };
});

/* ES: En pantalla chica los dos paneles laterales no entran a la vez, así que
       comparten el lugar y este par de botones elige cuál se ve. En escritorio
       los botones están ocultos y no hacen falta. */
$$('.cambiaPanel button').forEach(b => {
  b.onclick = () => {
    document.body.dataset.panel = b.dataset.panel;
    $$('.cambiaPanel button').forEach(o => { o.dataset.activo = String(o.dataset.panel === b.dataset.panel); });
    if (document.body.dataset.tab === 'animar') alEntrar();
  };
});
document.body.dataset.panel = 'izq';

/* ES: El animador arranca con el logo que hay en el creador, ya animado. Así la
       primera vez que se entra a la pestaña se ve algo pasando, en vez de un
       lienzo en blanco esperando que adivines por dónde empezar. */
arrancarCon(svgParaAnimar());
irATab('crear');

/* ES: Sin conexión y como app instalable. Sólo sobre https (o localhost): en
       file:// no hay service worker y no vale la pena tirar el error a la
       consola. */
if ('serviceWorker' in navigator && location.protocol !== 'file:'){
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
