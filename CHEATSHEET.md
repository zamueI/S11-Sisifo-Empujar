# Cheat sheet · Sísifo · Empujar

Guarda el archivo y Vite recarga solo (con `npm run dev` corriendo). Presiona **D** para ver los números en vivo.

## Colores → `src/style.css`, arriba, en `:root`

| Variable | Qué pinta |
|---|---|
| `--terracota-claro` / `--terracota` / `--terracota-oscuro` | El cielo (degradado de arriba a abajo). `--terracota` también colorea las líneas de la montaña. |
| `--negro` | La montaña, Sísifo y las grecas |
| `--negro-atras` | El brazo y la pierna de atrás |
| `--hueso` | La piedra, el sol, el texto, el polvo y la barra de aguante |
| `--rojo-anadido` | El taparrabo |
| `--alerta` | La viñeta y la barra cuando se acaba el aguante |
| `--lejana-1` / `--lejana-2` | Las montañas del fondo |

JavaScript lee estas variables, así que **no hay colores repetidos en `main.js`**.

## Textos → `index.html`

| Qué | Dónde |
|---|---|
| Instrucción (rueda) | `<span class="con-rueda">scroll ↓ empuja · ↑ suelta</span>` |
| Instrucción (celular) | `<span class="con-dedo">…</span>` |
| Título de la pestaña | `<title>` |
| Fuente | `--fuente` en `style.css`. Para usar otra fuente de npm, cambia también el `import '@fontsource/…'` en la línea 2 de `main.js`. |

## Dificultad y tiempos → `src/main.js`, sección **2 · Constantes de diseño**

| Constante | Qué hace | Más alto = |
|---|---|---|
| `GRAVEDAD` (620) | La fuerza constante | Más difícil subir |
| `EMPUJE_MAX` (820) | Fuerza máxima del gesto | Más fácil |
| `VEL_SCROLL_MAX` (2400) | px/s de scroll que ya cuentan como "empujar con todo" | Hay que scrollear más rápido |
| `PENDIENTE_INICIO` / `PENDIENTE_CIMA` (3° / 58°) | Qué tan empinada es la montaña al pie y en la cima | Más empinada |
| `LARGO` (4200) | Largo de la montaña | Más tiempo para llegar |
| `FRICCION` (2.6) | Frena la piedra | Se siente más pesada |
| `PAUSA` (0.2 s) | Cuánto sin scroll cuenta como "paraste" | Más tolerante |
| `DRENA_MAX` (0.6/s) | Qué tan rápido te aplasta si paras (en la cima) | Te aplasta más rápido |
| `RECUPERA_SOLTANDO` (1.0/s) | Qué tan rápido recuperas el aguante al soltar | Recuperas más rápido |
| `BAJADA_MIN` / `BAJADA_MAX` | Velocidad al bajar con scroll ↑ | Bajas más rápido |
| `COF` (0.15) | Suavizado del gesto | Responde más rápido, pero más nervioso |
| `RADIO` (90) | Tamaño de la piedra (cámbialo también en `index.html`: `r="90"` y el `viewBox`, y en `style.css`: el tamaño de `#piedra`) | Piedra más grande |

## Animaciones → `src/main.js`

| Qué | Dónde (busca con `Ctrl + F`) |
|---|---|
| **El map principal** (velocidad → empuje) | `empuje = map(velGesto` (sección 10) |
| Qué pasa al estar quieto | `gesto.modo === 'quieto'` (sección 10) |
| Qué pasa al soltar | `// ↑ Sueltas` (sección 10) |
| Cuánto se agacha Sísifo | `INCLINACION_LLANO` / `INCLINACION_CIMA` (sección 2) |
| Temblor de Sísifo | `temblor = map(1 - aguante` (sección 11) |
| Aplastado (qué tan plano queda) | `scale(${(1 + 0.5 * k)` y `(1 - 0.86 * k)` (sección 11) |
| Cuánto polvo sale | `relojPolvo = map(` (sección 11) |
| Velocidad de la cámara | `const rapidez =` (sección 12) |
| Dónde queda la piedra en pantalla | `anclaX` y `H * 0.58` (sección 12) |
| Sacudida al aplastar | `sacudida = 1` (sección 10) y `* 22` / `* 16` (sección 12) |
| Viñeta roja | `objetivoVineta = clamp(map(aguante, 0.75, 0` (sección 12) |
| Parallax del fondo | `* 0.12` y `* 0.1` en `lejanas.style.transform` (sección 12) |
| Cuándo aparece la instrucción | `const mostrar =` (sección 12) |

## Respuestas rápidas para el profe

- **¿Cuál es tu fuerza constante?** La gravedad: `GRAVEDAD × sen(pendiente)` jala la piedra cuesta abajo.
- **¿Qué valor del scroll usas?** La **velocidad** (px/s): `|deltaY acumulado| / dt`, suavizada con `COF`.
- **¿Cuál es tu `map()`?** Entrada de 0 a `VEL_SCROLL_MAX` px/s → salida de 0 a `EMPUJE_MAX` de fuerza. El `clamp` deja la entrada dentro de su rango.
- **¿Por qué quieto ≠ arriba?** Quieto aguantas y pierdes aguante (el riesgo es que te aplaste). Arriba sueltas: pierdes altura, pero recuperas aguante.
- **¿Por qué 60 fps?** El evento solo suma números, hay un solo `requestAnimationFrame` y solo se animan `transform` y `opacity`. La física va × `dt`.
- **¿Por qué no `scroll`?** Porque nada desborda: `window.scrollY` siempre vale 0. El gesto llega por `wheel`.
