/* ===========================================================================
   ES: Genera los PNG del ícono de la app. Se corre a mano cuando cambia el
       dibujo del ícono; no es parte de la app.

           node herramientas/iconos.js

       Sin dependencias: el ícono son rectángulos redondeados anidados, que se
       pueden rasterizar a mano, y el PNG se arma con el zlib que ya trae Node.
       Traer una librería de imágenes para dibujar cuatro cuadrados no se paga.
   =========================================================================== */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const SALIDA = path.join(__dirname, '..', 'iconos');

/* ES: El ícono de la herramienta, en coordenadas de 0 a 100. Es el logo de la
       app —marcos anidados— sin biseles: a 32px el relieve es ruido. */
const ANILLOS = [
  { x: 0,     y: 0,  w: 100,   h: 100, r: 22, c: [0x2f, 0x8d, 0x5c] },
  { x: 18.75, y: 20, w: 62.5,  h: 75,  r: 0,  c: [0x3f, 0x9a, 0xa4] },
  { x: 29.17, y: 40, w: 41.67, h: 50,  r: 0,  c: [0xaa, 0xa9, 0xa3] },
  { x: 39.58, y: 60, w: 20.83, h: 25,  r: 0,  c: [0xf0, 0xc5, 0x3c] },
];

/**
 * ES: ¿Está el punto dentro del rectángulo redondeado? En las esquinas se
 *     compara contra el círculo del radio; en el resto, contra la caja.
 */
function dentro(px, py, R){
  const x1 = R.x, y1 = R.y, x2 = R.x + R.w, y2 = R.y + R.h;
  if (px < x1 || px > x2 || py < y1 || py > y2) return false;
  const r = R.r;
  if (!r) return true;

  const cx = px < x1 + r ? x1 + r : px > x2 - r ? x2 - r : px;
  const cy = py < y1 + r ? y1 + r : py > y2 - r ? y2 - r : py;
  if (cx === px && cy === py) return true;
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
}

/**
 * ES: 4x4 muestras por píxel. Sin eso las esquinas redondeadas salen con
 *     escalones, que a 192px se ven.
 */
const MUESTRAS = 4;

function pintar(lado){
  const buf = Buffer.alloc(lado * lado * 4);
  const escala = 100 / lado;

  for (let y = 0; y < lado; y++){
    for (let x = 0; x < lado; x++){
      let r = 0, g = 0, b = 0, a = 0;

      for (let sy = 0; sy < MUESTRAS; sy++){
        for (let sx = 0; sx < MUESTRAS; sx++){
          const px = (x + (sx + 0.5) / MUESTRAS) * escala;
          const py = (y + (sy + 0.5) / MUESTRAS) * escala;

          // El último anillo que contiene al punto es el que se ve.
          let color = null;
          for (const R of ANILLOS) if (dentro(px, py, R)) color = R.c;
          if (!color) continue;
          r += color[0]; g += color[1]; b += color[2]; a += 255;
        }
      }

      const total = MUESTRAS * MUESTRAS;
      const i = (y * lado + x) * 4;
      const cubierto = a / 255;
      if (cubierto){
        buf[i]     = Math.round(r / cubierto);
        buf[i + 1] = Math.round(g / cubierto);
        buf[i + 2] = Math.round(b / cubierto);
      }
      buf[i + 3] = Math.round(a / total);
    }
  }
  return buf;
}

/* --- PNG ---------------------------------------------------------------- */

const CRC = (() => {
  const tabla = new Int32Array(256);
  for (let n = 0; n < 256; n++){
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabla[n] = c;
  }
  return datos => {
    let c = -1;
    for (const b of datos) c = tabla[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
  };
})();

function trozo(tipo, datos){
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  const cuerpo = Buffer.concat([Buffer.from(tipo, 'ascii'), datos]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(CRC(cuerpo));
  return Buffer.concat([largo, cuerpo, crc]);
}

function png(lado, pixeles){
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(lado, 0);
  ihdr.writeUInt32BE(lado, 4);
  ihdr[8] = 8;    // bits por canal
  ihdr[9] = 6;    // RGBA
  // 10, 11, 12 quedan en 0: deflate, filtro estándar, sin entrelazado

  // Cada fila lleva adelante su byte de filtro. 0 = sin filtrar.
  const crudo = Buffer.alloc(lado * (lado * 4 + 1));
  for (let y = 0; y < lado; y++){
    crudo[y * (lado * 4 + 1)] = 0;
    pixeles.copy(crudo, y * (lado * 4 + 1) + 1, y * lado * 4, (y + 1) * lado * 4);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    trozo('IHDR', ihdr),
    trozo('IDAT', zlib.deflateSync(crudo, { level: 9 })),
    trozo('IEND', Buffer.alloc(0)),
  ]);
}

/* --- a disco ------------------------------------------------------------ */

fs.mkdirSync(SALIDA, { recursive: true });

for (const lado of [180, 192, 512]){
  const archivo = path.join(SALIDA, `icono-${lado}.png`);
  fs.writeFileSync(archivo, png(lado, pintar(lado)));
  console.log('✓', path.relative(path.join(__dirname, '..'), archivo));
}

/* ES: El SVG va aparte: es el que usa la pestaña del navegador, donde se ve a
       16px y un PNG escalado queda sucio. */
fs.writeFileSync(path.join(SALIDA, 'icono.svg'),
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">\n'
  + ANILLOS.map(R =>
      `  <rect x="${R.x}" y="${R.y}" width="${R.w}" height="${R.h}" rx="${R.r}"`
      + ` fill="#${R.c.map(n => n.toString(16).padStart(2, '0')).join('')}"/>`
    ).join('\n')
  + '\n</svg>\n');
console.log('✓ iconos/icono.svg');
