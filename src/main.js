import './style.css';
import '@fontsource/cinzel/600.css';   // la fuente viene instalada con npm: no depende de internet

/* =============================================================================
   SÍSIFO · EMPUJAR
   Verbo: empujar. El scroll no ilustra el verbo: lo hace.

   Fuerza constante:  la GRAVEDAD jala la piedra cuesta abajo.
   Lo que compite:    la VELOCIDAD del scroll pasa por map() y se vuelve EMPUJE.

   ↓ scroll   → empujas: la piedra sube, Sísifo camina, levanta polvo.
   quieto     → aguantas: tiembla, la piedra resbala, el aguante se vacía… y te aplasta.
   ↑ scroll   → sueltas: bajas de espaldas con la piedra y recuperas aliento.

   Cadena (igual que en clase):
   leer el input → normalizar → mapear → suavizar → dibujar
   El evento SOLO guarda números. Un SOLO requestAnimationFrame calcula y dibuja.
   ========================================================================== */


// 1. Referencias al DOM ---------------------------------------------------------------
const mundo = document.getElementById('mundo');
const montana = document.getElementById('montana');
const lejanas = document.getElementById('lejanas');
const sol = document.getElementById('sol');
const piedra = document.getElementById('piedra');
const sisifo = document.getElementById('sisifo');
const polvoCapa = document.getElementById('polvo');
const vineta = document.getElementById('vineta');
const destello = document.getElementById('destello');
const aguanteRelleno = document.getElementById('aguante-relleno');
const aguanteAlerta = document.getElementById('aguante-alerta');
const instruccion = document.getElementById('instruccion');
const hud = document.getElementById('hud');

// Las partes del cuerpo de Sísifo (cada una es un <g> del SVG)
const parte = {
  torso: document.getElementById('torso'),
  musloA: document.getElementById('muslo-a'),
  piernaA: document.getElementById('pierna-a'),
  pieA: document.getElementById('pie-a'),
  musloB: document.getElementById('muslo-b'),
  piernaB: document.getElementById('pierna-b'),
  pieB: document.getElementById('pie-b'),
  brazoA: document.getElementById('brazo-a'),
  antebrazoA: document.getElementById('antebrazo-a'),
  brazoB: document.getElementById('brazo-b'),
  antebrazoB: document.getElementById('antebrazo-b'),
};

const hudCampo = {
  delta: document.getElementById('hud-delta'),
  modo: document.getElementById('hud-modo'),
  vel: document.getElementById('hud-vel'),
  empuje: document.getElementById('hud-empuje'),
  gravedad: document.getElementById('hud-gravedad'),
  pendiente: document.getElementById('hud-pendiente'),
  altura: document.getElementById('hud-altura'),
  aguante: document.getElementById('hud-aguante'),
};
// -------------------------------------------------------------------------------------


// 2. Constantes de diseño (las que puedes tocar) --------------------------------------
// Unidades del "mundo": 1 unidad = 1 px cuando la cámara tiene escala 1.

// La montaña
const LARGO = 4200;              // largo de la ladera, medido sobre la superficie
const PENDIENTE_INICIO = 3;      // grados al pie de la montaña (casi plano)
const PENDIENTE_CIMA = 58;       // grados en la cima (muy empinado)
const CURVA_PENDIENTE = 1.4;     // > 1: la pendiente crece más hacia el final

// La piedra y la física
const RADIO = 90;                // radio de la piedra
const GRAVEDAD = 620;            // FUERZA CONSTANTE (unidades/s²). Cuesta abajo jala GRAVEDAD × sen(pendiente)
const EMPUJE_MAX = 820;          // empuje cuando scrolleas a VEL_SCROLL_MAX o más rápido
const VEL_SCROLL_MAX = 2400;     // px/s de scroll que ya cuentan como "empujar con todo"
const FRICCION = 2.6;            // frena la piedra: sin ella aceleraría para siempre
const BAJADA_MIN = 40;           // velocidad de bajada con un scroll ↑ muy suave
const BAJADA_MAX = 380;          // velocidad de bajada con un scroll ↑ rápido
const PAUSA = 0.2;               // segundos sin eventos para considerar que "paraste"
const COF = 0.15;                // suavizado de la velocidad del gesto (la cruda parpadea)

// El aguante (de 1 a 0). Si llega a 0, la piedra te aplasta.
const DRENA_MAX = 0.6;           // cuánto aguante pierdes por segundo quieto EN LA CIMA (al pie casi nada)
const RECUPERA_EMPUJANDO = 0.3;  // por segundo mientras empujas
const RECUPERA_SOLTANDO = 1.0;   // por segundo mientras bajas (scroll ↑)

// El cuerpo (medidas del dibujo, no las cambies sin cambiar el SVG del index.html)
const CADERA = 80;               // altura de la cadera sobre el suelo
const MUSLO = 44;
const PIERNA = 44;
const TORSO = 58;
const BRAZO = 34;
const ANTEBRAZO = 34;
const ALCANCE = 60;              // distancia ideal del hombro a la piedra
const PASO = 22;                 // largo del paso
const INCLINACION_LLANO = 55;    // grados que se agacha empujando en el llano
const INCLINACION_CIMA = 40;     // grados que se agacha empujando en la parte más empinada
// -------------------------------------------------------------------------------------


// 3. Funciones de utilidad ------------------------------------------------------------
// map(): convierte un valor de un rango a otro
function map(valor, inMin, inMax, outMin, outMax) {
  const t = (valor - inMin) / (inMax - inMin);
  return outMin + t * (outMax - outMin);
}

// clamp(): mantiene un valor entre un mínimo y un máximo
function clamp(valor, min, max) {
  return Math.min(max, Math.max(min, valor));
}

// suavizar(): acerca "actual" a "objetivo". k = qué tan rápido. Igual a 60 que a 120 Hz.
function suavizar(actual, objetivo, k, dt) {
  return actual + (objetivo - actual) * (1 - Math.exp(-k * dt));
}

const aRad = (grados) => grados * Math.PI / 180;
const aGrados = (rad) => rad * 180 / Math.PI;

// Números al azar pero siempre los mismos (para que la montaña se vea igual en cada carga)
let semilla = 7;
function azar() {
  semilla = (semilla * 16807) % 2147483647;
  return semilla / 2147483647;
}
// -------------------------------------------------------------------------------------


// 4. La montaña: un perfil que se empina --------------------------------------------
// Se calcula UNA vez: guardamos puntos cada DS unidades de ladera.
const DS = 8;
const N = Math.round(LARGO / DS) + 1;
const perfilX = new Float32Array(N);
const perfilY = new Float32Array(N);

// Pendiente (en radianes) en el punto s de la ladera. Aquí está el "entre más subes, más difícil".
function pendienteEn(s) {
  const t = clamp(s / LARGO, 0, 1);
  return aRad(PENDIENTE_INICIO + (PENDIENTE_CIMA - PENDIENTE_INICIO) * Math.pow(t, CURVA_PENDIENTE));
}

(function construirPerfil() {
  let x = 0;
  let y = 0;   // en pantalla, y crece hacia ABAJO: subir es restar
  for (let i = 0; i < N; i++) {
    perfilX[i] = x;
    perfilY[i] = y;
    const angulo = pendienteEn(i * DS + DS / 2);
    x += Math.cos(angulo) * DS;
    y -= Math.sin(angulo) * DS;
  }
})();

const CIMA_X = perfilX[N - 1];
const CIMA_Y = perfilY[N - 1];

// Punto del suelo a una distancia s sobre la ladera. Antes de s = 0 hay un llano.
function puntoEn(s, out) {
  if (s <= 0) { out.x = s; out.y = 0; return out; }
  if (s >= LARGO) { out.x = CIMA_X; out.y = CIMA_Y; return out; }
  const i = Math.floor(s / DS);
  const t = (s - i * DS) / DS;
  out.x = perfilX[i] + (perfilX[i + 1] - perfilX[i]) * t;
  out.y = perfilY[i] + (perfilY[i + 1] - perfilY[i]) * t;
  return out;
}

// Lo contrario: dada una x, ¿en qué s de la ladera estoy? (búsqueda binaria)
function sDeX(x) {
  if (x <= 0) return x;
  if (x >= CIMA_X) return LARGO;
  let bajo = 0;
  let alto = N - 1;
  while (alto - bajo > 1) {
    const medio = (bajo + alto) >> 1;
    if (perfilX[medio] < x) bajo = medio; else alto = medio;
  }
  const t = (x - perfilX[bajo]) / (perfilX[alto] - perfilX[bajo]);
  return (bajo + t) * DS;
}

function sueloY(x) {
  return puntoEn(sDeX(x), tmp).y;
}

const tmp = { x: 0, y: 0 };   // objetos reutilizables: no crear basura en cada frame
const tmp2 = { x: 0, y: 0 };
// -------------------------------------------------------------------------------------


// 5. Dibujar la montaña y el fondo (una sola vez, nunca se animan por dentro) ----------
const SVG = 'http://www.w3.org/2000/svg';
const estilosRaiz = getComputedStyle(document.documentElement);
const colorCSS = (variable) => estilosRaiz.getPropertyValue(variable).trim();

function crear(tag, atributos, padre) {
  const el = document.createElementNS(SVG, tag);
  for (const k in atributos) el.setAttribute(k, atributos[k]);
  padre.appendChild(el);
  return el;
}

function dibujarMontana() {
  // Los colores se leen de las variables de style.css: así solo se cambian en un lugar
  const NEGRO = colorCSS('--negro');
  const TERRACOTA = colorCSS('--terracota');
  const FONDO = 2200;           // hasta dónde llega el negro hacia abajo
  const INICIO = -3200;         // dónde empieza el llano a la izquierda

  // Silueta: llano → ladera → cima redondeada → caída del otro lado
  let d = `M${INICIO} 0 `;
  for (let i = 0; i < N; i += 2) d += `L${perfilX[i].toFixed(1)} ${perfilY[i].toFixed(1)} `;
  let x = CIMA_X;
  let y = CIMA_Y;
  let angulo = PENDIENTE_CIMA;
  for (let k = 0; k < 12; k++) {
    angulo -= 10;
    x += Math.cos(aRad(angulo)) * 14;
    y -= Math.sin(aRad(angulo)) * 14;
    d += `L${x.toFixed(1)} ${y.toFixed(1)} `;
  }
  const finX = x + 1800;
  d += `L${finX.toFixed(1)} ${(y + 1800 * Math.tan(aRad(62))).toFixed(1)} L${finX.toFixed(1)} ${FONDO} L${INICIO} ${FONDO} Z`;

  const minY = CIMA_Y - 40;
  const ancho = finX - INICIO;
  const alto = FONDO - minY;
  montana.setAttribute('viewBox', `${INICIO} ${minY} ${ancho} ${alto}`);
  montana.setAttribute('width', ancho);
  montana.setAttribute('height', alto);
  montana.style.left = `${INICIO}px`;
  montana.style.top = `${minY}px`;

  crear('path', { d, fill: NEGRO }, montana);

  // Estratos: líneas "incisas" en terracota, como en la cerámica
  const estratos = [60, 150, 270, 420, 600];
  estratos.forEach((bajada, n) => {
    let linea = `M${INICIO} ${bajada} `;
    for (let i = 0; i < N; i += 4) linea += `L${perfilX[i].toFixed(1)} ${(perfilY[i] + bajada).toFixed(1)} `;
    crear('path', {
      d: linea,
      fill: 'none',
      stroke: TERRACOTA,
      'stroke-width': n === 0 ? 3 : 2,
      'stroke-dasharray': n % 2 === 0 ? '60 18 8 18' : '140 30',
      opacity: 0.55 - n * 0.06,
    }, montana);
  });

  // Piedritas sobre la ladera (le dan textura al borde y ayudan a sentir el avance)
  for (let s = 120; s < LARGO - 80; s += 90 + azar() * 160) {
    puntoEn(s, tmp);
    crear('circle', { cx: tmp.x.toFixed(1), cy: (tmp.y + 2).toFixed(1), r: (5 + azar() * 9).toFixed(1), fill: NEGRO }, montana);
  }

  // Cipreses en el llano: escala humana al inicio
  [-1250, -980, -760].forEach((cx, n) => {
    const h = 190 + n * 40;   // alto del ciprés
    const base = -24;
    crear('rect', { x: cx - 4, y: base, width: 8, height: 26, fill: NEGRO }, montana);
    crear('path', { d: `M${cx - 20} ${base} Q${cx - 26} ${base - h * 0.55} ${cx} ${base - h} Q${cx + 26} ${base - h * 0.55} ${cx + 20} ${base} Z`, fill: NEGRO }, montana);
    crear('path', { d: `M${cx - 6} ${base - h * 0.15} Q${cx + 2} ${base - h * 0.5} ${cx + 2} ${base - h * 0.8}`, fill: 'none', stroke: TERRACOTA, 'stroke-width': 2, opacity: 0.6 }, montana);
  });
}

function dibujarLejanas() {
  const ANCHO = 3600;
  const ALTO = 640;
  lejanas.setAttribute('width', ANCHO);
  lejanas.setAttribute('height', ALTO);
  lejanas.setAttribute('viewBox', `0 0 ${ANCHO} ${ALTO}`);

  const capas = [
    { base: 330, amp: 90, frec: 0.0021, color: colorCSS('--lejana-1'), opacidad: 0.6 },
    { base: 430, amp: 70, frec: 0.0034, color: colorCSS('--lejana-2'), opacidad: 0.8 },
  ];
  capas.forEach((c, n) => {
    let d = `M0 ${ALTO} `;
    for (let x = 0; x <= ANCHO; x += 40) {
      const y = c.base - Math.sin(x * c.frec + n * 2) * c.amp - Math.sin(x * c.frec * 2.7) * c.amp * 0.35;
      d += `L${x} ${y.toFixed(1)} `;
    }
    d += `L${ANCHO} ${ALTO} Z`;
    crear('path', { d, fill: c.color, opacity: c.opacidad }, lejanas);
  });
}

dibujarMontana();
dibujarLejanas();
// -------------------------------------------------------------------------------------


// 6. Polvo: 16 elementos que se reciclan (no se crean ni se borran durante el juego) ---
const granos = [];
for (let i = 0; i < 16; i++) {
  const el = document.createElement('div');
  el.className = 'grano';
  polvoCapa.appendChild(el);
  granos.push({ el, x: 0, y: 0, vx: 0, vy: 0, vida: 0, duracion: 1, tam: 1 });
}
let siguienteGrano = 0;
let relojPolvo = 0;

function soltarPolvo(x, y, vx, vy) {
  const g = granos[siguienteGrano];
  siguienteGrano = (siguienteGrano + 1) % granos.length;
  g.x = x;
  g.y = y;
  g.vx = vx;
  g.vy = vy;
  g.duracion = 0.6 + azar() * 0.4;
  g.vida = g.duracion;
  g.tam = 0.6 + azar() * 0.9;
}

function actualizarPolvo(dt) {
  for (const g of granos) {
    if (g.vida <= 0) continue;
    g.vida -= dt;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    g.vy += 60 * dt;   // cae un poquito
    const t = clamp(g.vida / g.duracion, 0, 1);   // 1 al nacer, 0 al morir
    const escala = g.tam * map(t, 1, 0, 0.6, 1.8);
    g.el.style.transform = `translate(${g.x.toFixed(1)}px, ${g.y.toFixed(1)}px) scale(${escala.toFixed(2)})`;
    g.el.style.opacity = (t * 0.7).toFixed(3);
  }
}
// -------------------------------------------------------------------------------------


// 7. Estado -------------------------------------------------------------------------
let wheelData = {
  deltaY: 0,     // el último deltaY que llegó, ya en píxeles
  deltaMode: 0,  // la unidad en que llegó: 0 píxeles · 1 líneas · 2 páginas
  frame: 0,      // lo que se juntó desde el último frame: lo llena el evento, lo vacía el loop
};

let gesto = {
  velocidad: 0,  // px/s, suavizada
  direccion: 0,  // 1 abajo · -1 arriba
  quieto: 99,    // segundos desde el último evento
  modo: 'quieto' // 'empuja' · 'quieto' · 'suelta'
};

let roca = { s: 0, v: 0, x: 0, y: 0, giro: 0 };   // s: dónde va en la ladera · v: velocidad sobre la ladera

let cuerpo = {
  separacion: 150,   // distancia horizontal cadera → centro de la piedra
  hx: 0, hy: 0,      // cadera (mundo)
  inclinacion: 0.6,  // radianes: 0 = recto, positivo = inclinado hacia la piedra
  fase: 0,           // ciclo de los pasos
  sCadera: 0,
  aplastado: 0, aplastadoObjetivo: 0,
  opacidad: 1, opacidadObjetivo: 1,
  devuelta: true,    // en 'renacer': ¿ya regresó al pie de la montaña?
};

let estado = 'jugando';    // 'jugando' · 'cima' · 'rodando' · 'renacer'
let reloj = 0;             // segundos dentro del estado actual
let aguante = 1;
let empuje = 0;
let gravedadAhora = 0;
let aplastarPendiente = false;
let destelloOpacidad = 0;
let sacudida = 0;
let instruccionOpacidad = 1;
let vinetaOpacidad = 0;

const camara = { x: 0, y: 0 };
let escala = 1;
// -------------------------------------------------------------------------------------


// 8. Input: leer (solo en el evento, solo números) ------------------------------------
document.addEventListener('wheel', (event) => {
  // Primero la unidad: deltaMode ANTES que deltaY (Firefox con rueda manda líneas)
  wheelData.deltaMode = event.deltaMode;
  const factor = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
  wheelData.deltaY = event.deltaY * factor;   // positivo = scroll hacia abajo
  wheelData.frame += wheelData.deltaY;
}, { passive: true });

// En celular no hay rueda: el dedo hacia ARRIBA equivale a scroll hacia abajo
let dedoY = null;
window.addEventListener('touchstart', (event) => { dedoY = event.touches[0].clientY; }, { passive: true });
window.addEventListener('touchmove', (event) => {
  const y = event.touches[0].clientY;
  if (dedoY !== null) {
    wheelData.deltaY = (dedoY - y) * 2;   // × 2: el dedo recorre menos que un trackpad
    wheelData.frame += wheelData.deltaY;
  }
  dedoY = y;
}, { passive: true });
window.addEventListener('touchend', () => { dedoY = null; }, { passive: true });

// Tecla D: muestra u oculta los datos (para explicar la mecánica)
window.addEventListener('keydown', (event) => {
  if (event.key === 'd' || event.key === 'D') hud.hidden = !hud.hidden;
});

function calcularEscala() {
  // Que la escena quepa igual en una laptop que en un monitor grande
  escala = clamp(Math.min(window.innerWidth / 1100, window.innerHeight / 820), 0.38, 1.6);
}
window.addEventListener('resize', calcularEscala);
calcularEscala();
// -------------------------------------------------------------------------------------


// 9. Gesto: medir una vez por frame ---------------------------------------------------
function leerGesto(dt) {
  const d = wheelData.frame;
  wheelData.frame = 0;   // el siguiente frame empieza en 0

  // Velocidad: píxeles de este frame entre el tiempo del frame, suavizada
  const cruda = dt > 0 ? Math.abs(d) / dt : 0;
  const k = 1 - Math.pow(1 - COF, dt * 60);   // el mismo COF se siente igual a 60 y a 120 Hz
  gesto.velocidad += (cruda - gesto.velocidad) * k;

  if (d !== 0) {
    gesto.direccion = Math.sign(d);
    gesto.quieto = 0;
  } else {
    gesto.quieto += dt;
  }

  // Los tres modos del gesto
  if (gesto.quieto > PAUSA) gesto.modo = 'quieto';
  else gesto.modo = gesto.direccion > 0 ? 'empuja' : 'suelta';
}
// -------------------------------------------------------------------------------------


// 10. Física: la gravedad contra el empuje ---------------------------------------------
const SEN_CIMA = Math.sin(aRad(PENDIENTE_CIMA));

function actualizarFisica(dt) {
  const pendiente = pendienteEn(roca.s);
  gravedadAhora = GRAVEDAD * Math.sin(pendiente);   // la fuerza constante, proyectada en la ladera
  const esfuerzo = Math.sin(pendiente) / SEN_CIMA;  // 0 al pie, 1 en la cima
  const velGesto = clamp(gesto.velocidad, 0, VEL_SCROLL_MAX);
  empuje = 0;
  reloj += dt;

  if (estado === 'jugando') {
    if (gesto.modo === 'empuja') {
      // ↓ EL MAP PRINCIPAL: velocidad del scroll → fuerza de empuje (dentro de su rango por el clamp)
      empuje = map(velGesto, 0, VEL_SCROLL_MAX, 0, EMPUJE_MAX);
      const aceleracion = empuje - gravedadAhora - FRICCION * roca.v;
      roca.v += aceleracion * dt;
      aguante += RECUPERA_EMPUJANDO * (empuje > gravedadAhora ? 1 : 0.3) * dt;
    } else if (gesto.modo === 'quieto') {
      // Aguantas: la piedra resbala despacio contra ti y el aguante se vacía (más rápido entre más alto)
      const resbala = -map(esfuerzo, 0, 1, 0, 34);
      roca.v = suavizar(roca.v, resbala, 6, dt);
      if (roca.s > 20) aguante -= DRENA_MAX * esfuerzo * dt;
    } else {
      // ↑ Sueltas: bajas con la piedra, tan rápido como el gesto, y recuperas aliento
      const bajada = -map(velGesto, 0, VEL_SCROLL_MAX, BAJADA_MIN, BAJADA_MAX);
      roca.v = suavizar(roca.v, bajada, 5, dt);
      aguante += RECUPERA_SOLTANDO * dt;
    }

    aguante = clamp(aguante, 0, 1);
    roca.s += roca.v * dt;

    if (roca.s < 0) { roca.s = 0; roca.v = Math.max(0, roca.v); }

    if (roca.s >= LARGO) {          // ¡la cima! … y aun así la piedra vuelve a caer
      roca.s = LARGO;
      roca.v = 0;
      cambiarEstado('cima');
    } else if (aguante <= 0) {      // te quedaste quieto demasiado tiempo
      aplastarPendiente = true;
      roca.v = -60;                 // la piedra se le viene encima
      cambiarEstado('rodando');
    }
  } else if (estado === 'cima') {
    roca.v = 0;
    if (reloj > 0.5) cuerpo.opacidadObjetivo = 0;   // Sísifo se aparta
    if (reloj > 1.6) {
      aplastarPendiente = false;
      cambiarEstado('rodando');
    }
  } else if (estado === 'rodando') {
    // La piedra cae sola: solo la gravedad (y un poco de arrastre)
    const aceleracion = -Math.max(gravedadAhora, 260) - 0.15 * roca.v;
    roca.v += aceleracion * dt;
    roca.s += roca.v * dt;

    if (roca.s <= 0) {
      roca.s = 0;
      roca.v = 0;
      sacudida = Math.max(sacudida, 0.35);
      aplastarPendiente = false;
      cuerpo.devuelta = false;
      cuerpo.opacidadObjetivo = 0;
      cambiarEstado('renacer');
    }
  } else if (estado === 'renacer') {
    roca.v = 0;
    if (reloj > 0.6 && !cuerpo.devuelta) {
      // Sísifo vuelve al pie de la montaña, entero
      cuerpo.devuelta = true;
      cuerpo.aplastado = 0;
      cuerpo.aplastadoObjetivo = 0;
      cuerpo.opacidad = 0;
      cuerpo.opacidadObjetivo = 1;
      aguante = 1;
      poseEmpujando(0, true);
    }
    if (reloj > 1.4) cambiarEstado('jugando');
  }

  // Posición y giro de la piedra (el centro va RADIO arriba del suelo, perpendicular a la ladera)
  const p = pendienteEn(roca.s);
  puntoEn(roca.s, tmp);
  roca.x = tmp.x - Math.sin(p) * RADIO;
  roca.y = tmp.y - Math.cos(p) * RADIO;
  roca.giro += (roca.v * dt) / RADIO;   // rodar sin patinar: ángulo = distancia / radio

  // ¿La piedra ya alcanzó a Sísifo?
  if (aplastarPendiente && Math.hypot(roca.x - cuerpo.hx, roca.y - cuerpo.hy) < RADIO + 60) {
    aplastarPendiente = false;
    cuerpo.aplastadoObjetivo = 1;
    cuerpo.opacidadObjetivo = 0;
    destelloOpacidad = 0.85;
    sacudida = 1;
  }
}

function cambiarEstado(nuevo) {
  estado = nuevo;
  reloj = 0;
}
// -------------------------------------------------------------------------------------


// 11. Sísifo: pose del cuerpo ---------------------------------------------------------
// IK de dos huesos (cadera-rodilla-pie u hombro-codo-mano): dado el inicio y la meta,
// calcula dónde queda la articulación del medio. doblez = +1 o -1 elige hacia qué lado se dobla.
const ik = { jx: 0, jy: 0, a1: 0, a2: 0 };
function resolverIK(ax, ay, bx, by, l1, l2, doblez) {
  const dx = bx - ax;
  const dy = by - ay;
  const base = Math.atan2(dy, dx);
  const d = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  ik.a1 = base + doblez * A;
  ik.jx = ax + Math.cos(ik.a1) * l1;
  ik.jy = ay + Math.sin(ik.a1) * l1;
  const fx = ax + Math.cos(base) * d;   // si la meta queda lejos, el miembro se estira hacia ella
  const fy = ay + Math.sin(base) * d;
  ik.a2 = Math.atan2(fy - ik.jy, fx - ik.jx);
  return ik;
}

// Dónde queda el cuerpo si la cadera está H unidades a la izquierda de la piedra
const prueba = { hx: 0, hy: 0, incl: 0, sx: 0, sy: 0 };
function cuerpoConSeparacion(H) {
  prueba.hx = roca.x - H;
  prueba.hy = sueloY(prueba.hx) - CADERA;
  // Inclinación del torso: muy agachado en el llano, más erguido (pero metido en la cuesta) en lo empinado
  const pendienteGrados = aGrados(pendienteEn(roca.s));
  prueba.incl = aRad(map(pendienteGrados, 0, PENDIENTE_CIMA, INCLINACION_LLANO, INCLINACION_CIMA));
  prueba.sx = prueba.hx + Math.sin(prueba.incl) * TORSO;
  prueba.sy = prueba.hy - Math.cos(prueba.incl) * TORSO;
  return prueba;
}

function poseEmpujando(dt, inmediato) {
  // Busca la separación con la que los hombros quedan a ALCANCE de la piedra
  let mejorH = cuerpo.separacion;
  let mejorError = Infinity;
  for (let H = 40; H <= 320; H += 4) {
    const c = cuerpoConSeparacion(H);
    const error = Math.abs(Math.hypot(c.sx - roca.x, c.sy - roca.y) - RADIO - ALCANCE);
    if (error < mejorError) { mejorError = error; mejorH = H; }
  }
  cuerpo.separacion = inmediato ? mejorH : suavizar(cuerpo.separacion, mejorH, 12, dt);

  const c = cuerpoConSeparacion(cuerpo.separacion);
  const anteriorS = cuerpo.sCadera;
  cuerpo.hx = c.hx;
  cuerpo.hy = c.hy;
  cuerpo.sCadera = sDeX(c.hx);

  // El esfuerzo se ve en la postura
  let extra = 0;
  if (gesto.modo === 'empuja') extra = map(clamp(empuje, 0, EMPUJE_MAX), 0, EMPUJE_MAX, 0, aRad(8));
  if (gesto.modo === 'suelta') extra = -aRad(10);
  cuerpo.inclinacion = inmediato ? c.incl : suavizar(cuerpo.inclinacion, c.incl + extra, 8, dt);

  // Los pasos avanzan con la distancia recorrida (si retrocede, los pies van hacia atrás)
  if (!inmediato) cuerpo.fase += (cuerpo.sCadera - anteriorS) / PASO;
}

function actualizarSisifo(dt, t) {
  if (estado === 'jugando') poseEmpujando(dt, false);
  if (estado === 'renacer' && cuerpo.devuelta) poseEmpujando(dt, false);
  if (estado === 'rodando' && aplastarPendiente) {
    cuerpo.inclinacion = suavizar(cuerpo.inclinacion, -aRad(12), 10, dt);   // se echa para atrás
  }

  cuerpo.aplastado = suavizar(cuerpo.aplastado, cuerpo.aplastadoObjetivo, 18, dt);
  const velocidadOpacidad = cuerpo.opacidadObjetivo === 0 ? (estado === 'cima' ? 3 : 1.2) : 4;
  cuerpo.opacidad = suavizar(cuerpo.opacidad, cuerpo.opacidadObjetivo, velocidadOpacidad, dt);

  // Temblor: crece cuando aguantas sin moverte y se te acaba el aguante
  let temblor = 0;
  if (estado === 'jugando' && gesto.modo === 'quieto' && roca.s > 20) temblor = map(1 - aguante, 0, 1, 0.6, 4.5);
  if (estado === 'jugando' && gesto.modo === 'empuja' && empuje < gravedadAhora) temblor = 1.2;
  const tx = Math.sin(t * 61) * temblor;
  const ty = Math.cos(t * 47) * temblor * 0.6;

  // --- Contenedor: posición en el mundo (+ aplastado contra la ladera) ---
  const k = cuerpo.aplastado;
  puntoEn(cuerpo.sCadera, tmp);   // suelo debajo de la cadera
  const anguloSuelo = aGrados(pendienteEn(cuerpo.sCadera));
  sisifo.style.transform =
    `translate(${(tmp.x + tx).toFixed(1)}px, ${(tmp.y + ty).toFixed(1)}px) ` +
    `rotate(${(-anguloSuelo * k).toFixed(2)}deg) scale(${(1 + 0.5 * k).toFixed(3)}, ${(1 - 0.86 * k).toFixed(3)}) ` +
    `translate(${(cuerpo.hx - tmp.x).toFixed(1)}px, ${(cuerpo.hy - tmp.y).toFixed(1)}px)`;
  sisifo.style.opacity = cuerpo.opacidad.toFixed(3);

  // De aquí en adelante, todo es relativo a la cadera (0, 0)
  const hx = cuerpo.hx;
  const hy = cuerpo.hy;

  // --- Torso (incluye la cabeza) ---
  parte.torso.setAttribute('transform', `rotate(${aGrados(cuerpo.inclinacion).toFixed(2)})`);

  // --- Piernas: los pies se apoyan en la ladera ---
  const moviendo = Math.min(1, Math.abs(roca.v) / 40) * (estado === 'jugando' ? 1 : 0);
  const sentido = Math.sign(roca.v) || 1;
  [[parte.musloA, parte.piernaA, parte.pieA, 0], [parte.musloB, parte.piernaB, parte.pieB, Math.PI]].forEach(([muslo, pierna, pie, desfase]) => {
    const f = cuerpo.fase + desfase;
    const sPie = cuerpo.sCadera - 14 + Math.sin(f) * PASO;
    puntoEn(sPie, tmp2);
    const levanta = Math.max(0, Math.cos(f) * sentido) * 12 * moviendo;   // el pie que avanza va en el aire
    const px = tmp2.x - hx;
    const py = tmp2.y - hy - levanta - 4;
    resolverIK(0, 0, px, py, MUSLO, PIERNA, -1);   // -1: la rodilla se dobla hacia adelante
    muslo.setAttribute('transform', `rotate(${aGrados(ik.a1).toFixed(2)})`);
    pierna.setAttribute('transform', `translate(${ik.jx.toFixed(1)} ${ik.jy.toFixed(1)}) rotate(${aGrados(ik.a2).toFixed(2)})`);
    const finX = ik.jx + Math.cos(ik.a2) * PIERNA;
    const finY = ik.jy + Math.sin(ik.a2) * PIERNA;
    pie.setAttribute('transform', `translate(${finX.toFixed(1)} ${finY.toFixed(1)}) rotate(${(-aGrados(pendienteEn(sPie))).toFixed(2)})`);
  });

  // --- Brazos: las manos buscan la superficie de la piedra ---
  const sx = Math.sin(cuerpo.inclinacion) * (TORSO - 4);
  const sy = -Math.cos(cuerpo.inclinacion) * (TORSO - 4);
  const empujando = estado === 'jugando' || (estado === 'renacer' && cuerpo.devuelta);
  [[parte.brazoA, parte.antebrazoA, 0.1], [parte.brazoB, parte.antebrazoB, -0.12]].forEach(([brazo, antebrazo, giro]) => {
    let mx;
    let my;
    if (empujando) {
      // Punto de la piedra más cercano al hombro, girado un poco para separar las dos manos
      const a = Math.atan2(sy + hy - roca.y, sx + hx - roca.x) + giro;
      mx = roca.x + Math.cos(a) * RADIO - hx;
      my = roca.y + Math.sin(a) * RADIO - hy;
    } else if (estado === 'rodando' && aplastarPendiente) {
      mx = sx + 30; my = sy - 45;                 // se cubre
    } else {
      mx = sx + 14; my = sy + 60;                 // brazos caídos
    }
    resolverIK(sx, sy, mx, my, BRAZO, ANTEBRAZO, 1);   // 1: el codo se dobla hacia abajo
    brazo.setAttribute('transform', `translate(${sx.toFixed(1)} ${sy.toFixed(1)}) rotate(${aGrados(ik.a1).toFixed(2)})`);
    antebrazo.setAttribute('transform', `translate(${ik.jx.toFixed(1)} ${ik.jy.toFixed(1)}) rotate(${aGrados(ik.a2).toFixed(2)})`);
  });

  // --- Polvo de los pies al empujar, y de la piedra cuando cae rápido ---
  relojPolvo -= dt;
  if (relojPolvo <= 0) {
    if (estado === 'jugando' && gesto.modo === 'empuja' && roca.v > 10) {
      puntoEn(cuerpo.sCadera - 30, tmp2);
      soltarPolvo(tmp2.x, tmp2.y - 4, -40 - azar() * 70, -30 - azar() * 50);
      relojPolvo = map(clamp(empuje, 0, EMPUJE_MAX), 0, EMPUJE_MAX, 0.2, 0.05);
    } else if (estado === 'rodando' && roca.v < -150) {
      puntoEn(roca.s, tmp2);
      soltarPolvo(tmp2.x, tmp2.y - 4, 30 + azar() * 80, -40 - azar() * 60);
      relojPolvo = 0.04;
    }
  }
}
// -------------------------------------------------------------------------------------


// 12. Dibujar: cámara, piedra y capas de pantalla (solo transform y opacity) ----------
function dibujar(dt, t) {
  // Piedra (tiembla un poco cuando la estás aguantando)
  const temblor = estado === 'jugando' && gesto.modo === 'quieto' && roca.s > 20 ? (1 - aguante) * 2.5 : 0;
  const px = roca.x - 94 + Math.sin(t * 53) * temblor;
  const py = roca.y - 94 + Math.cos(t * 41) * temblor;
  piedra.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) rotate(${aGrados(roca.giro).toFixed(2)}deg)`;

  // Cámara: sigue a la piedra, un poco adelantada para ver la cuesta que viene
  const rapidez = estado === 'rodando' ? 5 : 3.5;
  camara.x = suavizar(camara.x, roca.x + 110, rapidez, dt);
  camara.y = suavizar(camara.y, roca.y + map(pendienteEn(roca.s), 0, aRad(PENDIENTE_CIMA), -50, 60), rapidez, dt);
  sacudida = suavizar(sacudida, 0, 4, dt);
  const sacX = (Math.sin(t * 73) * 22) * sacudida;
  const sacY = (Math.cos(t * 59) * 16) * sacudida;
  const W = window.innerWidth;
  const H = window.innerHeight;
  const anclaX = W < 700 ? 0.6 : 0.45;   // en celular vertical, más a la derecha para no tapar la barra
  const mx = W * anclaX - camara.x * escala + sacX;
  const my = H * 0.58 - camara.y * escala + sacY;
  mundo.style.transform = `translate(${mx.toFixed(1)}px, ${my.toFixed(1)}px) scale(${escala.toFixed(4)})`;

  // Parallax: lo lejano se mueve menos. Al subir, las montañas lejanas bajan.
  lejanas.style.transform = `translate(${(-camara.x * escala * 0.12).toFixed(1)}px, ${(-camara.y * escala * 0.1).toFixed(1)}px)`;
  sol.style.transform = `translateY(${(-camara.y * escala * 0.03).toFixed(1)}px)`;

  // Aguante: barra + viñeta roja + destello del golpe
  aguanteRelleno.style.transform = `scaleY(${aguante.toFixed(3)})`;
  aguanteAlerta.style.transform = `scaleY(${aguante.toFixed(3)})`;
  aguanteAlerta.style.opacity = clamp(map(aguante, 0.6, 0.1, 0, 1), 0, 1).toFixed(3);
  let objetivoVineta = 0;
  if (estado === 'jugando') objetivoVineta = clamp(map(aguante, 0.75, 0, 0, 0.95), 0, 0.95);
  if (estado === 'rodando' && aplastarPendiente) objetivoVineta = 1;   // el instante antes del golpe
  vinetaOpacidad = suavizar(vinetaOpacidad, objetivoVineta, objetivoVineta > vinetaOpacidad ? 10 : 1.5, dt);
  vineta.style.opacity = vinetaOpacidad.toFixed(3);
  destelloOpacidad = suavizar(destelloOpacidad, 0, 5, dt);
  destello.style.opacity = destelloOpacidad.toFixed(3);

  // Instrucción: solo al pie de la montaña y si no estás haciendo nada
  const mostrar = (estado === 'jugando' || estado === 'renacer') && roca.s < 40 && gesto.quieto > 0.8;
  instruccionOpacidad = suavizar(instruccionOpacidad, mostrar ? 1 : 0, 4, dt);
  instruccion.style.opacity = instruccionOpacidad.toFixed(3);
}

function actualizarHud() {
  if (hud.hidden) return;   // si no se ve, no gastamos en escribir texto
  hudCampo.delta.textContent = Math.round(wheelData.deltaY);
  hudCampo.modo.textContent = estado === 'jugando' ? gesto.modo : estado;
  hudCampo.vel.textContent = Math.round(gesto.velocidad);
  hudCampo.empuje.textContent = Math.round(empuje);
  hudCampo.gravedad.textContent = Math.round(gravedadAhora);
  hudCampo.pendiente.textContent = Math.round(aGrados(pendienteEn(roca.s)));
  hudCampo.altura.textContent = Math.round((roca.s / LARGO) * 100);
  hudCampo.aguante.textContent = aguante.toFixed(2);
}
// -------------------------------------------------------------------------------------


// 13. Loop de animación: UN solo requestAnimationFrame --------------------------------
let ultimo = performance.now();

function animate(ahora) {
  // Delta time en segundos. Tope de 1/30 por si la pestaña estuvo dormida.
  const dt = clamp((ahora - ultimo) / 1000, 0, 1 / 30);
  ultimo = ahora;
  const t = ahora / 1000;

  leerGesto(dt);
  actualizarFisica(dt);
  actualizarSisifo(dt, t);
  actualizarPolvo(dt);
  dibujar(dt, t);
  actualizarHud();

  requestAnimationFrame(animate);
}

// Primera pose y cámara ya colocadas, para que no "viajen" al cargar
actualizarFisica(0);
poseEmpujando(0, true);
camara.x = roca.x + 110;
camara.y = roca.y - 50;   // al pie de la montaña (pendiente casi 0) la cámara mira 50 arriba de la piedra
requestAnimationFrame(animate);
// -------------------------------------------------------------------------------------
