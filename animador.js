/* ===========================================================================
   ES: El animador. Un proyecto es un SVG + una lista de capas, y cada capa
       tiene sus keyframes. El tiempo de un keyframe va en % del total, no en
       segundos: así cambiar la duración no rompe nada de lo que armaste.
   =========================================================================== */

import { $, $$, lim, red, esc, descargar, copiar, avisar, tabActiva, irATab } from './comun.js';

const DEF = { op:100, x:0, y:0, sx:100, sy:100, rot:0, bl:0, dib:100, rel:100 };
const NUMS = Object.keys(DEF);

const EASINGS = {
  entrada:  'cubic-bezier(.16,1,.3,1)',
  suave:    'cubic-bezier(.4,0,.2,1)',
  salida:   'cubic-bezier(.7,0,.84,0)',
  rebote:   'cubic-bezier(.34,1.56,.64,1)',
  elastico: 'cubic-bezier(.68,-.6,.32,1.6)',
  lineal:   'linear',
};

const ORIGENES = {
  centro:'50% 50%', arriba:'50% 0%', abajo:'50% 100%',
  izquierda:'0% 50%', derecha:'100% 50%',
};

const P = {
  svg: '',
  duracion: 1600,
  repetir: 'una',
  disparador: 'carga',
  margen: 0,
  prefijo: 'logo',
  capas: [],
};

let docLimpio = null;      // SVG original parseado. Nunca se toca: todo se hace sobre clones.
let refsPrev = [];         // el <g> de cada capa dentro de la vista previa
let capaSel = -1;
let t = 0;                 // tiempo de la aguja, en ms
let reproduciendo = false, t0 = 0, tIni = 0, corrida = 0;
let modoExp = 'svg';
let ultimoPreset = '';
let vieneDelCreador = false;

/* --------------------------------------------------------------------------- */

function nuevoKf(tiempo, base){
  const k = Object.assign({}, DEF, base || {});
  delete k.esKf;
  k.t = lim(Math.round(tiempo), 0, 100);
  return k;
}
const ordenar = kf => kf.sort((a, b) => a.t - b.t);

/** ES: Un prefijo que arranque con número da una clase CSS inválida. */
function limpiarPrefijo(s){
  let p = String(s || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (!p) return 'logo';
  if (/^[0-9-]/.test(p)) p = 'a' + p;
  return p;
}

const IGNORAR = new Set(['defs','style','title','desc','metadata','script','clippath','mask',
  'lineargradient','radialgradient','filter','pattern','symbol','marker','animate','animatetransform','animatemotion','set']);

const esRenderizable = el => el.nodeType === 1 && !IGNORAR.has(el.nodeName.toLowerCase());
const capasTope = raiz => [...raiz.children].filter(esRenderizable);

function rutaDe(el, raiz){
  const r = [];
  let n = el;
  while (n && n !== raiz){ r.unshift([...n.parentNode.children].indexOf(n)); n = n.parentNode; }
  return r;
}
function porRuta(raiz, ruta){
  let n = raiz;
  for (const i of ruta){ if (!n || !n.children[i]) return null; n = n.children[i]; }
  return n;
}

const NOMBRES = { rect:'rectángulo', circle:'círculo', ellipse:'elipse', path:'trazo',
  polygon:'polígono', polyline:'línea', line:'línea', g:'grupo', text:'texto', image:'imagen', use:'copia' };

function nombreDe(el, i){
  const id = el.getAttribute('id') || el.getAttribute('data-nombre') || el.getAttribute('aria-label');
  if (id) return id;
  return (NOMBRES[el.nodeName.toLowerCase()] || el.nodeName.toLowerCase()) + ' ' + (i + 1);
}

function colorDe(el){
  if (!el || !el.getAttribute) return '#8b877d';
  const f = el.getAttribute('fill');
  if (f && f !== 'none' && f[0] !== 'u') return f;
  const s = el.getAttribute('stroke');
  if (s && s !== 'none' && s[0] !== 'u') return s;
  const hijo = el.querySelector && el.querySelector('[fill]:not([fill="none"])');
  if (hijo){ const c = hijo.getAttribute('fill'); if (c[0] !== 'u') return c; }
  return '#8b877d';
}

const GEOMETRIA = ['path','rect','circle','ellipse','line','polyline','polygon'];
const puedeTrazo = el => !!el && GEOMETRIA.includes(el.nodeName.toLowerCase());

const capaNueva = (el, i, base) => ({
  ruta: rutaDe(el, docLimpio.documentElement),
  nombre: nombreDe(el, i),
  renombrada: false,
  visible: true,
  origen: base ? base.origen : 'centro',
  ease: base ? base.ease : 'entrada',
  trazo: { on:false, grosor:2, color:'auto' },
  largo: 0,
  kf: base ? base.kf.map(k => Object.assign({}, k)) : [],
});

/* ===========================================================================
   ES: Cargar el SVG.
   =========================================================================== */

function cargarSVG(texto, conservarCapas){
  const doc = new DOMParser().parseFromString(texto, 'image/svg+xml');
  const raiz = doc.documentElement;
  if (!raiz || raiz.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')){
    avisar('Eso no parece un SVG válido');
    return false;
  }

  /* ES: Sin viewBox no se puede escalar ni medir. Si no viene, se arma con las
         medidas que tenga. */
  if (!raiz.getAttribute('viewBox')){
    const w = parseFloat(raiz.getAttribute('width')) || 100;
    const h = parseFloat(raiz.getAttribute('height')) || 100;
    raiz.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
  }

  P.svg = texto;
  docLimpio = doc;

  if (!conservarCapas){
    P.capas = capasTope(raiz).map((el, i) => capaNueva(el, i));
    capaSel = P.capas.length ? 0 : -1;
    ultimoPreset = '';
  }

  montar();
  pintarTodo();
  return true;
}

/**
 * ES: El logo que llega del creador. Si tiene la misma cantidad de anillos que
 *     el que ya estaba, la animación se conserva: cambiar un color o una sombra
 *     no tiene por qué obligarte a rehacer todo.
 *
 *     Las rutas se recalculan igual, porque no son estables: son índices de
 *     hijo, y el <defs> de los biseles aparece y desaparece según la forma,
 *     corriendo todo un lugar.
 */
export function cargarDesdeCreador(texto, opciones = {}){
  const doc = new DOMParser().parseFromString(texto, 'image/svg+xml');
  const cuantas = capasTope(doc.documentElement).length;
  const compatible = vieneDelCreador
    && P.capas.length === cuantas
    && P.capas.every(c => c.ruta.length === 1);

  if (!cargarSVG(texto, compatible)) return;

  if (compatible){
    capasTope(docLimpio.documentElement).forEach((el, i) => {
      const c = P.capas[i];
      c.ruta = rutaDe(el, docLimpio.documentElement);
      c.largo = 0;
      if (!c.renombrada) c.nombre = nombreDe(el, i);
    });
    montar();
    pintarTodo();
    if (opciones.avisar !== false) avisar('Logo actualizado · la animación quedó como estaba');
  } else {
    P.prefijo = 'logo';
    $('#inPrefijo').value = 'logo';
    if (opciones.avisar !== false) avisar(cuantas + ' capas · elegí un movimiento');
  }

  vieneDelCreador = true;
  if (opciones.ir !== false){
    irATab('animar');
    if (hayAnimacion()) repasar();
  }
}

/** ES: El arranque: el logo del creador con un movimiento puesto. */
export function arrancarCon(texto){
  cargarSVG(texto);
  vieneDelCreador = true;
  aplicarPreset('Crecer', true);
  escalonar();
  parar();
  ponerTiempo(0);
}

/** ES: Al entrar a la pestaña: remedir el lienzo (estaba oculto) y repasar. */
export function alEntrar(){
  if (!docLimpio) return;
  ajustarMarco();
  if (hayAnimacion()) repasar();
}

function vbActual(){
  const vb = (docLimpio.documentElement.getAttribute('viewBox') || '0 0 100 100').trim().split(/[\s,]+/).map(Number);
  const m = P.margen / 100;
  return [ vb[0] - vb[2]*m, vb[1] - vb[3]*m, vb[2]*(1 + 2*m), vb[3]*(1 + 2*m) ];
}

/**
 * ES: El SVG de trabajo. Cada capa se envuelve en un <g> y la animación va
 *     sobre ese <g>, no sobre la forma.
 *
 *     Envolver no es un capricho: si la forma ya trae un `transform` propio
 *     (y el logo lo trae en cuanto tiene biseles), animarla con CSS pisa ese
 *     transform y el dibujo se desarma. Con el <g> en el medio, cada uno hace
 *     lo suyo.
 */
function construirSVG(paraExportar){
  const clon = docLimpio.documentElement.cloneNode(true);
  const pfx = P.prefijo;

  // Se resuelven todas las referencias ANTES de envolver: envolver mueve nodos.
  const refs = P.capas.map(c => porRuta(clon, c.ruta));

  refs.forEach((el, i) => {
    if (!el) return;
    const capa = P.capas[i];
    const g = clon.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', pfx + '-a' + i);
    el.parentNode.insertBefore(g, el);
    g.appendChild(el);
    if (capa.trazo.on && puedeTrazo(el)){
      el.setAttribute('class', ((el.getAttribute('class') || '') + ' ' + pfx + '-t' + i).trim());
    }
    if (!capa.visible && paraExportar) g.setAttribute('style', 'display:none');
  });

  clon.setAttribute('viewBox', vbActual().map(n => red(n, 2)).join(' '));

  if (!paraExportar){
    clon.removeAttribute('width');
    clon.removeAttribute('height');
  } else if (P.margen > 0){
    // Con margen el lienzo crece; las medidas acompañan para no deformar.
    const w = parseFloat(clon.getAttribute('width')), h = parseFloat(clon.getAttribute('height'));
    if (w && h){
      clon.setAttribute('width',  red(w * (1 + 2*P.margen/100), 1));
      clon.setAttribute('height', red(h * (1 + 2*P.margen/100), 1));
    }
  }
  return { svg: clon, refs };
}

function montar(){
  const { svg } = construirSVG(false);
  const escena = $('#escena');
  escena.innerHTML = '';
  escena.appendChild(svg);

  refsPrev = P.capas.map((c, i) => svg.querySelector('.' + P.prefijo + '-a' + i));

  // El largo del trazo hace falta para el stroke-dashoffset; se mide una vez montado.
  P.capas.forEach((c, i) => {
    if (!c.trazo.on) return;
    const geo = refsPrev[i] && refsPrev[i].firstElementChild;
    try { c.largo = geo && geo.getTotalLength ? Math.ceil(geo.getTotalLength()) : 0; }
    catch(e){ c.largo = 0; }
  });

  ajustarMarco();

  svg.addEventListener('click', e => {
    let n = e.target;
    while (n && n !== svg){
      const cls = n.getAttribute && n.getAttribute('class');
      if (cls){
        const m = cls.split(/\s+/).find(c => c.indexOf(P.prefijo + '-a') === 0);
        if (m){
          const idx = +m.slice((P.prefijo + '-a').length);
          if (!isNaN(idx)){ capaSel = idx; pintarTodo(); return; }
        }
      }
      n = n.parentNode;
    }
  });
}

function ajustarMarco(){
  const vb = vbActual();
  const caja = $('#lienzo');
  const est = getComputedStyle(caja);
  const libre = caja.clientWidth - parseFloat(est.paddingLeft) - parseFloat(est.paddingRight);

  /* ES: El slider pide un tamaño, pero el ancho disponible manda. En el teléfono
         el valor por defecto es más grande que la pantalla, y sin este tope el
         dibujo se sale y arrastra la página en horizontal. */
  const tam = Math.min(+$('#inTam').value, libre > 40 ? libre : Infinity);
  const rel = vb[3] / vb[2];
  $('#marco').style.width  = Math.round(rel >= 1 ? tam / rel : tam) + 'px';
  $('#marco').style.height = Math.round(rel >= 1 ? tam : tam * rel) + 'px';
}

/* ===========================================================================
   ES: El CSS. Es lo mismo para la vista previa y para el export; sólo cambia
       quién maneja el tiempo.
   =========================================================================== */

const hayAnimacion = () => P.capas.some(c => c.kf.length > 0);

function propsKf(k, usa){
  const out = [];
  if (usa.op) out.push('opacity:' + red(k.op/100, 3));
  if (usa.tr){
    const tr = [];
    if (k.x || k.y) tr.push('translate(' + red(k.x,2) + '%,' + red(k.y,2) + '%)');
    if (k.rot) tr.push('rotate(' + red(k.rot,2) + 'deg)');
    if (k.sx !== 100 || k.sy !== 100) tr.push('scale(' + red(k.sx/100,4) + ',' + red(k.sy/100,4) + ')');
    out.push('transform:' + (tr.length ? tr.join(' ') : 'none'));
  }
  if (usa.bl) out.push('filter:' + (k.bl ? 'blur(' + red(k.bl,2) + 'px)' : 'none'));
  return out;
}

function generarCSS(modo){
  const pfx = P.prefijo;
  const dur = red(P.duracion / 1000, 3) + 's';
  const rep = P.repetir === 'bucle' ? 'infinite' : '1';
  const previo = modo === 'preview';

  /* ES: En la vista previa el tiempo lo manejamos nosotros: la animación va
         pausada y se mueve con un `animation-delay` negativo. Como todas las
         capas duran lo mismo, un solo valor alcanza para mover todo junto, y
         lo que se ve es exactamente lo que después va a hacer el navegador. */
  const raiz = previo ? '#escena ' : '';
  const control = previo ? 'animation-play-state:paused;animation-delay:var(--seek,0s);' : '';
  let alcance = '';
  if (!previo && P.disparador === 'hover')  alcance = '.' + pfx + ':hover ';
  if (!previo && P.disparador === 'scroll') alcance = '.' + pfx + '.visible ';

  const out = [];
  P.capas.forEach((capa, i) => {
    if (!capa.kf.length) return;
    const kf = ordenar(capa.kf.slice());
    const ease = EASINGS[capa.ease] || EASINGS.suave;

    const usa = {
      op: kf.some(k => k.op !== 100),
      tr: kf.some(k => k.x || k.y || k.rot || k.sx !== 100 || k.sy !== 100),
      bl: kf.some(k => k.bl > 0),
    };

    if (usa.op || usa.tr || usa.bl){
      const reglas = [];
      if (usa.tr) reglas.push('transform-box:fill-box', 'transform-origin:' + (ORIGENES[capa.origen] || '50% 50%'));
      reglas.push('animation:' + pfx + '-k' + i + ' ' + dur + ' ' + ease + ' ' + rep + ' both');
      out.push(raiz + alcance + '.' + pfx + '-a' + i + '{' + reglas.join(';') + ';' + control + '}');
      out.push('@keyframes ' + pfx + '-k' + i + '{\n' +
        kf.map(k => '  ' + k.t + '% { ' + propsKf(k, usa).join('; ') + ' }').join('\n') + '\n}');
    }

    if (capa.trazo.on && capa.largo > 0){
      const L = capa.largo;
      const col = capa.trazo.color === 'auto'
        ? colorDe(porRuta(docLimpio.documentElement, capa.ruta))
        : capa.trazo.color;
      out.push(raiz + alcance + '.' + pfx + '-t' + i + '{stroke:' + col + ';stroke-width:' + capa.trazo.grosor +
        ';stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:' + L +
        ';animation:' + pfx + '-d' + i + ' ' + dur + ' ' + ease + ' ' + rep + ' both;' + control + '}');
      out.push('@keyframes ' + pfx + '-d' + i + '{\n' + kf.map(k =>
        '  ' + k.t + '% { stroke-dashoffset: ' + red(L * (1 - k.dib/100), 2) + '; fill-opacity: ' + red(k.rel/100, 3) + ' }'
      ).join('\n') + '\n}');
    }
  });

  // Las capas apagadas se ocultan sólo en la previa; el export las saca del SVG.
  if (previo) P.capas.forEach((c, i) => {
    if (!c.visible) out.push('#escena .' + pfx + '-a' + i + '{display:none}');
  });

  return out.join('\n');
}

function aplicarCSSPrevio(){
  let st = $('#cssPrevio');
  if (!st){ st = document.createElement('style'); st.id = 'cssPrevio'; document.head.appendChild(st); }
  st.textContent = generarCSS('preview');
  ponerTiempo(t, false);
}

/* ===========================================================================
   ES: Reproducción. Cada arranque se lleva un número: si empieza otro, el
       anterior se corta solo. Sin eso, aplicar un preset mientras corre deja
       dos bucles sumando y la animación va al doble de velocidad.
   =========================================================================== */

function ponerTiempo(ms, repintar){
  t = lim(ms, 0, P.duracion);
  $('#escena').style.setProperty('--seek', red(-t/1000, 4) + 's');
  const pc = P.duracion ? (t / P.duracion) * 100 : 0;
  $('#aguja').style.left = pc + '%';
  $('#reloj').textContent = (t/1000).toFixed(2) + 's · ' + Math.round(pc) + '%';
  if (repintar !== false){ pintarProps(); pintarPistas(); }
}

function arrancar(desde){
  if (!hayAnimacion()) return;
  reproduciendo = true;
  tIni = desde;
  t0 = performance.now();
  $('#btnPlay').textContent = '❚❚ Pausa';

  const mia = ++corrida;
  const paso = ahora => {
    if (!reproduciendo || mia !== corrida) return;
    let x = tIni + (ahora - t0);
    if (x >= P.duracion){
      if (P.repetir === 'bucle') x = x % P.duracion;
      else { x = P.duracion; reproduciendo = false; }
    }
    ponerTiempo(x, false);
    if (reproduciendo) requestAnimationFrame(paso);
    else parar();
  };
  requestAnimationFrame(paso);
}

function parar(){
  reproduciendo = false;
  corrida++;
  $('#btnPlay').textContent = '▶ Play';
  pintarProps(); pintarPistas();
}

/** El botón: alterna. */
function play(){
  if (reproduciendo) parar();
  else arrancar(t >= P.duracion ? 0 : t);
}

/** Los presets y el escalonado: siempre desde cero, nunca alternan. */
function repasar(){
  parar();
  ponerTiempo(0, false);
  arrancar(0);
}

/* ===========================================================================
   ES: Keyframes. Todo se edita en el punto donde está la aguja: si tocás algo
       y ahí no había keyframe, se crea. No hay que acordarse de ponerlo.
   =========================================================================== */

const tPc = () => P.duracion ? lim(Math.round((t / P.duracion) * 100), 0, 100) : 0;
const kfEn = (capa, pc) => capa.kf.find(k => k.t === pc) || null;

/* ES: Interpolación lineal, sólo para mostrar valores en el panel cuando la
       aguja cae entre dos keyframes. La curva real la aplica el navegador. */
function valoresEn(capa, pc){
  const kf = ordenar(capa.kf.slice());
  if (!kf.length) return Object.assign({}, DEF, { esKf:false });
  const exacto = kf.find(k => k.t === pc);
  if (exacto) return Object.assign({}, exacto, { esKf:true });
  if (pc <= kf[0].t) return Object.assign({}, kf[0], { esKf:false });
  if (pc >= kf[kf.length-1].t) return Object.assign({}, kf[kf.length-1], { esKf:false });

  let a = kf[0], b = kf[kf.length-1];
  for (let i = 0; i < kf.length - 1; i++){
    if (pc >= kf[i].t && pc <= kf[i+1].t){ a = kf[i]; b = kf[i+1]; break; }
  }
  const f = (pc - a.t) / (b.t - a.t || 1);
  const r = { esKf:false, t:pc };
  NUMS.forEach(p => r[p] = a[p] + (b[p] - a[p]) * f);
  return r;
}

function asegurarKf(capa, pc){
  const ya = kfEn(capa, pc);
  if (ya) return ya;
  const k = nuevoKf(pc, valoresEn(capa, pc));
  capa.kf.push(k);
  ordenar(capa.kf);
  return k;
}

function fijar(prop, valor, sinRepintar){
  const capa = P.capas[capaSel];
  if (!capa) return;
  const k = asegurarKf(capa, tPc());
  k[prop] = valor;
  const link = $('#linkEsc');
  if (link && link.dataset.on === '1'){
    if (prop === 'sx') k.sy = valor;
    if (prop === 'sy') k.sx = valor;
  }
  aplicarCSSPrevio();
  pintarPistas();
  if (!sinRepintar) pintarProps();
}

/* ===========================================================================
   ES: Movimientos listos. Son un punto de partida: dejan los keyframes puestos
       y desde ahí se toca lo que haga falta.
   =========================================================================== */

const PRESETS = {
  'Aparecer':       () => [ nuevoKf(0,{op:0}), nuevoKf(100) ],
  'Subir':          () => [ nuevoKf(0,{op:0,y:40}), nuevoKf(100) ],
  'Bajar':          () => [ nuevoKf(0,{op:0,y:-40}), nuevoKf(100) ],
  'Desde izq.':     () => [ nuevoKf(0,{op:0,x:-80}), nuevoKf(100) ],
  'Desde der.':     () => [ nuevoKf(0,{op:0,x:80}), nuevoKf(100) ],
  'Crecer':         () => [ nuevoKf(0,{op:0,sx:40,sy:40}), nuevoKf(100) ],
  'Achicarse':      () => [ nuevoKf(0,{op:0,sx:180,sy:180}), nuevoKf(100) ],
  'Girar y entrar': () => [ nuevoKf(0,{op:0,rot:-120,sx:60,sy:60}), nuevoKf(100) ],
  'Desenfoque':     () => [ nuevoKf(0,{op:0,bl:9,sx:112,sy:112}), nuevoKf(100) ],
  'Rebotar':        () => [ nuevoKf(0,{op:0,y:-70}), nuevoKf(58,{y:0}), nuevoKf(76,{y:-13}), nuevoKf(100) ],
  'Latido':         () => [ nuevoKf(0), nuevoKf(45,{sx:112,sy:112}), nuevoKf(100) ],
  'Flotar':         () => [ nuevoKf(0), nuevoKf(50,{y:-9}), nuevoKf(100) ],
  'Vibrar':         () => [ nuevoKf(0), nuevoKf(25,{rot:-6}), nuevoKf(50,{rot:0}), nuevoKf(75,{rot:6}), nuevoKf(100) ],
  'Girar sin fin':  () => [ nuevoKf(0,{rot:0}), nuevoKf(100,{rot:360}) ],
  'Dibujar trazo':  capa => {
    capa.trazo.on = true;
    return [ nuevoKf(0,{dib:0,rel:0}), nuevoKf(70,{dib:100,rel:0}), nuevoKf(100) ];
  },
};

const PRESET_EASE = {
  'Crecer':'rebote', 'Rebotar':'rebote', 'Girar y entrar':'rebote', 'Achicarse':'entrada',
  'Latido':'suave', 'Flotar':'suave', 'Vibrar':'suave', 'Girar sin fin':'lineal', 'Dibujar trazo':'suave',
};
const PRESET_BUCLE = ['Latido','Flotar','Vibrar','Girar sin fin'];

function aplicarPreset(nombre, aTodas){
  const objetivo = aTodas ? P.capas.slice() : (P.capas[capaSel] ? [P.capas[capaSel]] : []);
  if (!objetivo.length) return;

  objetivo.forEach(c => {
    c.kf = PRESETS[nombre](c);
    delete c.kfBase;   // los tiempos base del escalonado anterior ya no valen
    if (PRESET_EASE[nombre]) c.ease = PRESET_EASE[nombre];
    if (c.trazo.on && !puedeTrazo(porRuta(docLimpio.documentElement, c.ruta))) c.trazo.on = false;
  });

  if (PRESET_BUCLE.includes(nombre)){ P.repetir = 'bucle'; $('#inRep').value = 'bucle'; }
  ultimoPreset = nombre;

  montar();
  pintarTodo();
  repasar();
}

/**
 * ES: Escalonar. Cada capa arranca un poco después que la anterior, en vez de
 *     entrar todas juntas. En un logo de anillos es la diferencia entre "el
 *     dibujo aparece" y "el dibujo se arma".
 */
function escalonar(){
  let activas = P.capas.filter(c => c.kf.length);
  if (activas.length < 2) return;
  if ($('#inOrdenEsc').value === 'inverso') activas = activas.reverse();

  const n = activas.length;
  const reparto = 45;                    // % del tiempo que se reparte entre las capas
  const paso = reparto / (n - 1);
  const tramo = 100 - reparto;           // % que le queda a cada capa para su propio movimiento

  activas.forEach((c, i) => {
    const off = i * paso;
    // Se recalcula desde los tiempos originales para que escalonar dos veces no acumule.
    if (!c.kfBase) c.kfBase = c.kf.map(k => k.t);
    c.kf.forEach((k, j) => {
      const base = c.kfBase[j] !== undefined ? c.kfBase[j] : k.t;
      k.t = lim(Math.round(off + base * tramo / 100), 0, 100);
    });
    ordenar(c.kf);
  });

  aplicarCSSPrevio();
  pintarTodo();
  repasar();
}

/* ===========================================================================
   ES: Interfaz.
   =========================================================================== */

function pintarTodo(){ pintarCapas(); pintarProps(); pintarPistas(); aplicarCSSPrevio(); }

function pintarCapas(){
  const cont = $('#listaCapas');
  cont.innerHTML = '';
  $('#contadorCapas').textContent = P.capas.length || '';

  if (!P.capas.length){
    cont.innerHTML = '<p class="vacio">Abrí un SVG para empezar, o armá uno en la pestaña Crear.</p>';
    return;
  }

  P.capas.forEach((c, i) => {
    const el = porRuta(docLimpio.documentElement, c.ruta);
    const esGrupo = el && el.nodeName.toLowerCase() === 'g';
    const d = document.createElement('div');
    d.className = 'capa';
    d.dataset.sel = String(i === capaSel);
    d.dataset.visible = String(c.visible);
    d.innerHTML =
      '<span class="muestra" style="background:' + colorDe(el) + '"></span>' +
      '<span class="nom">' + esc(c.nombre) + '</span>' +
      (c.kf.length ? '<span class="cuenta">' + c.kf.length + '</span>' : '') +
      (esGrupo ? '<button class="icono" data-acc="abrir" title="Separar el grupo en capas sueltas">⤵</button>' : '') +
      '<button class="icono" data-acc="ver" title="Mostrar / ocultar">' + (c.visible ? '👁' : '⃠') + '</button>';

    d.onclick = e => {
      const acc = e.target.dataset && e.target.dataset.acc;
      if (acc === 'ver'){ c.visible = !c.visible; aplicarCSSPrevio(); pintarCapas(); return; }
      if (acc === 'abrir'){ abrirGrupo(i); return; }
      capaSel = i; pintarTodo();
    };
    d.onmouseenter = () => resaltar(i);
    d.onmouseleave = () => resaltar(-1);
    cont.appendChild(d);
  });
}

function abrirGrupo(i){
  const el = porRuta(docLimpio.documentElement, P.capas[i].ruta);
  const hijos = [...el.children].filter(esRenderizable);
  if (!hijos.length) return;
  const base = P.capas[i];
  P.capas.splice(i, 1, ...hijos.map((h, j) => capaNueva(h, j, base)));
  capaSel = i;
  montar();
  pintarTodo();
}

function resaltar(i){
  const r = $('#resalte');
  if (i < 0 || !refsPrev[i]){ r.style.display = 'none'; return; }
  const a = refsPrev[i].getBoundingClientRect();
  if (!a.width && !a.height){ r.style.display = 'none'; return; }
  const b = $('#marco').getBoundingClientRect();
  r.style.display = 'block';
  r.style.left = (a.left - b.left - 1) + 'px';
  r.style.top  = (a.top - b.top - 1) + 'px';
  r.style.width = a.width + 'px';
  r.style.height = a.height + 'px';
}

function filaProp(etiqueta, prop, min, max, paso, v, esKf){
  return '<div class="fila"' + (esKf ? '' : ' style="opacity:.72"') + '>' +
    '<label>' + etiqueta + '</label>' +
    '<input type="range" data-p="' + prop + '" min="' + min + '" max="' + max + '" step="' + paso + '" value="' + red(v,2) + '">' +
    '<input type="number" data-p="' + prop + '" min="' + min + '" max="' + max + '" step="' + paso + '" value="' + red(v,1) + '">' +
  '</div>';
}

function pintarProps(){
  const cont = $('#props');
  const capa = P.capas[capaSel];

  if (!capa){
    cont.innerHTML = '<p class="nota caja">Elegí una capa de la izquierda, o hacé clic sobre una forma del dibujo.</p>';
    return;
  }

  const pc = tPc();
  const v = valoresEn(capa, pc);
  const el = porRuta(docLimpio.documentElement, capa.ruta);
  const conTrazo = puedeTrazo(el);
  const linkeada = Math.round(v.sx) === Math.round(v.sy);

  let h = '';

  h += '<div class="bloque"><h2>Movimientos</h2><div class="presets">' +
    Object.keys(PRESETS).map(n => '<button data-preset="' + esc(n) + '">' + n + '</button>').join('') +
    '</div><button class="plano" id="btnTodas"' + (ultimoPreset ? '' : ' disabled') + '>' +
    (ultimoPreset ? 'Aplicar «' + esc(ultimoPreset) + '» a todas' : 'Aplicar a todas las capas') + '</button></div>';

  h += '<div class="bloque"><h2>Esta capa</h2>' +
    '<div class="fila"><label>Nombre</label><input type="text" id="inNombre" value="' + esc(capa.nombre) + '"></div>' +
    '<div class="fila"><label>Curva</label><select id="inEase">' +
      Object.keys(EASINGS).map(k => '<option value="' + k + '"' + (capa.ease === k ? ' selected' : '') + '>' + k + '</option>').join('') +
    '</select></div>' +
    '<div class="fila"><label title="El punto sobre el que gira y escala">Pivote</label><select id="inOrigen">' +
      Object.keys(ORIGENES).map(k => '<option value="' + k + '"' + (capa.origen === k ? ' selected' : '') + '>' + k + '</option>').join('') +
    '</select></div></div>';

  h += '<div class="bloque">' +
    (v.esKf
      ? '<h2 class="enKf">Keyframe en ' + pc + '%</h2>'
      : '<h2>Valores en ' + pc + '%</h2><p class="nota">Acá no hay keyframe. Si tocás algo, se crea uno en este punto.</p>') +
    filaProp('Opacidad','op',0,100,1,v.op,v.esKf) +
    filaProp('Mover X','x',-300,300,1,v.x,v.esKf) +
    filaProp('Mover Y','y',-300,300,1,v.y,v.esKf) +
    '<div class="fila"' + (v.esKf ? '' : ' style="opacity:.72"') + '>' +
      '<label>Escala</label>' +
      '<input type="range" data-p="sx" min="0" max="300" step="1" value="' + red(v.sx,2) + '">' +
      '<input type="number" data-p="sx" min="0" max="300" step="1" value="' + red(v.sx,1) + '">' +
      '<button class="icono" id="linkEsc" data-on="' + (linkeada ? '1' : '0') + '" title="Escalar ancho y alto juntos" style="opacity:' + (linkeada ? '1' : '.4') + '">🔗</button>' +
    '</div>' +
    filaProp('Escala Y','sy',0,300,1,v.sy,v.esKf) +
    filaProp('Rotación','rot',-720,720,1,v.rot,v.esKf) +
    filaProp('Desenfoque','bl',0,30,0.5,v.bl,v.esKf) +
  '</div>';

  h += '<div class="bloque"><h2>Dibujar el contorno</h2>';
  if (!conTrazo){
    h += '<p class="nota caja">Sólo anda sobre una forma suelta. Si esta capa es un grupo, separalo con ⤵ y elegí la forma de adentro.</p>';
  } else {
    h += '<div class="fila"><label>Activar</label><input type="checkbox" id="inTrazo"' + (capa.trazo.on ? ' checked' : '') + '></div>';
    if (capa.trazo.on){
      h += '<div class="fila"><label>Grosor</label>' +
             '<input type="range" id="inGrosor" min="0.2" max="12" step="0.2" value="' + capa.trazo.grosor + '">' +
             '<input type="number" id="inGrosorN" min="0.2" max="12" step="0.2" value="' + capa.trazo.grosor + '"></div>' +
           '<div class="fila"><label>Color</label>' +
             '<input type="color" id="inColorTrazo" value="' + (capa.trazo.color === 'auto' ? colorDe(el) : capa.trazo.color) + '">' +
             '<button class="chico" id="btnColorAuto" data-activo="' + (capa.trazo.color === 'auto') + '">igual al relleno</button></div>' +
           filaProp('Dibujado','dib',0,100,1,v.dib,v.esKf) +
           filaProp('Relleno','rel',0,100,1,v.rel,v.esKf) +
           (capa.largo
             ? '<p class="nota">Largo del contorno: ' + capa.largo + ' unidades.</p>'
             : '<p class="nota caja">No pude medir esta forma, así que el dibujado no va a salir.</p>');
    }
  }
  h += '</div>';

  cont.innerHTML = h;

  /* --- eventos del panel --- */
  $$('[data-preset]', cont).forEach(b => b.onclick = () => aplicarPreset(b.dataset.preset, false));
  $('#btnTodas').onclick = () => { if (ultimoPreset) aplicarPreset(ultimoPreset, true); };

  $('#inNombre').oninput  = e => { capa.nombre = e.target.value; capa.renombrada = true; pintarCapas(); pintarPistas(); };
  $('#inEase').onchange   = e => { capa.ease = e.target.value; aplicarCSSPrevio(); };
  $('#inOrigen').onchange = e => { capa.origen = e.target.value; aplicarCSSPrevio(); };

  const link = $('#linkEsc');
  link.onclick = () => {
    link.dataset.on = link.dataset.on === '1' ? '0' : '1';
    link.style.opacity = link.dataset.on === '1' ? '1' : '.4';
  };

  /* ES: Mientras se arrastra un slider NO se repinta el panel: repintarlo
         reemplaza el propio input y corta el arrastre a mitad de camino. */
  $$('input[data-p]', cont).forEach(inp => {
    inp.addEventListener('input', () => {
      const val = lim(parseFloat(inp.value) || 0, +inp.min, +inp.max);
      fijar(inp.dataset.p, val, true);
      espejar(cont, inp.dataset.p, val);
      if (link.dataset.on === '1'){
        if (inp.dataset.p === 'sx') espejar(cont, 'sy', val);
        if (inp.dataset.p === 'sy') espejar(cont, 'sx', val);
      }
    });
    inp.addEventListener('change', () => pintarProps());
  });

  const chk = $('#inTrazo');
  if (chk) chk.onchange = () => {
    capa.trazo.on = chk.checked;
    if (capa.trazo.on && !capa.kf.length) capa.kf = PRESETS['Dibujar trazo'](capa);
    montar(); pintarTodo();
  };
  const gr = $('#inGrosor'), grN = $('#inGrosorN');
  if (gr){
    const set = valor => {
      capa.trazo.grosor = lim(parseFloat(valor) || 1, 0.2, 12);
      gr.value = grN.value = capa.trazo.grosor;
      aplicarCSSPrevio();
    };
    gr.oninput = () => set(gr.value);
    grN.onchange = () => set(grN.value);
  }
  const col = $('#inColorTrazo');
  if (col) col.oninput = () => { capa.trazo.color = col.value; aplicarCSSPrevio(); };
  const auto = $('#btnColorAuto');
  if (auto) auto.onclick = () => {
    capa.trazo.color = capa.trazo.color === 'auto' ? col.value : 'auto';
    aplicarCSSPrevio(); pintarProps();
  };
}

function espejar(cont, prop, val){
  $$('[data-p="' + prop + '"]', cont).forEach(o => { o.value = o.type === 'number' ? red(val,1) : val; });
}

function pintarPistas(){
  const cont = $('#filas');
  cont.innerHTML = '';
  const pcAguja = tPc();

  P.capas.forEach((c, i) => {
    const f = document.createElement('div');
    f.className = 'pista';
    f.dataset.sel = String(i === capaSel);

    const rot = document.createElement('div');
    rot.className = 'rot';
    rot.textContent = c.nombre;
    rot.onclick = () => { capaSel = i; pintarTodo(); };
    rot.onmouseenter = () => resaltar(i);
    rot.onmouseleave = () => resaltar(-1);

    const carril = document.createElement('div');
    carril.className = 'carril';
    carril.dataset.tiene = String(c.kf.length > 0);

    carril.onpointerdown = e => {
      if (e.target !== carril) return;
      capaSel = i;
      const r = carril.getBoundingClientRect();
      ponerTiempo(lim((e.clientX - r.left) / r.width, 0, 1) * P.duracion, false);
      pintarTodo();
    };
    carril.ondblclick = e => {
      if (e.target !== carril) return;
      const r = carril.getBoundingClientRect();
      const pc = Math.round(lim((e.clientX - r.left) / r.width, 0, 1) * 100);
      capaSel = i;
      asegurarKf(c, pc);
      delete c.kfBase;
      ponerTiempo(pc / 100 * P.duracion, false);
      pintarTodo();
    };

    c.kf.forEach(k => {
      const d = document.createElement('div');
      d.className = 'kf';
      d.dataset.sel = String(i === capaSel && k.t === pcAguja);
      d.style.left = k.t + '%';
      d.title = k.t + '% · arrastralo para moverlo, doble clic para borrarlo';
      d.onpointerdown = e => {
        e.stopPropagation();
        capaSel = i;
        ponerTiempo(k.t / 100 * P.duracion, false);
        arrastrarKf(e, c, k, carril);
        pintarTodo();
      };
      d.ondblclick = e => {
        e.stopPropagation();
        c.kf.splice(c.kf.indexOf(k), 1);
        delete c.kfBase;
        pintarTodo();
      };
      carril.appendChild(d);
    });

    f.append(rot, carril);
    cont.appendChild(f);
  });
}

function arrastrarKf(e, capa, k, carril){
  const r = carril.getBoundingClientRect();
  delete capa.kfBase;
  const mover = ev => {
    k.t = lim(Math.round((ev.clientX - r.left) / r.width * 100), 0, 100);
    ordenar(capa.kf);
    ponerTiempo(k.t / 100 * P.duracion, false);
    aplicarCSSPrevio();
    pintarPistas();
  };
  const soltar = () => {
    window.removeEventListener('pointermove', mover);
    window.removeEventListener('pointerup', soltar);
    pintarTodo();
  };
  window.addEventListener('pointermove', mover);
  window.addEventListener('pointerup', soltar);
}

function pintarRegla(){
  const r = $('#regla');
  r.innerHTML = '';
  for (let i = 0; i <= 10; i++){
    const d = document.createElement('div');
    d.className = 'tick';
    d.style.left = (i * 10) + '%';
    if (i % 2 === 0) d.innerHTML = '<i>' + red(P.duracion / 1000 * i / 10, 2) + 's</i>';
    r.appendChild(d);
  }
}

/* ===========================================================================
   ES: Exportar.
   =========================================================================== */

function armarExport(modo){
  const css = generarCSS('export');
  const { svg } = construirSVG(true);

  if (modo === 'css') return css + '\n';

  if (modo === 'svg'){
    const clon = svg.cloneNode(true);
    const st = clon.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'style');
    st.textContent = '\n' + css + '\n';
    clon.insertBefore(st, clon.firstChild);
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(clon) + '\n';
  }

  const clon = svg.cloneNode(true);
  clon.setAttribute('class', P.prefijo);
  const marca = new XMLSerializer().serializeToString(clon).replace(/></g, '>\n<');
  let out = '<style>\n' + css + '\n</style>\n\n' + marca + '\n';

  if (P.disparador === 'scroll'){
    out += '\n<scr' + 'ipt>\n' +
      '// Arranca cuando el logo entra en pantalla.\n' +
      'new IntersectionObserver((entradas, obs) => entradas.forEach(e => {\n' +
      '  if (!e.isIntersecting) return;\n' +
      '  e.target.classList.add("visible");\n' +
      '  obs.unobserve(e.target);\n' +
      '}), { threshold: 0.3 }).observe(document.querySelector(".' + P.prefijo + '"));\n' +
      '</scr' + 'ipt>\n';
  }
  return out;
}

function textoExplica(modo){
  const p = P.prefijo;
  if (modo === 'svg') return 'Un archivo <code>.svg</code> con la animación adentro. Lo usás como cualquier imagen: <code>&lt;img src="' + p + '.svg"&gt;</code>, fondo CSS, lo que sea. Ojo: dentro de un <code>&lt;img&gt;</code> el navegador ignora el hover y el scroll, así que ahí sólo sirven «al cargar» y «en bucle».';
  if (modo === 'html') return 'El SVG pegado directo en tu página, con su CSS al lado. Es la opción con más control: funcionan el hover y el «al aparecer», y podés cambiarle los colores desde tu propio CSS.';
  return 'Sólo las reglas. Sirve si el SVG ya está puesto en tu página: envolvé cada forma en un <code>&lt;g class="' + p + '-a0"&gt;</code>, <code>' + p + '-a1</code>, etc., siguiendo el orden de las capas.';
}

function abrirExport(){
  if (!hayAnimacion()){ avisar('Todavía no hay nada animado'); return; }
  $('#dlg').showModal();
  refrescarExport();
}

function refrescarExport(){
  $('#salida').value = armarExport(modoExp);
  $('#explicaExp').innerHTML = textoExplica(modoExp);
  $('#btnDescargar').textContent = 'Descargar ' + P.prefijo + '.' + (modoExp === 'svg' ? 'svg' : modoExp === 'html' ? 'html' : 'css');
}

/* ===========================================================================
   ES: Guardar y abrir el proyecto.
   =========================================================================== */

function guardarProyecto(){
  descargar(P.prefijo + '.animador.json', JSON.stringify({ v:1, P }, null, 2), 'application/json');
}

function cargarProyecto(texto){
  let d;
  try { d = JSON.parse(texto); } catch(e){ avisar('Ese archivo no se puede leer'); return; }
  if (!d.P || !d.P.svg){ avisar('No parece un proyecto del animador'); return; }

  Object.assign(P, d.P);
  P.prefijo = limpiarPrefijo(P.prefijo);
  P.capas.forEach(c => {
    c.trazo = Object.assign({ on:false, grosor:2, color:'auto' }, c.trazo || {});
    c.kf = (c.kf || []).map(k => Object.assign({}, DEF, k));
  });

  vieneDelCreador = false;
  cargarSVG(P.svg, true);
  capaSel = P.capas.length ? 0 : -1;
  sincronizarCabecera();
  pintarRegla();
  pintarTodo();
  ponerTiempo(0);
}

function sincronizarCabecera(){
  $('#inDur').value = P.duracion / 1000;
  $('#inRep').value = P.repetir;
  $('#inTrig').value = P.disparador;
  $('#inMargen').value = P.margen;
  $('#inPrefijo').value = P.prefijo;
}

/* ===========================================================================
   ES: Eventos.
   =========================================================================== */

export function iniciarAnimador(){
  $('#btnAbrir').onclick = () => $('#fileSvg').click();
  $('#fileSvg').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      P.prefijo = limpiarPrefijo(f.name.replace(/\.svg$/i, '').replace(/[^a-zA-Z0-9]+/g, '-'));
      $('#inPrefijo').value = P.prefijo;
      vieneDelCreador = false;
      cargarSVG(r.result);
    };
    r.readAsText(f);
    e.target.value = '';
  };

  $('#btnPegar').onclick = () => { $('#dlgPegar').showModal(); $('#entrada').focus(); };
  $('#btnCerrarPegar').onclick = () => $('#dlgPegar').close();
  $('#btnUsarPegado').onclick = () => {
    const txt = $('#entrada').value.trim();
    if (!txt) return;
    vieneDelCreador = false;
    if (cargarSVG(txt)) $('#dlgPegar').close();
  };

  $('#btnCargarProy').onclick = () => $('#fileProy').click();
  $('#fileProy').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => cargarProyecto(r.result);
    r.readAsText(f);
    e.target.value = '';
  };
  $('#btnGuardar').onclick = guardarProyecto;

  $('#inDur').onchange = e => {
    P.duracion = lim(parseFloat(e.target.value) || 1, 0.2, 20) * 1000;
    e.target.value = P.duracion / 1000;
    pintarRegla(); aplicarCSSPrevio(); ponerTiempo(Math.min(t, P.duracion));
  };
  $('#inRep').onchange    = e => { P.repetir = e.target.value; aplicarCSSPrevio(); };
  $('#inTrig').onchange   = e => { P.disparador = e.target.value; };
  $('#inMargen').onchange = e => {
    P.margen = lim(parseFloat(e.target.value) || 0, 0, 200);
    if (docLimpio){ montar(); aplicarCSSPrevio(); }
  };
  $('#inFondo').onchange = e => { $('#marco').dataset.fondo = e.target.value; };
  $('#inTam').oninput = () => { if (docLimpio) ajustarMarco(); };

  $('#btnPlay').onclick = play;
  $('#btnInicio').onclick = () => { parar(); ponerTiempo(0); };
  $('#btnKf').onclick = () => {
    const c = P.capas[capaSel]; if (!c) return;
    asegurarKf(c, tPc()); delete c.kfBase; pintarTodo();
  };
  $('#btnBorrarKf').onclick = () => {
    const c = P.capas[capaSel]; if (!c) return;
    const k = kfEn(c, tPc()); if (!k) return;
    c.kf.splice(c.kf.indexOf(k), 1);
    delete c.kfBase;
    pintarTodo();
  };
  $('#btnEscalonar').onclick = escalonar;
  $('#btnLimpiar').onclick = () => {
    if (!hayAnimacion() || !confirm('¿Borro toda la animación?')) return;
    P.capas.forEach(c => { c.kf = []; c.trazo.on = false; delete c.kfBase; });
    ultimoPreset = '';
    montar(); pintarTodo(); ponerTiempo(0);
  };

  $('#regla').onpointerdown = e => {
    parar();
    const mover = ev => {
      const r = $('#regla').getBoundingClientRect();
      ponerTiempo(lim((ev.clientX - r.left) / r.width, 0, 1) * P.duracion);
    };
    mover(e);
    const soltar = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
  };

  $('#btnExportar').onclick = abrirExport;
  $('#btnCerrarDlg').onclick = () => $('#dlg').close();
  $$('.pestanaExp').forEach(b => b.onclick = () => {
    $$('.pestanaExp').forEach(x => { x.dataset.activo = 'false'; });
    b.dataset.activo = 'true';
    modoExp = b.dataset.modo;
    refrescarExport();
  });
  $('#inPrefijo').oninput = e => {
    P.prefijo = limpiarPrefijo(e.target.value);
    montar(); aplicarCSSPrevio(); refrescarExport();
  };
  $('#btnCopiar').onclick = async () => {
    avisar(await copiar($('#salida').value) ? 'Copiado' : 'No se pudo copiar');
  };
  $('#btnDescargar').onclick = () => {
    const tipos = { svg:'image/svg+xml', html:'text/html', css:'text/css' };
    descargar(P.prefijo + '.' + modoExp, armarExport(modoExp), tipos[modoExp]);
  };

  document.addEventListener('keydown', e => {
    if (tabActiva() !== 'animar') return;
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if ($('#dlg').open || $('#dlgPegar').open) return;
    if (e.code === 'Space'){ e.preventDefault(); play(); }
    else if (e.key === 'ArrowRight'){ e.preventDefault(); ponerTiempo(t + (e.shiftKey ? P.duracion/10 : P.duracion/100)); }
    else if (e.key === 'ArrowLeft'){ e.preventDefault(); ponerTiempo(t - (e.shiftKey ? P.duracion/10 : P.duracion/100)); }
    else if (e.key === 'Delete' || e.key === 'Backspace'){ $('#btnBorrarKf').click(); }
  });

  document.addEventListener('dragover', e => e.preventDefault());
  document.addEventListener('drop', e => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      irATab('animar');
      if (/\.json$/i.test(f.name)) cargarProyecto(r.result);
      else { vieneDelCreador = false; cargarSVG(r.result); }
    };
    r.readAsText(f);
  });

  window.addEventListener('resize', () => { if (docLimpio) ajustarMarco(); });

  pintarRegla();
}
