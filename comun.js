/* ES: Lo que usan los dos módulos. */

export const $  = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export const lim = (v, a, b) => Math.min(b, Math.max(a, v));
export const red = (n, d = 2) => +(+n).toFixed(d);
export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** ES: Qué pestaña está a la vista. Lo lee todo el mundo, lo escribe app.js. */
export const tabActiva = () => document.body.dataset.tab;

export function irATab(cual){
  document.body.dataset.tab = cual;
  $$('[data-tab-btn]').forEach(b => { b.dataset.activo = String(b.dataset.tabBtn === cual); });
}

export function descargar(nombre, texto, tipo){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo }));
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

export async function copiar(texto){
  try { await navigator.clipboard.writeText(texto); return true; }
  catch(e){ return false; }
}

/** ES: Avisar sin cortar el trabajo: un cartelito que se va solo. */
export function avisar(texto){
  let n = $('#aviso');
  if (!n){
    n = document.createElement('div');
    n.id = 'aviso';
    document.body.appendChild(n);
  }
  n.textContent = texto;
  n.dataset.visible = 'true';
  clearTimeout(avisar._t);
  avisar._t = setTimeout(() => { n.dataset.visible = 'false'; }, 2200);
}
