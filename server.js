// Servidor estático mínimo, sin dependencias.
const http = require('http');
const fs = require('fs');
const path = require('path');

const RAIZ = __dirname;
const PUERTO = 4220;

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

http.createServer((req, res) => {
  let ruta = decodeURIComponent(req.url.split('?')[0]);
  if (ruta === '/') ruta = '/index.html';

  const archivo = path.join(RAIZ, path.normalize(ruta).replace(/^[/\\]+/, ''));
  if (!archivo.startsWith(RAIZ)) {
    res.writeHead(403).end('nope');
    return;
  }

  fs.readFile(archivo, (err, datos) => {
    if (err) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('no está');
      return;
    }
    res.writeHead(200, {
      'content-type': TIPOS[path.extname(archivo).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-store',
    });
    res.end(datos);
  });
}).listen(PUERTO, () => {
  console.log('Animador en http://localhost:' + PUERTO);
});
