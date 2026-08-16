/* ===========================================================================
   ES: El creador del logo. Un logo es una lista de figuras apiladas. Los
       marcos anidados tipo Albers son UNA de las figuras, con toda su
       parametría adentro, así conviven con rectángulos, círculos, polígonos,
       estrellas y texto sin que ninguno sea un caso especial.

       La salida para el animador —`svgParaAnimar()`— le pone id a cada figura,
       y a los marcos uno por anillo, para que del otro lado aparezcan como
       capas con nombre.
   =========================================================================== */

import { $, $$, lim, red, esc, descargar, copiar, avisar } from './comun.js';

/* ===========================================================================
   ES: Paletas.
   =========================================================================== */

/**
 * ES: Los de Albers no son paletas sueltas: cada uno es un estudio de UNA
 *     relación de color. Van en dos familias y vale saber cuál es cuál.
 *
 *     · Escalera — un solo tono de oscuro a claro. Es el Albers clásico: el
 *       mismo color parece distinto según qué tenga al lado. A 16px son los que
 *       mejor aguantan, porque cada anillo se distingue del vecino por claridad
 *       y no por tono.
 *
 *     · Choque — un campo de un color con un centro del opuesto. Es el otro
 *       Albers, el que hace saltar el centro. A 16px hay que mirarlos con
 *       cuidado: dos colores muy distintos pueden tener la misma claridad y
 *       fundirse igual.
 */
const PALETAS = {
  /**
   * ES: El de la pintura: verde, turquesa, gris y amarillo.
   *
   *     Cuatro anillos y no seis. Es parte de por qué funciona: con cuatro cada
   *     banda es ancha y el color tiene lugar para ser un color. Con seis son
   *     tiras, y una tira de color se lee como una línea.
   */
  'El de la pintura': ['#2f8d5c', '#3f9aa4', '#aaa9a3', '#f0c53c'],
  'El tuyo': ['#f27913', '#fd401f', '#963e30', '#a1121a', '#a2161d', '#f0a92b'],

  'Rojo profundo': ['#5c1420', '#8a1c24', '#b52b28', '#e04a2f', '#f4784a'],
  'Amarillos': ['#8a6a1f', '#c19a2a', '#e8bc3e', '#f5d76a', '#fbeaa8'],
  'Azules': ['#16304f', '#24557f', '#3d84b8', '#7fb6db', '#cfe4f2'],
  'Verdes': ['#1c3a24', '#2f6b3c', '#4f9455', '#89bd77', '#c9dfa6'],
  'Tierra': ['#4a3220', '#7a5334', '#a97a4b', '#d3a771', '#ecd0a4'],
  'Crema': ['#c9c2b0', '#ded8c8', '#ece7d9', '#f6f2e8', '#fbf9f2'],

  'Naranja y azul': ['#e2691b', '#f0913a', '#f6b464', '#1f4e79'],
  'Amarillo y gris': ['#e8a41f', '#f0b93a', '#efc75a', '#8a8a86', '#63635f'],
  'Violeta y ocre': ['#3c2a4d', '#5f4270', '#8a6296', '#c98f4e'],
  'Verde y rojo': ['#2f5d3f', '#4a8558', '#79ab7c', '#c0392f'],

  /* ES: Antes se llamaban "K", "J" y "G", que eran las letras de una
         exploración interna. Para alguien de afuera son ruido. */
  'Tinta y vibrantes': ['#16150f', '#2f6ab0', '#8b3f92', '#d94a52', '#f0a92b'],
  'Tonos de la app': ['#1f6b4f', '#2f6ab0', '#8b3f92', '#d94a52', '#f0a92b'],
  'Apagados': ['#8a9a86', '#7c8794', '#96788c', '#bb8489', '#c19551'],
};

const PALETA_APP = [
  ['tinta', '#16150f'], ['papel', '#faf9f7'], ['sage', '#8a9a86'], ['clay', '#b08268'],
  ['slate', '#7c8794'], ['sand', '#c2a878'], ['plum', '#96788c'], ['moss', '#78916f'],
  ['ocean', '#6b8a99'], ['rose', '#bb8489'], ['amber', '#c19551'], ['verde', '#1f6b4f'],
  ['azul', '#2f6ab0'], ['violeta', '#8b3f92'], ['rojo', '#d94a52'], ['naranja', '#f0a92b'],
  ['gris', '#6f6f6b'],
];

/**
 * ES: `alto` es la proporción alto/ancho de los anillos de adentro; `sesgo` es
 *     dónde se apoyan en el espacio que les queda: 0.5 centrado, más alto los
 *     baja.
 *
 *     El Albers de verdad no está centrado: los cuadrados se apoyan más abajo
 *     que arriba. Es lo que da la sensación de que flotan hacia adelante en vez
 *     de quedar como una diana.
 */
const FORMAS = {
  'Normal':            { alto: 0.96, sesgo: 0.5,  redondeo: 1, lados: 0,    abajo: 0,    todos: false },
  'Josef Albers':      { alto: 1,    sesgo: 0.68, redondeo: 0, lados: 0,    abajo: 0,    todos: false },
  'Marco a inglete':   { alto: 1,    sesgo: 0.62, redondeo: 0, lados: 0.18, abajo: 0.30, todos: false },
  'Relieve completo':  { alto: 1,    sesgo: 0.6,  redondeo: 0, lados: 0.14, abajo: 0.24, todos: true  },
  'Foto apaisada':     { alto: 0.75, sesgo: 0.5,  redondeo: 1, lados: 0,    abajo: 0,    todos: false },
  'Foto vertical':     { alto: 1.33, sesgo: 0.5,  redondeo: 1, lados: 0,    abajo: 0,    todos: false },
};
const CAMPOS_FORMA = ['alto', 'sesgo', 'redondeo', 'lados', 'abajo'];

/* ===========================================================================
   ES: Tipos de figura y sus controles.
   =========================================================================== */

const TIPOS = {
  /* ES: "Marcos anidados" y no "Anillos": es la figura por defecto, la primera
         que ve alguien que abre esto, y "anillos" era vocabulario de adentro.
         Cada banda de adentro sigue llamándose anillo, que ahí sí se entiende. */
  anillos:  { nombre: 'Marcos anidados', corto: 'Marcos', icono: '▣', ayuda: 'Marcos cuadrados uno adentro del otro, tipo Josef Albers' },
  rect:     { nombre: 'Rectángulo', corto: 'Rectángulo', icono: '▭', ayuda: 'Rectángulo, con esquinas rectas o redondeadas' },
  circulo:  { nombre: 'Círculo',    corto: 'Círculo',    icono: '⬤', ayuda: 'Círculo o elipse' },
  poligono: { nombre: 'Polígono',   corto: 'Polígono',   icono: '⬡', ayuda: 'De 3 a 12 lados' },
  estrella: { nombre: 'Estrella',   corto: 'Estrella',   icono: '★', ayuda: 'De 3 a 12 puntas' },
  texto:    { nombre: 'Texto',      corto: 'Texto',      icono: 'T', ayuda: 'Letras o palabras' },
};

/**
 * ES: Los controles van en dos grupos.
 *
 *     Arriba y siempre a la vista, lo que alguien que recién llega necesita:
 *     qué tan grande es. Plegado abajo, todo lo demás. Once sliders abiertos de
 *     entrada eran un muro, y encima la posición se resuelve arrastrando en el
 *     dibujo, así que ni siquiera es lo primero que se busca.
 */
const BASICOS = {
  anillos:  ['w', 'h'],
  rect:     ['w', 'h', 'rx'],
  circulo:  ['w', 'h'],
  poligono: ['w', 'h', 'caras'],
  estrella: ['w', 'h', 'puntas'],
  texto:    ['tam'],
};
const FINOS = {
  anillos:  ['alto', 'sesgo', 'redondeo', 'lados', 'abajo', 'x', 'y', 'rot', 'opacidad'],
  rect:     ['x', 'y', 'rot', 'opacidad'],
  circulo:  ['x', 'y', 'rot', 'opacidad'],
  poligono: ['giro', 'x', 'y', 'rot', 'opacidad'],
  estrella: ['interior', 'x', 'y', 'rot', 'opacidad'],
  texto:    ['tracking', 'x', 'y', 'rot', 'opacidad'],
};
const todosLosControles = tipo => [...BASICOS[tipo], ...FINOS[tipo]];

const RANGOS = {
  /* ES: De -50 a 150 y no de 0 a 100, para que una figura pueda sangrar por el
         borde. Es el mismo tope que el arrastre en el lienzo: si no fueran
         iguales, arrastrás más allá del máximo y el slider te muestra un número
         que no es el que tiene la figura. */
  x:        { min: -50, max: 150,  paso: 0.5,  titulo: 'Posición X',   pista: ['izquierda', 'centro', 'derecha'] },
  y:        { min: -50, max: 150,  paso: 0.5,  titulo: 'Posición Y',   pista: ['arriba', 'centro', 'abajo'] },
  w:        { min: 1,   max: 140,  paso: 1,    titulo: 'Ancho',        pista: ['chico', '', 'grande'] },
  h:        { min: 1,   max: 140,  paso: 1,    titulo: 'Alto',         pista: ['chico', '', 'grande'] },
  rot:      { min: -180, max: 180, paso: 1,    titulo: 'Rotación',     pista: ['-180°', '0°', '180°'] },
  opacidad: { min: 0,   max: 100,  paso: 1,    titulo: 'Opacidad',     pista: ['invisible', '', 'sólido'] },

  rx:       { min: 0,   max: 1,    paso: 0.01, titulo: 'Esquinas',     pista: ['rectas', '', 'redondeadas'] },
  caras:    { min: 3,   max: 12,   paso: 1,    titulo: 'Lados',        pista: ['triángulo', '', 'casi círculo'] },
  giro:     { min: 0,   max: 360,  paso: 1,    titulo: 'Girar la punta', pista: ['0°', '', '360°'] },
  puntas:   { min: 3,   max: 12,   paso: 1,    titulo: 'Puntas',       pista: ['3', '', '12'] },
  interior: { min: 10,  max: 90,   paso: 1,    titulo: 'Punta interior', pista: ['aguda', '', 'chata'] },
  tam:      { min: 4,   max: 90,   paso: 0.5,  titulo: 'Tamaño',       pista: ['chico', '', 'grande'] },
  tracking: { min: -6,  max: 20,   paso: 0.1,  titulo: 'Espaciado',    pista: ['junto', '', 'separado'] },

  alto:     { min: 0.5, max: 1.6,  paso: 0.01, titulo: 'Proporción de los anillos', pista: ['apaisado', 'cuadrado', 'vertical'] },
  sesgo:    { min: 0,   max: 1,    paso: 0.01, titulo: 'Dónde se apoyan',           pista: ['arriba', 'centrado', 'abajo'] },
  redondeo: { min: 0,   max: 1,    paso: 0.01, titulo: 'Esquinas de adentro',       pista: ['rectas', '', 'redondeadas'] },

  /**
   * ES: Dos sombras y no una, porque un bisel de verdad no se oscurece parejo:
   *     con la luz viniendo de arriba, los costados quedan a media luz y la
   *     pieza de abajo es la que menos recibe. Separarlas es lo que deja pasar
   *     de "marco plano con los lados pintados" a algo que parece tener grosor.
   */
  lados:    { min: 0,   max: 0.45, paso: 0.01, titulo: 'Sombra de los costados', pista: ['plano', '', 'oscuro'] },
  abajo:    { min: 0,   max: 0.45, paso: 0.01, titulo: 'Sombra de abajo',        pista: ['plano', '', 'oscuro'] },
};

/**
 * ES: Fuentes. En un SVG el texto se dibuja con la fuente de la máquina que lo
 *     mira, no con la tuya, así que van pilas con reemplazo y no nombres
 *     sueltos. Lo seguro de verdad es lo que ya tiene todo el mundo.
 */
const FUENTES = [
  { n: 'Del sistema',      v: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
  { n: 'Sans (Helvetica)', v: 'Helvetica, Arial, sans-serif' },
  { n: 'Serif (Georgia)',  v: 'Georgia, "Times New Roman", serif' },
  { n: 'Mono',             v: 'ui-monospace, "SF Mono", Consolas, monospace' },
  { n: 'Impacto',          v: 'Impact, "Arial Black", sans-serif' },
];
const PESOS = [300, 400, 500, 600, 700, 800, 900];

/* ===========================================================================
   ES: Estado.
   =========================================================================== */

const CLAVE = 'creador-logo-v1';
const CLAVE_VISTA = 'creador-logo-vista';

let figuras = [];
let sel = -1;          // índice de la figura seleccionada, dentro del array
let anilloSel = 0;     // qué anillo, cuando la figura es de marcos
let contadorId = 0;
let alAnimar = () => {};

function figuraNueva(tipo){
  const base = {
    id: ++contadorId, tipo, nombre: TIPOS[tipo].corto, visible: true,
    x: 50, y: 50, w: 46, h: 46, rot: 0, opacidad: 100, color: '#16150f',
  };
  if (tipo === 'anillos')  return { ...base, w: 100, h: 100, colores: [...PALETAS['El de la pintura']], ...FORMAS['Marco a inglete'] };
  if (tipo === 'rect')     return { ...base, rx: 0.18 };
  if (tipo === 'poligono') return { ...base, caras: 6, giro: 0 };
  if (tipo === 'estrella') return { ...base, puntas: 5, interior: 45 };
  if (tipo === 'texto')    return { ...base, texto: 'FD', fuente: 0, peso: 700, tam: 34, tracking: 0, color: '#faf9f7' };
  return base;
}

/**
 * ES: Una figura nueva no puede caer exactamente encima de otra igual: se ve
 *     una sola y parece que el botón no hizo nada. Se corre en diagonal hasta
 *     encontrar un lugar libre.
 */
function correrSiTapa(f){
  let vueltas = 0;
  while (vueltas < 12 && figuras.some(o => o !== f && o.x === f.x && o.y === f.y && o.tipo === f.tipo)){
    f.x = red(lim(f.x + 7, -50, 150), 1);
    f.y = red(lim(f.y + 7, -50, 150), 1);
    vueltas += 1;
  }
  return f;
}

function arranqueLimpio(){
  contadorId = 0;
  figuras = [figuraNueva('anillos')];
  sel = 0;
  anilloSel = 0;
}

/* ===========================================================================
   ES: Deshacer. El estado es una lista de objetos planos, así que una copia en
       texto alcanza y no hay que inventar comandos reversibles.
   =========================================================================== */

const HISTORIAL_MAX = 60;
let historial = [], rehacerPila = [];

const serializar = () => JSON.stringify({ figuras, sel, anilloSel });

/**
 * ES: Se llama ANTES de tocar nada. Como los estados repetidos se descartan,
 *     se puede llamar de más sin ensuciar el historial: en un slider se llama
 *     al apretar y no en cada cuadro del arrastre.
 */
function instantanea(){
  const ahora = serializar();
  if (historial[historial.length - 1] === ahora) return;
  historial.push(ahora);
  if (historial.length > HISTORIAL_MAX) historial.shift();
  rehacerPila.length = 0;
  refrescarDeshacer();
}

function aplicarEstado(txt){
  const d = JSON.parse(txt);
  figuras = d.figuras;
  sel = Math.min(d.sel, figuras.length - 1);
  anilloSel = d.anilloSel || 0;
  cambio();
  refrescarDeshacer();
}

function deshacer(){
  if (!historial.length) return;
  rehacerPila.push(serializar());
  aplicarEstado(historial.pop());
  avisar('Deshecho');
}

function rehacer(){
  if (!rehacerPila.length) return;
  historial.push(serializar());
  aplicarEstado(rehacerPila.pop());
  avisar('Rehecho');
}

function refrescarDeshacer(){
  const d = $('#btnDeshacer'), r = $('#btnRehacer');
  if (d) d.disabled = !historial.length;
  if (r) r.disabled = !rehacerPila.length;
}

/* ===========================================================================
   ES: El dibujo.
   =========================================================================== */

/** ES: El mismo color, más oscuro. */
function oscurecer(hex, f){
  const n = parseInt(hex.slice(1), 16);
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    .map(v => Math.round(v * (1 - f)).toString(16).padStart(2, '0')).join('');
}

const v = x => (+x).toFixed(2);
const pts = lista => lista.map(([x, y]) => v(x) + ',' + v(y)).join(' ');

/** ES: Cómo se llama cada anillo. Es lo que después se ve como nombre de capa. */
const nombreAnillo = (i, n) => i === 0 ? 'placa' : i === n - 1 ? 'centro' : 'anillo-' + (i + 1);

/**
 * ES: Los marcos, en su propio espacio de 0 a 100. Quien los llama se encarga
 *     de ubicarlos con un transform.
 *
 *     Devuelve un grupo POR anillo, no un bloque entero: del lado del animador
 *     cada uno tiene que poder moverse solo, que es de lo que se trata el
 *     escalonado.
 */
function dibujarAnillos(f, marca, conIds, unico){
  const cols = f.colores;
  const n = cols.length, paso = 50 / n, RADIO = 22;
  const { alto, sesgo, redondeo, lados, abajo, todos } = f;

  /**
   * ES: Primero se calculan TODOS los anillos y después se dibujan. El bisel de
   *     un anillo necesita saber dónde empieza el siguiente —es la franja entre
   *     los dos— y eso no se sabe hasta tenerlos todos.
   */
  const rects = [];
  for (let i = 0; i < n; i += 1){
    const ins = i * paso;

    /**
     * ES: El lado que le toca a este anillo si fuera cuadrado. De ahí salen el
     *     ancho y el alto, y cuál de los dos manda depende de la proporción:
     *
     *     · apaisado (alto <= 1): manda el ancho, el anillo se achata.
     *     · vertical (alto > 1): manda el ALTO. Si siguiera saliendo del ancho,
     *       un anillo vertical mediría más de 100 de alto y se saldría de la
     *       placa. Ocupa todo el alto disponible y se angosta.
     *
     *     El de afuera es la placa y no participa: siempre entera.
     */
    const lado = 100 - ins * 2;
    const w = i === 0 ? 100 : alto <= 1 ? lado : lado / alto;
    const h = i === 0 ? 100 : alto <= 1 ? lado * alto : lado;

    /**
     * ES: El redondeo sólo toca a los anillos de adentro. El de afuera es la
     *     silueta del ícono en la pantalla de inicio, y esa la decide el
     *     sistema: cuadrarla no la cuadra, sólo deja esquinas oscuras.
     */
    const base = Math.max(1.5, RADIO - i * (RADIO / n) * 0.9);

    rects.push({
      x: (100 - w) / 2,
      y: i === 0 ? 0 : (100 - h) * sesgo,
      w, h,
      r: i === 0 ? RADIO : base * redondeo,
      c: cols[i],
    });
  }

  const rect = (R, fill) =>
    `<rect x="${v(R.x)}" y="${v(R.y)}" width="${v(R.w)}" height="${v(R.h)}" rx="${v(R.r)}" fill="${fill}"/>`;

  const tf = transformDe(f, true);
  const envolver = (contenido, i) =>
    `<g${conIds ? ` id="${unico(nombreAnillo(i, n))}"` : ''} data-fig="${f.id}" data-anillo="${i}"${tf}>${contenido}</g>`;

  if (!lados && !abajo){
    return { defs: '', markup: rects.map((R, i) => envolver(rect(R, R.c), i)).join('') };
  }

  /**
   * ES: Cada bisel va con su anillo, y el anillo siguiente se pinta encima.
   *
   *     Esto se probó de las dos maneras y las dos parecen bien hasta que se
   *     mueve el redondeo:
   *
   *     · Todos los biseles al final, recortados sólo a la placa. Con esquinas
   *       rectas es perfecto. Con esquinas redondeadas la sombra pasa por
   *       encima de las curvas, porque el trapecio se calcula con las esquinas
   *       de la caja y la caja no es la forma que se ve.
   *
   *     · Cada bisel junto a su anillo, recortado a él. Con esquinas
   *       redondeadas es lo correcto: el anillo de adentro se pinta encima y la
   *       sombra termina siguiendo la curva. Con esquinas rectas no muerde
   *       nada, así que la diagonal sale igual de recta que en la otra forma.
   *
   *     Gana la segunda, porque es la única que da bien en los dos casos.
   */
  const hasta = todos ? n - 1 : 1;
  let defs = '', s = '';

  rects.forEach((R, i) => {
    let pieza = rect(R, R.c);

    if (i < hasta){
      const I = rects[i + 1];

      /**
       * ES: La franja entre este anillo y el de adentro, partida por las cuatro
       *     diagonales de las esquinas. Son exactamente cuatro trapecios que
       *     comparten los bordes: donde termina un costado arranca la de abajo,
       *     así que no se pisan ni dejan hueco.
       *
       *     Antes las diagonales se estiraban n veces más allá de la esquina de
       *     adentro, para tapar la lúnula (ver abajo). Eso anda mientras los
       *     anillos sean concéntricos, pero en cuanto la proporción o el apoyo
       *     los descentran, la prolongación de una diagonal cruza el borde de
       *     enfrente: el trapecio se cierra en moño y el anillo sale con facetas
       *     de gema tallada en vez de un marco.
       *
       *     Sin estirar nada, un trapecio entre dos rectángulos anidados no
       *     puede cruzarse: los dos lados paralelos están sobre bordes que no se
       *     tocan.
       */
      const m = Math.min(I.r, I.w / 2, I.h / 2);
      const ix = I.x + m, iy = I.y + m;
      const iw = Math.max(0, I.w - 2 * m), ih = Math.max(0, I.h - 2 * m);

      /**
       * ES: Y la lúnula se tapa encogiendo el rectángulo de adentro su propio
       *     radio, no estirando las diagonales.
       *
       *     El problema era este: el trapecio se corta contra la CAJA del anillo
       *     de adentro, pero ese anillo es redondeado. Entre la esquina de la
       *     caja y la curva queda una lúnula que pertenece a esta franja y que
       *     ningún trapecio cubría, así que ahí asomaba el color plano.
       *
       *     Encogiendo la caja, el trapecio entra por debajo de la curva y la
       *     cubre. Meterse de más no ensucia nada: el anillo de adentro se pinta
       *     después y tapa el excedente. Con esquinas rectas el radio es 0 y esto
       *     no hace nada, que es lo correcto porque ahí no hay lúnula.
       */
      const TL = [ix, iy], TR = [ix + iw, iy];
      const BL = [ix, iy + ih], BR = [ix + iw, iy + ih];

      /**
       * ES: Recortado a SU anillo: sin esto las puntas del trapecio se salen
       *     por las esquinas redondeadas, y en el de afuera se salen del ícono.
       */
      const id = `bisel-${marca}-${f.id}-${i}`;
      defs += `<clipPath id="${id}">${rect(R, 'none')}</clipPath>`;

      /**
       * ES: Los costados y abajo, nunca arriba. Con la luz viniendo de arriba el
       *     frente queda claro, y oscurecer también arriba convierte el relieve
       *     en un pozo.
       */
      let bisel = '';
      if (lados){
        bisel += `<g fill="${oscurecer(R.c, lados)}">`
          + `<polygon points="${pts([[R.x, R.y], TL, BL, [R.x, R.y + R.h]])}"/>`
          + `<polygon points="${pts([[R.x + R.w, R.y], [R.x + R.w, R.y + R.h], BR, TR])}"/>`
          + `</g>`;
      }
      if (abajo){
        bisel += `<g fill="${oscurecer(R.c, abajo)}">`
          + `<polygon points="${pts([[R.x, R.y + R.h], BL, BR, [R.x + R.w, R.y + R.h]])}"/>`
          + `</g>`;
      }
      pieza += `<g clip-path="url(#${id})">${bisel}</g>`;
    }

    s += envolver(pieza, i);
  });

  return { defs, markup: s };
}

/* --- primitivas --------------------------------------------------------- */

function puntosPoligono(f){
  const p = [];
  const arranque = -90 + (f.giro || 0);
  for (let i = 0; i < f.caras; i++){
    const a = (arranque + i * 360 / f.caras) * Math.PI / 180;
    p.push([f.x + f.w / 2 * Math.cos(a), f.y + f.h / 2 * Math.sin(a)]);
  }
  return p;
}

function puntosEstrella(f){
  const p = [];
  for (let i = 0; i < f.puntas * 2; i++){
    const k = i % 2 ? f.interior / 100 : 1;
    const a = (-90 + i * 180 / f.puntas) * Math.PI / 180;
    p.push([f.x + f.w / 2 * k * Math.cos(a), f.y + f.h / 2 * k * Math.sin(a)]);
  }
  return p;
}

/**
 * ES: La rotación va siempre alrededor del centro de la figura. Para los
 *     marcos, además, hay que llevarlos de su espacio de 0 a 100 a la caja
 *     donde se los puso.
 */
function transformDe(f, conCaja){
  const partes = [];
  if (f.rot) partes.push(`rotate(${v(f.rot)} ${v(f.x)} ${v(f.y)})`);
  if (conCaja && (f.w !== 100 || f.h !== 100 || f.x !== 50 || f.y !== 50)){
    partes.push(`translate(${v(f.x - f.w / 2)} ${v(f.y - f.h / 2)})`);
    partes.push(`scale(${v(f.w / 100)} ${v(f.h / 100)})`);
  }
  return partes.length ? ` transform="${partes.join(' ')}"` : '';
}

function dibujarFigura(f, marca, conIds, unico){
  if (f.tipo === 'anillos') return dibujarAnillos(f, marca, conIds, unico);

  const op = f.opacidad < 100 ? ` opacity="${red(f.opacidad / 100, 3)}"` : '';
  let cuerpo = '';

  if (f.tipo === 'rect'){
    const r = f.rx * Math.min(f.w, f.h) / 2;
    cuerpo = `<rect x="${v(f.x - f.w / 2)}" y="${v(f.y - f.h / 2)}" width="${v(f.w)}" height="${v(f.h)}" rx="${v(r)}" fill="${f.color}"/>`;
  } else if (f.tipo === 'circulo'){
    cuerpo = `<ellipse cx="${v(f.x)}" cy="${v(f.y)}" rx="${v(f.w / 2)}" ry="${v(f.h / 2)}" fill="${f.color}"/>`;
  } else if (f.tipo === 'poligono'){
    cuerpo = `<polygon points="${pts(puntosPoligono(f))}" fill="${f.color}"/>`;
  } else if (f.tipo === 'estrella'){
    cuerpo = `<polygon points="${pts(puntosEstrella(f))}" fill="${f.color}"/>`;
  } else if (f.tipo === 'texto'){
    /**
     * ES: `dy="0.35em"` y no `dominant-baseline`: centra igual de bien y lo
     *     entiende cualquier cosa que abra el SVG, no sólo un navegador.
     */
    const fam = (FUENTES[f.fuente] || FUENTES[0]).v;
    cuerpo = `<text x="${v(f.x)}" y="${v(f.y)}" dy="0.35em" text-anchor="middle"`
      + ` font-family="${esc(fam)}" font-size="${v(f.tam)}" font-weight="${f.peso}"`
      + (f.tracking ? ` letter-spacing="${v(f.tracking)}"` : '')
      + ` fill="${f.color}">${esc(f.texto)}</text>`;
  }

  const id = conIds ? ` id="${unico(f.nombre)}"` : '';
  return { defs: '', markup: `<g${id} data-fig="${f.id}"${transformDe(f)}${op}>${cuerpo}</g>` };
}

/* --- el documento entero ------------------------------------------------ */

/**
 * ES: Cada SVG lleva su propia marca en los identificadores de recorte. Los
 *     `id` son globales al documento y hay varias copias del logo en pantalla:
 *     si todas usaran los mismos, los recortes se pisarían entre dibujos.
 */
let contadorSvg = 0;

function cuerpoSVG(conIds, marca){
  const usados = new Set();
  const unico = base => {
    let id = String(base).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'figura';
    if (/^[0-9-]/.test(id)) id = 'f-' + id;
    let salida = id, n = 2;
    while (usados.has(salida)) salida = id + '-' + (n++);
    usados.add(salida);
    return salida;
  };

  let defs = '', cuerpo = '';
  figuras.forEach(f => {
    if (!f.visible) return;
    const r = dibujarFigura(f, marca, conIds, unico);
    defs += r.defs;
    cuerpo += r.markup;
  });
  return (defs ? `<defs>${defs}</defs>` : '') + cuerpo;
}

function svgDe(tam){
  contadorSvg += 1;
  return `<svg width="${tam}" height="${tam}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">`
    + cuerpoSVG(false, contadorSvg) + '</svg>';
}

/** ES: La versión que se va al animador: con ids y bien indentada. */
export function svgParaAnimar(){
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="128" height="128">\n  '
    + cuerpoSVG(true, 'logo').replace(/></g, '>\n  <')
    + '\n</svg>';
}

/**
 * ES: PNG. Alguien que venía de Paint se baja un .svg, le hace doble clic y no
 *     lo puede usar en ningún lado: no se pega en Word, no se manda por
 *     WhatsApp. El PNG no es un extra, es lo que esa persona vino a buscar.
 *
 *     Se dibuja el propio SVG en un canvas. No hace falta ninguna librería, y
 *     como el SVG no referencia nada de afuera el canvas no queda contaminado.
 */
function aPNG(tam, fondo){
  return new Promise((listo, falla) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${tam}" height="${tam}">`
      + cuerpoSVG(false, 'png') + '</svg>';

    const img = new Image();
    img.onload = () => {
      const lienzo = document.createElement('canvas');
      lienzo.width = lienzo.height = tam;
      const ctx = lienzo.getContext('2d');
      if (fondo && fondo !== 'transparente'){
        ctx.fillStyle = fondo;
        ctx.fillRect(0, 0, tam, tam);
      }
      ctx.drawImage(img, 0, 0, tam, tam);
      lienzo.toBlob(b => b ? listo(b) : falla(new Error('sin imagen')), 'image/png');
    };
    img.onerror = () => falla(new Error('no se pudo dibujar'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

function nombreArchivo(){
  return (figuras[0] && figuras[0].nombre || 'logo')
    .toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'logo';
}

/* ===========================================================================
   ES: Guardado.
   =========================================================================== */

let guardando = 0;
function guardar(){
  clearTimeout(guardando);
  guardando = setTimeout(() => {
    try { localStorage.setItem(CLAVE, JSON.stringify({ v: 1, figuras, contadorId })); } catch(e){}
  }, 250);
}

function restaurar(){
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE) || 'null');
    if (!d || !Array.isArray(d.figuras) || !d.figuras.length) return false;
    figuras = d.figuras;
    contadorId = d.contadorId || figuras.length;
    sel = 0; anilloSel = 0;
    return true;
  } catch(e){ return false; }
}

/* ===========================================================================
   ES: Pintado.
   =========================================================================== */

function pintarLienzo(){
  $('#logoSvg').innerHTML = svgDe(200);
  $('#logoSvg svg').addEventListener('pointerdown', alTocarLienzo);
  marcarSeleccion();
}

function pintarTira(){
  if ($('#tiraTam').hidden) return;
  $('#tiraTam').innerHTML =
      `<div class="uno">${svgDe(64)}<small>64</small></div>`
    + `<div class="uno"><span class="tab claro">${svgDe(32)}</span><small>32 claro</small></div>`
    + `<div class="uno"><span class="tab oscuro">${svgDe(32)}</span><small>32 oscuro</small></div>`
    + `<div class="uno"><span class="tab claro">${svgDe(16)}</span><small>16 claro</small></div>`
    + `<div class="uno"><span class="tab oscuro">${svgDe(16)}</span><small>16 oscuro</small></div>`;
}

/** ES: Un recuadro punteado sobre lo seleccionado, para saber qué se está tocando. */
function marcarSeleccion(){
  const marco = $('#marcoSel');
  const f = figuras[sel];
  const svg = $('#logoSvg svg');
  if (!f || !svg){ marco.style.display = 'none'; return; }

  // Con marcos hay varios grupos con el mismo data-fig: se toman todos.
  const cajas = [...svg.querySelectorAll(`[data-fig="${f.id}"]`)]
    .map(e => e.getBoundingClientRect()).filter(b => b.width || b.height);
  if (!cajas.length){ marco.style.display = 'none'; return; }

  const base = $('#marcoLogo').getBoundingClientRect();
  const x1 = Math.min(...cajas.map(b => b.left)), y1 = Math.min(...cajas.map(b => b.top));
  const x2 = Math.max(...cajas.map(b => b.right)), y2 = Math.max(...cajas.map(b => b.bottom));
  marco.style.display = 'block';
  marco.style.left = (x1 - base.left - 1) + 'px';
  marco.style.top = (y1 - base.top - 1) + 'px';
  marco.style.width = (x2 - x1) + 'px';
  marco.style.height = (y2 - y1) + 'px';
}

/**
 * ES: La lista va con el frente ARRIBA, al revés del array.
 *
 *     El array está en orden de dibujado —primero el fondo— porque así lo pide
 *     el SVG, pero mostrarlo en ese orden hacía que la flecha "↑ una adelante"
 *     bajara la fila en pantalla. Cualquier editor pone adelante arriba, y con
 *     eso las flechas dicen la verdad sin tocar el modelo.
 */
const aVista = i => figuras.length - 1 - i;

function pintarFiguras(){
  const cont = $('#figuras');
  cont.innerHTML = '';
  $('#contadorFiguras').textContent = figuras.length || '';

  [...figuras].reverse().forEach((f, iVista) => {
    const i = aVista(iVista);
    const d = document.createElement('div');
    d.className = 'capa';
    d.dataset.sel = String(i === sel);
    d.dataset.visible = String(f.visible);
    d.innerHTML =
      `<span class="tipo" title="${esc(TIPOS[f.tipo].nombre)}">${TIPOS[f.tipo].icono}</span>` +
      `<span class="muestra" style="background:${f.tipo === 'anillos' ? f.colores[0] : f.color}"></span>` +
      `<span class="nom">${esc(f.nombre)}</span>` +
      `<button class="icono" data-acc="ver" title="Mostrar / ocultar">${f.visible ? '👁' : '⃠'}</button>`;
    d.onclick = e => {
      if (e.target.dataset.acc === 'ver'){ instantanea(); f.visible = !f.visible; cambio(); return; }
      sel = i; anilloSel = 0; cambio({ listas: true });
    };
    cont.appendChild(d);
  });
}

/* ES: El número va al lado del slider, no sólo el slider: "ponelo justo en el
       centro" con un rango de 400 pasos es una pelea, y el animador ya tenía
       campo numérico. Dos criterios distintos para lo mismo en la misma app. */
function filaRango(clave, valor){
  const R = RANGOS[clave];
  return `<div class="control">
    <label for="p-${clave}"><b>${R.titulo}</b> <span id="v-${clave}"></span></label>
    <div class="filaSlider">
      <input type="range" id="p-${clave}" data-p="${clave}" min="${R.min}" max="${R.max}" step="${R.paso}" value="${valor}">
      <input type="number" data-p="${clave}" min="${R.min}" max="${R.max}" step="${R.paso}" value="${red(valor, 2)}">
    </div>
    <div class="pista">${R.pista.map(p => `<span>${p}</span>`).join('')}</div>
  </div>`;
}

/** ES: Sólo la parte cualitativa: el número ya está en su campo. */
function textoValor(clave, f){
  const n = Number(f[clave]);
  if (clave === 'alto')     return n === 1 ? 'cuadrado' : n === 0.75 ? '4:3' : n === 1.33 ? '3:4' : '';
  if (clave === 'sesgo')    return n === 0.5 ? 'centrado' : '';
  if (clave === 'redondeo' || clave === 'rx') return n === 0 ? 'rectas' : n === 1 ? 'redondo' : '';
  if (clave === 'lados' || clave === 'abajo') return n === 0 ? 'sin sombra' : '';
  if (clave === 'x' || clave === 'y') return n === 50 ? 'centrado' : '';
  return '';
}

function pintarProps(){
  const cont = $('#propsLogo');
  const f = figuras[sel];

  pintarPintando();

  if (!f){
    cont.innerHTML = '<p class="nota caja">Agregá una figura, o elegí una de la lista.</p>';
    return;
  }

  let h = '';

  /* --- orden y acciones --- */
  h += `<div class="bloque">
    <h2>${esc(TIPOS[f.tipo].nombre)}</h2>
    <div class="fila"><input type="text" id="p-nombre" value="${esc(f.nombre)}" style="flex:1"></div>
    <div class="filaBotones" style="padding:0">
      <button class="chico" data-orden="frente" title="Traer al frente">⤒</button>
      <button class="chico" data-orden="adelante" title="Subir uno">↑</button>
      <button class="chico" data-orden="atras" title="Bajar uno">↓</button>
      <button class="chico" data-orden="fondo" title="Mandar al fondo">⤓</button>
      <div class="crece"></div>
      <button class="chico" id="btnDuplicar">Duplicar</button>
      <button class="chico plano" id="btnBorrarFig">Borrar</button>
    </div>
  </div>`;

  /* --- texto --- */
  if (f.tipo === 'texto'){
    h += `<div class="bloque"><h2>Texto</h2>
      <div class="fila"><input type="text" id="p-texto" value="${esc(f.texto)}" style="flex:1" placeholder="Escribí acá"></div>
      <div class="fila"><label>Fuente</label><select id="p-fuente" style="flex:1">
        ${FUENTES.map((x, i) => `<option value="${i}"${f.fuente === i ? ' selected' : ''}>${x.n}</option>`).join('')}
      </select></div>
      <div class="fila"><label>Peso</label><select id="p-peso" style="flex:1">
        ${PESOS.map(p => `<option value="${p}"${f.peso === p ? ' selected' : ''}>${p}</option>`).join('')}
      </select></div>
      <p class="nota">El SVG no lleva la fuente adentro: se dibuja con la que tenga la máquina que lo mira. Si no la tiene, cae en el reemplazo de la pila.</p>
    </div>`;
  }

  /* --- color --- */
  if (f.tipo === 'anillos'){
    const n = f.colores.length;
    h += `<div class="bloque"><h2>Anillos <span class="cuenta">afuera → adentro</span></h2><div id="anillos">`
      + f.colores.map((c, i) => `
        <div class="anillo" data-i="${i}" data-sel="${i === anilloSel}">
          <input type="color" value="${c}" data-i="${i}" title="Elegir color">
          <input type="text" value="${c}" data-i="${i}" spellcheck="false">
          <em>${i === 0 ? 'afuera' : i === n - 1 ? 'centro' : i + 1}</em>
        </div>`).join('')
      + `</div><div class="filaBotones" style="padding:6px 0 0">
          <button class="chico" id="sumarAnillo"${n >= 8 ? ' disabled' : ''}>Agregar</button>
          <button class="chico" id="quitarAnillo"${n <= 2 ? ' disabled' : ''}>Quitar el de adentro</button>
        </div></div>`;
  } else {
    h += `<div class="bloque"><h2>Color</h2>
      <div class="fila"><input type="color" id="p-color" value="${f.color}"><input type="text" id="p-colorTxt" value="${f.color}" spellcheck="false" style="flex:1"></div>
    </div>`;
  }

  /* --- formas listas, sólo para marcos --- */
  if (f.tipo === 'anillos'){
    h += `<div class="bloque"><h2>Forma</h2><div class="presets" id="formas">`
      + Object.keys(FORMAS).map(k => `<button data-k="${esc(k)}">${k}</button>`).join('')
      + `</div></div>`;
  }

  /* --- tamaño (siempre) --- */
  h += `<div class="bloque">
    <div class="cabezaBloque">
      <h2>Tamaño</h2>
      <button class="chico plano" id="btnCentrar" title="Llevarla al centro del lienzo">Centrar</button>
    </div>
    <div id="sliders">${BASICOS[f.tipo].map(k => filaRango(k, f[k])).join('')}</div>
  </div>`;

  /* --- el resto, plegado --- */
  h += `<div class="bloque">
    <button class="plegable" id="btnFinos" aria-expanded="false">▸ Ajustes finos</button>
    <div id="finos" hidden>${FINOS[f.tipo].map(k => filaRango(k, f[k])).join('')}`;

  if (f.tipo === 'anillos'){
    h += `<div class="control check">
      <input type="checkbox" id="p-todos"${f.todos ? ' checked' : ''}>
      <label for="p-todos">Que el relieve llegue a todos los marcos, no sólo al de afuera</label>
    </div>`;
  }
  h += '</div></div>';

  cont.innerHTML = h;
  conectarProps(f);
  refrescarValores(f);
}

/** ES: Qué se va a pintar si tocás la paleta. Desde el pie no se ve la selección. */
function pintarPintando(){
  const f = figuras[sel];
  const caja = $('#pintando');
  if (!f){ caja.innerHTML = '<span class="nota">nada seleccionado</span>'; }
  else if (f.tipo === 'anillos'){
    const n = f.colores.length;
    const cual = anilloSel === 0 ? 'el de afuera' : anilloSel === n - 1 ? 'el del centro' : 'el ' + (anilloSel + 1);
    caja.innerHTML = `<span class="muestra chica" style="background:${f.colores[anilloSel]}"></span>`
      + `<span>${esc(f.nombre)} · ${cual}</span>`;
  } else {
    caja.innerHTML = `<span class="muestra chica" style="background:${f.color}"></span><span>${esc(f.nombre)}</span>`;
  }

  // Las paletas de anillos se apagan de verdad, no sólo de aspecto.
  const esAnillos = !!f && f.tipo === 'anillos';
  $$('#puntosPartida button').forEach(b => { b.disabled = !esAnillos; });
  $('#puntosPartida').closest('.barraPie').dataset.apagado = String(!esAnillos);
}

function refrescarValores(f){
  todosLosControles(f.tipo).forEach(k => {
    const e = $('#v-' + k);
    if (e) e.textContent = textoValor(k, f);
  });
  if (f.tipo === 'anillos'){
    const plano = Number(f.lados) === 0 && Number(f.abajo) === 0;
    const chk = $('#p-todos');
    chk.disabled = plano;
    chk.closest('.control').style.opacity = plano ? 0.4 : 1;
    $$('#formas button').forEach(b => {
      b.dataset.activo = String([...CAMPOS_FORMA, 'todos']
        .every(k => Number(FORMAS[b.dataset.k][k]) === Number(f[k])));
    });
  }
}

function espejar(prop, val){
  $$(`#propsLogo [data-p="${prop}"]`).forEach(o => { o.value = o.type === 'number' ? red(val, 2) : val; });
}

function conectarProps(f){
  /* ES: Mientras se arrastra un slider no se repinta el panel: repintarlo
         reemplaza el propio input y corta el arrastre a mitad de camino.
         Tampoco se repinta la tira de tamaños, que son cinco SVG más por cuadro
         para mirar algo que recién importa cuando soltás. */
  $$('#propsLogo input[data-p]').forEach(inp => {
    inp.addEventListener('pointerdown', instantanea);
    inp.addEventListener('focus', instantanea);
    inp.addEventListener('input', () => {
      const R = RANGOS[inp.dataset.p];
      const val = lim(parseFloat(inp.value) || 0, R.min, R.max);
      f[inp.dataset.p] = val;
      espejar(inp.dataset.p, val);
      refrescarValores(f);
      cambio({ listas: false, panel: false, tira: false });
    });
    inp.addEventListener('change', () => cambio({ panel: false }));
  });

  $('#p-nombre').onfocus = instantanea;
  $('#p-nombre').oninput = e => { f.nombre = e.target.value; pintarFiguras(); pintarPintando(); guardar(); };

  $('#btnCentrar').onclick = () => {
    instantanea();
    f.x = 50; f.y = 50;
    espejar('x', 50); espejar('y', 50);
    cambio({ panel: false });
  };

  /* ES: El pliegue se recuerda: quien ya sabe lo que busca no lo abre en cada
         figura que selecciona. */
  const finos = $('#finos'), botonFinos = $('#btnFinos');
  const ponerFinos = abierto => {
    finos.hidden = !abierto;
    botonFinos.setAttribute('aria-expanded', String(abierto));
    botonFinos.textContent = (abierto ? '▾' : '▸') + ' Ajustes finos';
    localStorage.setItem(CLAVE_VISTA + '-finos', abierto ? '1' : '0');
  };
  botonFinos.onclick = () => ponerFinos(finos.hidden);
  ponerFinos(localStorage.getItem(CLAVE_VISTA + '-finos') === '1');

  $$('#propsLogo [data-orden]').forEach(b => b.onclick = () => mover(b.dataset.orden));
  $('#btnDuplicar').onclick = () => {
    instantanea();
    const copia = JSON.parse(JSON.stringify(f));
    copia.id = ++contadorId;
    copia.nombre = f.nombre + ' (copia)';
    correrSiTapa(copia);
    figuras.splice(sel + 1, 0, copia);
    sel += 1;
    cambio();
  };
  /* ES: Sin cartel de confirmación: molesta en el 95% de las veces en que sí
         querés borrar. Lo que hace falta es poder volver, y para eso está
         Ctrl+Z. */
  $('#btnBorrarFig').onclick = () => {
    instantanea();
    figuras.splice(sel, 1);
    sel = Math.min(sel, figuras.length - 1);
    cambio();
    avisar('Borrado · Ctrl+Z para volver');
  };

  const col = $('#p-color'), colTxt = $('#p-colorTxt');
  if (col){
    col.onpointerdown = instantanea;
    col.oninput = () => { f.color = col.value; colTxt.value = col.value; cambio({ panel: false, tira: false }); };
    colTxt.onfocus = instantanea;
    colTxt.oninput = () => {
      if (!/^#[0-9a-fA-F]{6}$/.test(colTxt.value.trim())) return;
      f.color = colTxt.value.trim(); col.value = f.color; cambio({ panel: false, tira: false });
    };
  }

  const txt = $('#p-texto');
  if (txt){
    txt.onfocus = instantanea;
    txt.oninput = () => { f.texto = txt.value; cambio({ listas: false, panel: false, tira: false }); };
    txt.onchange = () => cambio({ panel: false });
    $('#p-fuente').onchange = e => { instantanea(); f.fuente = Number(e.target.value); cambio({ panel: false }); };
    $('#p-peso').onchange = e => { instantanea(); f.peso = Number(e.target.value); cambio({ panel: false }); };
  }

  const chk = $('#p-todos');
  if (chk) chk.onchange = () => { instantanea(); f.todos = chk.checked; refrescarValores(f); cambio({ panel: false }); };

  const formas = $('#formas');
  if (formas) formas.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    instantanea();
    Object.assign(f, FORMAS[b.dataset.k]);
    cambio();
  };

  // marcos: colores
  $$('#anillos .anillo').forEach(el => {
    el.addEventListener('click', () => {
      anilloSel = Number(el.dataset.i);
      $$('#anillos .anillo').forEach(o => { o.dataset.sel = String(o.dataset.i === el.dataset.i); });
      pintarPintando();
    });
  });
  // `input` y no `change`: se ve mientras se arrastra el selector.
  $$('#anillos input[type="color"]').forEach(el => {
    el.addEventListener('pointerdown', instantanea);
    el.addEventListener('input', () => {
      f.colores[Number(el.dataset.i)] = el.value;
      el.parentElement.querySelector('input[type="text"]').value = el.value;
      cambio({ panel: false, tira: false });
      pintarPintando();
    });
  });
  $$('#anillos input[type="text"]').forEach(el => {
    el.addEventListener('focus', instantanea);
    el.addEventListener('input', () => {
      const val = el.value.trim();
      if (!/^#[0-9a-fA-F]{6}$/.test(val)) return;
      f.colores[Number(el.dataset.i)] = val;
      el.parentElement.querySelector('input[type="color"]').value = val;
      cambio({ panel: false, tira: false });
    });
    el.addEventListener('click', e => e.stopPropagation());
  });

  const sumar = $('#sumarAnillo');
  if (sumar){
    sumar.onclick = () => { instantanea(); f.colores.push(f.colores[f.colores.length - 1]); cambio(); };
    $('#quitarAnillo').onclick = () => {
      instantanea();
      f.colores.pop();
      anilloSel = Math.min(anilloSel, f.colores.length - 1);
      cambio();
    };
  }
}

/**
 * ES: `cambio` es el único punto por el que se repinta. Lo que se puede saltear
 *     se saltea: durante un arrastre sólo hace falta el lienzo grande.
 */
function cambio({ listas = true, panel = true, tira = true } = {}){
  pintarLienzo();
  if (tira) pintarTira();
  if (listas) pintarFiguras();
  if (panel) pintarProps();
  else pintarPintando();
  guardar();
}

function mover(a){
  const f = figuras[sel];
  if (!f) return;
  instantanea();
  figuras.splice(sel, 1);
  const destino = a === 'fondo' ? 0
    : a === 'frente' ? figuras.length
    : a === 'atras' ? Math.max(0, sel - 1)
    : Math.min(figuras.length, sel + 1);
  figuras.splice(destino, 0, f);
  sel = destino;
  cambio();
}

/* ===========================================================================
   ES: Arrastrar en el lienzo.
   =========================================================================== */

function alTocarLienzo(e){
  const svg = e.currentTarget;
  const g = e.target.closest('[data-fig]');
  if (!g) return;

  const id = Number(g.dataset.fig);
  const i = figuras.findIndex(f => f.id === id);
  if (i < 0) return;

  sel = i;
  if (g.dataset.anillo !== undefined) anilloSel = Number(g.dataset.anillo);
  pintarFiguras();
  pintarProps();

  const f = figuras[i];
  const caja = svg.getBoundingClientRect();
  const porPx = 100 / caja.width;          // el viewBox es 0 0 100 100
  const x0 = f.x, y0 = f.y, cx = e.clientX, cy = e.clientY;
  let arrastro = false;

  const mover = ev => {
    const dx = (ev.clientX - cx) * porPx, dy = (ev.clientY - cy) * porPx;
    if (!arrastro){
      if (Math.abs(dx) + Math.abs(dy) < 0.5) return;
      instantanea();          // recién acá: un clic para seleccionar no es un cambio
      arrastro = true;
    }
    f.x = red(lim(x0 + dx, -50, 150), 1);
    f.y = red(lim(y0 + dy, -50, 150), 1);
    pintarLienzo();
    ['x', 'y'].forEach(k => { espejar(k, f[k]); const t = $('#v-' + k); if (t) t.textContent = textoValor(k, f); });
  };
  const soltar = () => {
    window.removeEventListener('pointermove', mover);
    window.removeEventListener('pointerup', soltar);
    if (arrastro) cambio({ panel: false });
  };
  window.addEventListener('pointermove', mover);
  window.addEventListener('pointerup', soltar);
}

/* ===========================================================================
   ES: Arranque.
   =========================================================================== */

export function iniciarLogo(usarEnAnimador){
  alAnimar = usarEnAnimador;

  $('#agregar').innerHTML = Object.keys(TIPOS)
    .map(t => `<button data-tipo="${t}" title="${esc(TIPOS[t].ayuda)}">`
      + `<span class="ico">${TIPOS[t].icono}</span><span>${TIPOS[t].corto}</span></button>`).join('');

  $('#agregar').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    instantanea();
    figuras.push(correrSiTapa(figuraNueva(b.dataset.tipo)));
    sel = figuras.length - 1;
    anilloSel = 0;
    cambio();
  };

  $('#btnVaciar').onclick = () => {
    instantanea();
    arranqueLimpio();
    cambio();
    avisar('Vaciado · Ctrl+Z para volver');
  };

  $('#btnDeshacer').onclick = deshacer;
  $('#btnRehacer').onclick = rehacer;

  $('#paletaApp').innerHTML = PALETA_APP
    .map(([n, c]) => `<button class="muestra" style="background:${c}" title="${n} · ${c}" data-c="${c}"></button>`).join('');

  $('#paletaApp').onclick = e => {
    const b = e.target.closest('.muestra');
    const f = figuras[sel];
    if (!b || !f) return;
    instantanea();
    if (f.tipo === 'anillos') f.colores[anilloSel] = b.dataset.c;
    else f.color = b.dataset.c;
    cambio();
  };

  $('#puntosPartida').innerHTML = Object.keys(PALETAS)
    .map(k => `<button data-k="${esc(k)}">${k}</button>`).join('');

  $('#puntosPartida').onclick = e => {
    const b = e.target.closest('button');
    const f = figuras[sel];
    if (!b || !f || f.tipo !== 'anillos') return;
    instantanea();
    f.colores = [...PALETAS[b.dataset.k]];
    anilloSel = 0;
    cambio();
  };

  /* --- fondo del lienzo --- */
  const fondo = $('#fondoLogo');
  fondo.value = localStorage.getItem(CLAVE_VISTA + '-fondo') || 'cuadros';
  $('#marcoLogo').dataset.fondo = fondo.value;
  fondo.onchange = () => {
    $('#marcoLogo').dataset.fondo = fondo.value;
    localStorage.setItem(CLAVE_VISTA + '-fondo', fondo.value);
  };

  /* --- tira de tamaños --- */
  const tira = $('#tiraTam'), verTira = $('#verTamanos');
  const ponerTira = ver => {
    tira.hidden = !ver;
    verTira.dataset.activo = String(ver);
    verTira.textContent = (ver ? '▾' : '▸') + ' Prueba de legibilidad';
    localStorage.setItem(CLAVE_VISTA + '-tira', ver ? '1' : '0');
    if (ver) pintarTira();
  };
  verTira.onclick = () => ponerTira(tira.hidden);
  /* ES: Plegada de entrada. Estaba en el mejor lugar de la página —justo debajo
         del dibujo— mostrando cinco copias chiquitas, y es una prueba de ícono
         de app: al que viene a hacer un logo no le dice nada y encima se puede
         confundir con "los tamaños que me bajo". */
  ponerTira(localStorage.getItem(CLAVE_VISTA + '-tira') === '1');

  /* --- descargar --- */
  $('#btnDescargar').onclick = () => $('#dlgBajar').showModal();
  $('#btnCerrarBajar').onclick = () => $('#dlgBajar').close();
  $('#bajarPng').onclick = async () => {
    const tam = +$('#pngTam').value;
    const fondo = $('#pngFondo').value;
    try {
      const blob = await aPNG(tam, fondo);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${nombreArchivo()}-${tam}.png`;
      document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      $('#dlgBajar').close();
      avisar('PNG de ' + tam + 'px descargado');
    } catch(e){ avisar('No se pudo generar el PNG'); }
  };
  $('#bajarSvg').onclick = () => {
    descargar(nombreArchivo() + '.svg', svgParaAnimar(), 'image/svg+xml');
    $('#dlgBajar').close();
  };

  /* --- guardar y abrir el logo --- */
  $('#btnGuardarLogo').onclick = () => {
    descargar(nombreArchivo() + '.logo.json', JSON.stringify({ v: 1, figuras }, null, 2), 'application/json');
  };
  $('#btnAbrirLogo').onclick = () => $('#fileLogo').click();
  $('#fileLogo').onchange = e => {
    const archivo = e.target.files[0];
    e.target.value = '';
    if (!archivo) return;
    const lector = new FileReader();
    lector.onload = () => {
      try {
        const d = JSON.parse(lector.result);
        if (!Array.isArray(d.figuras) || !d.figuras.length) throw 0;
        instantanea();
        figuras = d.figuras;
        contadorId = Math.max(0, ...figuras.map(f => f.id || 0));
        sel = figuras.length - 1; anilloSel = 0;
        cambio();
        avisar('Logo abierto');
      } catch(err){ avisar('Ese archivo no es un logo'); }
    };
    lector.readAsText(archivo);
  };

  $('#btnAnimarEste').onclick = () => alAnimar(svgParaAnimar());
  $('#btnCopiarSvg').onclick = async () => {
    avisar(await copiar(svgParaAnimar()) ? 'SVG copiado' : 'No se pudo copiar');
  };

  document.addEventListener('keydown', e => {
    if (document.body.dataset.tab !== 'crear') return;
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    const cmd = e.ctrlKey || e.metaKey;
    if (cmd && e.key.toLowerCase() === 'z'){ e.preventDefault(); e.shiftKey ? rehacer() : deshacer(); }
    else if (cmd && e.key.toLowerCase() === 'y'){ e.preventDefault(); rehacer(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && figuras[sel]){
      e.preventDefault(); $('#btnBorrarFig').click();
    }
  });

  window.addEventListener('resize', () => { if (figuras.length) marcarSeleccion(); });

  if (!restaurar()) arranqueLimpio();
  cambio();
  refrescarDeshacer();
}
