# Bitácora de uso de IA

**Herramienta:** Claude (Anthropic), en el chat de claude.ai.
**Fecha:** 8 de diciembre de 2026.
**Para qué la usé:** programar la escena a partir de mi idea (verbo, mito y comportamiento), revisar el repositorio de la clase como referencia y documentar el proyecto.

> Las secciones marcadas con ✍️ las completo yo con mis propias palabras.

---

## 1 · Qué le pedí

- Le di mi contexto (nivel, herramientas, lo que domino y lo que no) y las instrucciones del profesor ("Un gesto, un verbo").
- Le pedí que **antes de programar** resumiera lo que entendió y señalara lo ambiguo.
- Mi idea: el verbo **empujar**, inspirado en el mito de Sísifo. Empujas una piedra por una montaña empinada, entre más subes más difícil es sostenerla, y si dejas de scrollear demasiado tiempo te aplasta.
- Le pedí poco texto en pantalla (solo cómo se usa), el código listo para VS Code, README, créditos, esta bitácora y una cheat sheet.
- Le adjunté el ZIP del repositorio de la clase (S10-Interacciones-Scroll) como referencia.

## 2 · Qué aceptamos (decisiones y por qué)

| Decisión | Por qué |
|---|---|
| 2D con HTML + CSS + SVG, sin Three.js | La asignación pedía 2D o 3D, y no hay modelos 3D. En 2D el control de las formas es total y el rendimiento es más fácil de garantizar. |
| Sin GSAP | GSAP corre su propio loop. El criterio pide **un solo** `requestAnimationFrame`, así que el loop es el nuestro, como en `03-A-Flote`. |
| Evento `wheel` con `overflow: hidden` | Nada desborda: se cuenta el gesto, igual que en el ejercicio 02 de clase. |
| **Velocidad** del scroll → `map()` → empuje | El criterio pide que la velocidad compita contra una fuerza constante. La gravedad es esa fuerza. |
| La pendiente crece con la altura | Así se cumple "entre más subes, más difícil": la gravedad proyectada en la ladera crece. |
| Barra de aguante que se vacía al estar quieto | Hace que "parar" se vea y se sienta distinto de "soltar". Quieto pierde aguante; soltar lo recupera, pero pierdes altura. |
| Si llegas a la cima, la piedra vuelve a caer | Es fiel al mito: el castigo es eterno. |
| Estética de cerámica griega de figuras negras | Une el mito con la forma y el color. |
| Fuente Cinzel instalada con npm (`@fontsource/cinzel`) | No depende de internet y no genera errores en consola si no hay conexión. |
| Panel de datos oculto con la tecla D | Pedí no llenar la pantalla de texto, pero necesito mostrarle al profesor los números del `map()`. |
| Soporte táctil | Extra: en celular no hay rueda, así que deslizar el dedo hace lo mismo. |
| Colores en variables CSS que JavaScript también lee | Para cambiar un color en un solo lugar. |

## 3 · Qué se descartó o corrigió durante el proceso

- **Inclinación del cuerpo según la dirección a la piedra:** en lo empinado, Sísifo quedaba con los brazos levantados como si cargara la piedra en lugar de empujarla. Se cambió a una inclinación que depende de la pendiente (`INCLINACION_LLANO` → `INCLINACION_CIMA`).
- **Texto de instrucción negro:** quedaba encima del suelo negro y no se leía. Se cambió a color hueso.
- **Cipreses en forma de elipse:** se veían como manchas. Se redibujaron con punta.
- **La piedra rodaba muy lento al caer:** se redujo el arrastre para que la caída se sienta como caída.
- **El aguante se vaciaba en ~1 segundo arriba:** era injusto con el trackpad (hay que levantar los dedos para volver a scrollear). Se bajó `DRENA_MAX` de 0.9 a 0.6.
- **La viñeta roja desaparecía de golpe al aplastar:** ahora se suaviza y llega al máximo justo antes del golpe.
- **Lógica de "renacer":** había un caso en el que Sísifo podía quedarse visible en el lugar equivocado. Se agregó la bandera `cuerpo.devuelta`.

## 4 · Cómo se verificó (lo que probó la IA)

La IA lo probó en Chrome automatizado (Playwright, sin tarjeta gráfica) con eventos `wheel` simulados:

- `npm run build` sin errores ni advertencias.
- Consola sin errores ni mensajes durante todas las pruebas.
- Los tres modos responden: `empuja`, `quieto` (el aguante baja hasta aplastar) y `suelta` (baja la altura y recupera el aguante).
- Se llega a la cima con scroll rápido sostenido y la piedra vuelve a caer. Después de aplastar, renace al pie de la montaña.
- En celular (390 × 844), el deslizamiento táctil empuja.
- Con la CPU 4× más lenta y sin GPU, el promedio fue de ~18 ms por frame, con ~9 % de frames arriba de 20 ms. Sin la ralentización hubo menos de 1 %. **Esto falta confirmarlo en una computadora real** (ver abajo).

## 5 · ✍️ Lo que verifiqué yo

- [ ] Corrí `npm install`, `npm run dev` y `npm run build` en mi computadora.
- [ ] Probé con trackpad y con mouse de rueda. Ajusté: ______________________
- [ ] DevTools → Performance → CPU 4× → resultado: ______________________
- [ ] La consola está limpia.
- [ ] Entiendo y puedo explicar: el `map()` del empuje, por qué quieto ≠ soltar y por qué solo uso `transform` y `opacity`.

## 6 · ✍️ Reflexión

¿Qué cambié yo después de la IA y por qué? ¿Qué aprendí? ¿Qué haría distinto?

_______________________________________________________________
