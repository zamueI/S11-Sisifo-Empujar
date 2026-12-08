# Sísifo · Empujar

**Un gesto, un verbo.** Asignación del curso *Render Web*: Interacción y Renderizado Web Avanzado (CENTRO).

> Verbo: **empujar**. Sísifo empuja una piedra cuesta arriba. El scroll no ilustra el empuje: **es** el empuje.
> Entre más alto llegas, más empinada es la montaña y más cuesta. Si dejas de empujar demasiado tiempo, la piedra te aplasta.

Escena 2D hecha solo con **HTML, CSS, SVG y JavaScript** (sin Three.js ni GSAP). La estética se inspira en la cerámica griega de figuras negras: fondo terracota, siluetas negras, detalles "incisos" en color hueso y grecas arriba y abajo.

---

## Contenido

- [Cómo correrlo](#cómo-correrlo)
- [Controles](#controles)
- [Cómo cumple cada criterio](#cómo-cumple-cada-criterio)
- [Cómo funciona (explicado)](#cómo-funciona-explicado)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Comprobar el rendimiento](#comprobar-el-rendimiento)
- [Subirlo a GitHub](#subirlo-a-github)
- [Si algo no funciona](#si-algo-no-funciona)
- [Bitácora de IA](#bitácora-de-ia)
- [Créditos](#créditos)

---

## Cómo correrlo

Necesitas **Node.js 20.19 o más nuevo** (o 22.12+). Revisa tu versión con `node -v`.

Abre la carpeta del proyecto en VS Code y, en la terminal (PowerShell):

```powershell
npm install        # solo la primera vez: instala Vite y la fuente
npm run dev        # abre http://localhost:5173
```

Para generar la versión final (carpeta `dist/`):

```powershell
npm run build
npm run preview    # sirve la carpeta dist/ en http://localhost:4173
```

> Abrir `index.html` con doble clic **no funciona**: los módulos de JavaScript necesitan un servidor. Usa `npm run dev`.

---

## Controles

| Gesto | Qué pasa |
|---|---|
| **Scroll ↓** (en trackpad con scroll natural: dedos hacia arriba) | **Empujas.** La piedra sube y rueda, y Sísifo camina y levanta polvo. Entre más rápido scrolleas, más fuerte empujas. |
| **Quieto** | **Aguantas.** Sísifo tiembla, la piedra resbala despacio contra él, la barra de aguante se vacía y la pantalla se tiñe de rojo. Si llega a 0, la piedra lo aplasta y rueda hasta abajo. |
| **Scroll ↑** | **Sueltas.** Sísifo baja de espaldas con la piedra (tan rápido como tu gesto) y recupera el aguante, pero pierde altura. |
| **Celular** | Desliza el dedo hacia arriba para empujar y hacia abajo para soltar. |
| **Tecla D** | Muestra u oculta el panel de datos (deltaY, modo, velocidad, empuje, gravedad, pendiente, altura y aguante). |

Si llegas a la cima, Sísifo se aparta y la piedra vuelve a rodar hasta abajo. Como en el mito, nunca se gana: se vuelve a empezar.

---

## Cómo cumple cada criterio

| Criterio | Dónde está |
|---|---|
| **Concepto**: el gesto es la acción del verbo | Scroll hacia abajo = la mano empuja hacia adelante = la piedra sube. La fuerza del gesto es la fuerza del empuje. El verbo se entiende sin texto: hay una piedra, una cuesta y un cuerpo inclinado contra ella. |
| **Fuerza constante** | `GRAVEDAD` (sección 2 de `main.js`). Siempre jala la piedra cuesta abajo, proyectada en la ladera: `GRAVEDAD × sen(pendiente)`. |
| **Mecánica**: un valor del scroll pasa por `map()` a un atributo visual | La **velocidad** del scroll (px/s) → `map(velGesto, 0, VEL_SCROLL_MAX, 0, EMPUJE_MAX)` → fuerza de empuje → posición y giro de la piedra (`transform: translate() rotate()`). El `clamp()` deja la velocidad dentro de su rango, así que el empuje nunca pasa de `EMPUJE_MAX`. Está en la sección 10, `actualizarFisica()`. |
| **Dirección 1**: abajo | Empuja: la piedra sube, gira, Sísifo camina y sale polvo de sus pies. |
| **Dirección 2**: quieto | Aguanta: tiembla, la piedra resbala, el aguante baja (más rápido entre más alto) y aparece la viñeta roja. Al final, lo aplasta. |
| **Dirección 3**: arriba | Suelta: baja caminando de espaldas, la piedra rueda hacia atrás y el aguante se recupera. |
| **Ejecución**: elementos diseñados para el verbo | La piedra es enorme (más alta que él) y de color hueso para leerse sobre el negro. Sísifo está armado por piezas que se inclinan según la pendiente, y la montaña se empina visiblemente. |
| **60 fps · solo transform y opacity** | Todo lo que se mueve usa `transform` (o el atributo `transform` de SVG) u `opacity`. La montaña se dibuja una vez y nunca se re-dibuja: la cámara mueve la capa completa con `transform`. |
| **60 fps · el evento solo guarda números** | Los eventos `wheel` y `touchmove` solo suman en `wheelData.frame`. **Un solo** `requestAnimationFrame` (sección 13) lee, calcula y dibuja. |
| **60 fps · CPU 4× más lento** | Ver [Comprobar el rendimiento](#comprobar-el-rendimiento). |

---

## Cómo funciona (explicado)

La cadena es la misma de la clase S10:

```
leer el input  →  normalizar  →  mapear  →  suavizar  →  dibujar
```

### 1 · Leer (en el evento)

```js
document.addEventListener('wheel', (event) => {
  const factor = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
  wheelData.deltaY = event.deltaY * factor;   // positivo = scroll hacia abajo
  wheelData.frame += wheelData.deltaY;        // solo sumamos
});
```

Nada desborda (`overflow: hidden`): la página no se mueve, así que usamos `wheel` y no `scroll`.

### 2 · Medir el gesto (una vez por frame)

`leerGesto(dt)` toma lo que se juntó, calcula la **velocidad** (`|d| / dt`), la suaviza con `COF` y decide el **modo**:

- Si pasaron más de `PAUSA` segundos sin eventos → `'quieto'`
- Si el último gesto fue positivo → `'empuja'`; si fue negativo → `'suelta'`

### 3 · Mapear y competir contra la fuerza constante

```js
empuje = map(velGesto, 0, VEL_SCROLL_MAX, 0, EMPUJE_MAX);          // el gesto
const aceleracion = empuje - gravedadAhora - FRICCION * roca.v;   // contra la gravedad
roca.v += aceleracion * dt;
roca.s += roca.v * dt;
```

`roca.s` es la distancia recorrida sobre la ladera. La pendiente crece con `s` (`pendienteEn(s)`), así que `gravedadAhora` también crece: arriba necesitas scrollear más rápido para avanzar.

### 4 · El aguante (quieto ≠ soltar)

- **Quieto:** `aguante -= DRENA_MAX × esfuerzo × dt`. El `esfuerzo` va de 0 al pie de la montaña a 1 en la cima.
- **Soltar:** `aguante += RECUPERA_SOLTANDO × dt`, pero la piedra baja.
- **Empujar:** recupera poco a poco.
- Si `aguante` llega a 0, el estado cambia a `'rodando'`: la piedra cae sola y, al alcanzar a Sísifo, lo aplasta con `scale()` y `rotate()`.

### 5 · Dibujar (solo transform y opacity)

- **Piedra:** `translate(x, y) rotate(giro)`. El giro es `distancia / radio`, así que rueda sin patinar.
- **Sísifo:** cada parte del cuerpo es un `<g>` de SVG con `translate` + `rotate`. Las piernas y los brazos usan **IK de dos huesos** (`resolverIK`): se da dónde está la cadera y dónde debe ir el pie (sobre la ladera), y la función calcula dónde queda la rodilla. Con los brazos y la piedra pasa lo mismo.
- **Cámara:** el `#mundo` completo se mueve con `translate() scale()`. Lo lejano (montañas de fondo, sol) se mueve menos: *parallax*.

### Estados

```
jugando ──(aguante = 0)──▶ rodando ──(llega abajo)──▶ renacer ──▶ jugando
   └──(llega a la cima)──▶ cima ──▶ rodando
```

---

## Estructura del proyecto

```
S11-Sisifo-Empujar/
├── index.html          ← la escena: capas, Sísifo (SVG por piezas), la piedra y el texto
├── package.json        ← dependencias: vite y @fontsource/cinzel
├── public/
│   └── favicon.svg
├── src/
│   ├── main.js         ← toda la lógica, dividida en 13 secciones numeradas
│   └── style.css       ← colores (variables), capas y diseño responsivo
├── README.md           ← este archivo
├── CREDITOS.md
├── BITACORA_IA.md
└── CHEATSHEET.md       ← dónde cambiar colores, textos, tiempos y animaciones
```

Secciones de `src/main.js`:

| # | Sección | Qué hace |
|---|---|---|
| 1 | Referencias al DOM | `getElementById` de todo lo que se anima |
| 2 | Constantes de diseño | **Los números que puedes tocar** |
| 3 | Utilidades | `map()`, `clamp()`, `suavizar()` |
| 4 | La montaña | El perfil de la ladera y su pendiente |
| 5 | Dibujar montaña y fondo | Se ejecuta **una sola vez** |
| 6 | Polvo | 16 partículas que se reciclan |
| 7 | Estado | Variables que cambian durante el juego |
| 8 | Input | Eventos `wheel`, `touch`, tecla D y `resize` |
| 9 | Gesto | Velocidad, dirección y modo |
| 10 | Física | Gravedad contra empuje y el aguante |
| 11 | Sísifo | Pose, pasos, brazos y aplastado |
| 12 | Dibujar | Cámara, piedra, viñeta y barra |
| 13 | Loop | El único `requestAnimationFrame` |

---

## Comprobar el rendimiento

1. Corre `npm run build` y luego `npm run preview` (el modo de producción es el que cuenta).
2. En Chrome abre DevTools (`F12`) y ve a **Performance**. En el engrane ⚙ pon **CPU: 4× slowdown**.
3. Presiona **Record**, scrollea unos 10 segundos (empuja, para, suelta) y detén la grabación.
4. Revisa que en la fila **Frames** no haya cuadros rojos largos y que la **Console** no tenga errores.
5. También puedes activar **DevTools → Rendering → Frame Rendering Stats** para ver los fps en vivo.

Decisiones de rendimiento:

- Solo se animan `transform` y `opacity`. No se cambia ningún `width`, `top`, `left` ni color en el loop.
- La montaña (el SVG más grande) se dibuja una vez y queda en su propia capa (`will-change: transform`).
- No se crean elementos durante el juego: el polvo usa 16 `<div>` reciclados.
- El panel de datos (tecla D) solo escribe texto cuando está visible.
- La física se multiplica por `dt`: se comporta igual a 60 Hz que a 120 Hz.

---

## Subirlo a GitHub

Crea el repositorio vacío en GitHub (sin README) y luego, en PowerShell, dentro de la carpeta del proyecto:

```powershell
git init
git add .
git commit -m "Sísifo: empujar con el scroll"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/S11-Sisifo-Empujar.git
git push -u origin main
```

El `.gitignore` ya excluye `node_modules/` y `dist/`. Tu profesor solo necesita clonar el repo y correr `npm install` y `npm run dev`.

---

## Si algo no funciona

| Síntoma | Qué revisar |
|---|---|
| `npm install` falla | Tu versión de Node: `node -v`. Necesitas 20.19+ o 22.12+. |
| `npm : No se puede cargar el archivo ... la ejecución de scripts está deshabilitada` | Es una política de PowerShell. Corre `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, responde `S` y abre otra terminal. |
| `Failed to resolve import "@fontsource/cinzel/600.css"` | No corriste `npm install` en esta carpeta. |
| La página abre en otro puerto (`:5174`…) | Quedó un servidor corriendo. `Ctrl + C` en la terminal anterior. |
| Scrolleo y no pasa nada | Abre la consola (`F12` → Console) y busca errores en rojo. Revisa que estés viendo el puerto que dice la terminal. Presiona **D**: si `deltaY` no cambia al scrollear, el evento no está llegando. |
| Con el mouse de rueda casi no sube | Es normal que la rueda mande pocos eventos grandes. Gira más rápido o baja `VEL_SCROLL_MAX` (ver CHEATSHEET). |
| Te aplasta muy rápido / muy lento | Ajusta `DRENA_MAX` y `PAUSA` (ver CHEATSHEET). |
| En Firefox la rueda empuja muy poco | Firefox puede mandar la rueda en líneas (`deltaMode` 1). El código ya lo convierte × 16. |

---

## Bitácora de IA

Usé Claude (Anthropic) como asistente para programar esta pieza. El detalle completo, con qué consulté, qué acepté, qué descarté y por qué, está en **[BITACORA_IA.md](BITACORA_IA.md)**.

## Créditos

Ver **[CREDITOS.md](CREDITOS.md)**.
