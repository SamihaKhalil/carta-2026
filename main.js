const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

const contenedor = document.getElementById("meses");

for (const mes of MESES) {
  const img = new Image();
  img.src = `img/calendarios/${mes}.png`;
  img.alt = mes;
  // Mientras no tengas los 12 PNG, usa enero como marcador
  img.onerror = () => {
    img.onerror = null;
    img.src = "img/calendarios/enero.png";
  };
  contenedor.appendChild(img);
}

document.getElementById("btn-siguiente").addEventListener("click", () => {
  mostrarPantalla("codigo");
  document.getElementById("input-codigo").focus();
});

/* ---------- Fondo animado ----------
   Los sprites se dibujan aquí con matrices de píxeles como marcador.
   Cuando tengas tus dibujos, reemplaza cada entrada de SPRITES por la ruta
   de tu PNG, por ejemplo: "img/sprites/copo.png" */
function pixelesAImagen(mapa, color) {
  const cv = document.createElement("canvas");
  cv.width = mapa[0].length;
  cv.height = mapa.length;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = color;
  mapa.forEach((fila, y) => {
    [...fila].forEach((p, x) => { if (p === "#") ctx.fillRect(x, y, 1, 1); });
  });
  return cv.toDataURL();
}

const SPRITES = {
  copo: pixelesAImagen([
    "...#...",
    ".#.#.#.",
    "..###..",
    "#######",
    "..###..",
    ".#.#.#.",
    "...#...",
  ], "#cfe4ff"),
  estrella: pixelesAImagen([
    "..#..",
    "..#..",
    "#####",
    "..#..",
    "..#..",
  ], "#e8c547"),
};

const fondo = document.getElementById("fondo");
const rand = (min, max) => Math.random() * (max - min) + min;

function crearParticula(tipo, clase, escala) {
  const img = new Image();
  img.src = SPRITES[tipo];
  img.alt = "";
  img.className = clase;
  img.style.width = `${(tipo === "copo" ? 7 : 5) * escala}px`;
  img.style.left = `${rand(0, 98)}%`;
  img.style.setProperty("--delay", `${-rand(0, 20)}s`);
  fondo.appendChild(img);
  return img;
}

// Copos que caen
for (let i = 0; i < 24; i++) {
  const p = crearParticula("copo", "copo", Math.random() < 0.5 ? 2 : 3);
  p.style.setProperty("--dur", `${rand(12, 22)}s`);
  p.style.setProperty("--deriva", `${rand(-60, 60)}px`);
}

// Estrellas que parpadean
for (let i = 0; i < 14; i++) {
  const p = crearParticula("estrella", "estrella", 2);
  p.style.top = `${rand(0, 95)}%`;
  p.style.setProperty("--dur", `${rand(2.5, 5)}s`);
}


/* ---------- Pantallas ---------- */
function mostrarPantalla(id) {
  if (!document.getElementById(id)) return; // pantalla aún no creada
  document.querySelectorAll(".pantalla").forEach((p) => { p.hidden = p.id !== id; });
  window.scrollTo(0, 0);
}

/* ---------- Código secreto ----------
   Solo guardamos el hash (SHA-256) de cada código, no el código en sí.
   Para generar el hash de un código nuevo, abre la consola del navegador y escribe:
       await generarHash("micodigo")
   y pega el resultado como llave en AMIGOS. */
const SAL = "carta2026:";

const normalizar = (t) =>
  t.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

async function sha256(texto) {
  const datos = new TextEncoder().encode(texto);
  const hash = await crypto.subtle.digest("SHA-256", datos);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

window.generarHash = (codigo) => sha256(SAL + normalizar(codigo));

// saludo: "Bienvenida", "Bienvenido" o "Bienvenide", según corresponda
const AMIGOS = {
  "8424af34193c483bcc87d8754201b108713dddb3e37956f90384ffede2db086f": { id: "amigo1", nombre: "Ari", saludo: "Bienvenida" },
  "c680ebb1d548a93405ca2bfcbd9159058533f016bf7fb4f7f5f5d7f615cebbd8": { id: "amigo2", nombre: "Santi", saludo: "Bienvenido" },
  "1c63d9cebd9b13fe730e32e0b150de4c6c9e9bf8cf50e6f8af4b81e2f6fd5ab6": { id: "amigo3", nombre: "Uri", saludo: "Bienvenida" },
  "9d833ca9bca67961964ca8e8db49706b7d737a4aa8c850e40da314c581cb7f0b": { id: "amigo4", nombre: "Mami", saludo: "Bienvenida" },
};

const formCodigo = document.getElementById("form-codigo");
const inputCodigo = document.getElementById("input-codigo");
const errorCodigo = document.getElementById("error-codigo");

formCodigo.addEventListener("submit", async (e) => {
  e.preventDefault();
  errorCodigo.textContent = "";
  const amigo = AMIGOS[await generarHash(inputCodigo.value)];

  if (!amigo) {
    errorCodigo.textContent = "Ese no es el código… inténtalo otra vez";
    formCodigo.classList.remove("tiembla");
    void formCodigo.offsetWidth; // reinicia la animación
    formCodigo.classList.add("tiembla");
    return;
  }

  sessionStorage.setItem("amigo", amigo.id);
  document.getElementById("saludo").textContent = amigo.saludo;
  document.getElementById("nombre-amigo").textContent = amigo.nombre;
  const avatar = document.getElementById("avatar-img");
  avatar.hidden = false;
  avatar.src = `img/avatares/${amigo.id}.png`;
  inputCodigo.value = "";
  mostrarPantalla("bienvenida");
});

document.getElementById("btn-bienvenida").addEventListener("click", () => {
  mostrarPantalla("carta"); // pantalla de la carta (pendiente)
});