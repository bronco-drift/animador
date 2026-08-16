# Logo — crear y animar

En vivo: **https://animador.vercel.app** (PWA — se instala desde el navegador y anda sin conexión)

Local:

```bash
node "C:\Users\MARCEL PC ASUS\Desktop\animador\server.js"
```

Después: http://localhost:4220

## Los archivos

| | |
|---|---|
| `index.html` | El armazón: las dos pestañas y los diálogos. |
| `estilo.css` | Todo el estilo, escritorio y teléfono. |
| `logo.js` | El creador: figuras, anillos, paletas. |
| `animador.js` | El animador: capas, keyframes, exportar. |
| `comun.js` | Lo que usan los dos (helpers, avisos, cambio de pestaña). |
| `app.js` | Los une, decide con qué arranca y registra el service worker. |
| `sw.js` · `manifest.json` · `iconos/` | Lo del PWA. |
| `herramientas/iconos.js` | Genera los PNG del ícono. Se corre a mano cuando cambia el dibujo. |
| `server.js` | Servidor estático local, Node puro, sin dependencias. No va al deploy. |

## Crear

Un logo es una **lista de figuras apiladas**: marcos anidados, rectángulo, círculo, polígono,
estrella y texto. Los marcos tipo Albers son una figura más, con toda su parametría adentro.

- **La lista va con el frente arriba**, como cualquier editor. El array interno está al revés
  —orden de dibujado, que es lo que pide el SVG— pero mostrarlo así hacía que la flecha
  "↑ subir uno" bajara la fila en pantalla.
- **Arrastrá las figuras en el dibujo** para acomodarlas, o escribí el número exacto: cada slider
  tiene su campo al lado.
- El orden se cambia con `⤒ ↑ ↓ ⤓` en el panel de propiedades.
- **Ctrl+Z / Ctrl+Shift+Z** deshacen y rehacen todo, incluido "Empezar de cero". Por eso Borrar
  no pregunta: el cartel molesta en las nueve de cada diez veces en que sí querés borrar, y lo
  que hace falta es poder volver.
- El **fondo del lienzo** es del editor, no del logo. Por defecto va en cuadros para que se vea
  que el archivo sale transparente; ponelo claro u oscuro para probar cómo queda sobre tu página.
- La composición se guarda sola en el navegador, y con **Guardar / Abrir** te llevás un `.json`
  para tener más de un logo.

La **prueba de legibilidad** (64/32/16) es para íconos de app, no para exportar. Se pliega con su
botón si no te sirve. Cuando sí importa, el que manda es el de 16.

### Texto

El SVG **no lleva la fuente adentro**: se dibuja con la que tenga la máquina que lo mira. Por eso
las opciones son pilas con reemplazo (`Helvetica, Arial, sans-serif`) y no nombres sueltos. Si vas
a usar una fuente propia, cargala en tu página y el texto la va a tomar solo — o pasá el texto a
curvas en un editor vectorial antes de publicarlo.

## Animar

Cada figura llega como **una capa**, y los anillos como una capa por anillo. El bisel viene adentro
de su anillo, no suelto: es su grosor, no una pieza aparte.

1. Elegís una capa y tocás un movimiento. Eso deja los keyframes puestos; desde ahí ajustás.
2. Si movés un slider donde no hay keyframe, se crea uno ahí.
3. **Escalonar** hace que las capas entren una atrás de la otra, y con el selector de al lado
   elegís si van de afuera hacia adentro o al revés.
4. Exportar.

### El ida y vuelta

Volvés a **Crear**, cambiás lo que sea, y le das a **Animar este logo** otra vez: la animación
queda como estaba. Sólo se reinicia si cambia la **cantidad** de figuras o de anillos, que ahí ya
no hay a qué capa devolverle los keyframes. El aviso de abajo te dice cuál de las dos pasó.

## Los tres formatos de salida

| | Para qué sirve | Hover / scroll |
|---|---|---|
| **SVG animado** | Un `.svg` con todo adentro. `<img src="logo.svg">`, fondo CSS, favicon. | no |
| **HTML + CSS** | El SVG pegado en la página. Más control, colores editables desde tu CSS. | sí |
| **Solo CSS** | Si el SVG ya está en tu página y sólo querés las reglas. | sí |

El **prefijo** del diálogo nombra las clases (`logo-a0`, `logo-a1`…). Cambialo si vas a tener más
de un logo animado en la misma página.

## Detalles que importan

- **Los tiempos van en % del total**, no en segundos. Cambiar la duración no rompe nada.
- **Cada capa se envuelve en un `<g>`** y la animación va sobre el `<g>`, no sobre la forma. Si la
  forma ya trae un `transform` propio (los biseles lo traen), animarla directo lo pisaría.
- **La vista previa es la animación real**, pausada y movida con `animation-delay` negativo.
- **El bisel** son cuatro trapecios exactos entre el anillo y el de adentro, sin prolongar las
  diagonales. Prolongarlas tapaba la lúnula de las esquinas redondeadas, pero con anillos
  descentrados el trapecio se cerraba en moño. Ahora la lúnula se tapa encogiendo el rectángulo
  interior su propio radio.
- La ventana necesita 900px para los tres paneles. Entre 700 y 900 scrollea en horizontal; abajo
  de 700 pasa a una columna con los paneles alternados.

## Deploy

```bash
vercel deploy --prod --yes
```

Cuenta **bronco-drift** (`broncodrift-8458`), proyecto `bronco-s-projects/animador`. Es estático:
no hay build. `server.js`, `herramientas/` y este archivo quedan afuera por `.vercelignore`.

Si cambiás archivos de la app, subile el número a `VERSION` en `sw.js` para que el service worker
tire la caché vieja.

## Atajos

**Crear** — `Ctrl+Z` deshacer · `Ctrl+Shift+Z` rehacer · `Supr` borrar la figura seleccionada

**Animar** — `Espacio` play · `←` `→` mover la aguja (con Shift, de a 10%) · `Supr` borrar el
keyframe de la aguja · doble clic en un carril = keyframe nuevo · doble clic en un keyframe =
borrarlo
