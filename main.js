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
  document.getElementById("decor").hidden = id !== "carta";
  document.querySelectorAll(".pantalla").forEach((p) => { p.hidden = p.id !== id; });
  window.scrollTo(0, 0);
}

/* ---------- Código secreto ----------
   Las cartas están cifradas en cartas.js (CARTAS_CIFRADAS). El código que escribe
   la persona es la clave: si descifra alguna carta, esa es la suya. No hay lista de
   códigos ni de hashes en ningún lado. Para cambiar contenido o códigos, edita
   privado/cartas-privadas.json y corre "node cifrar.js". */
const normalizar = (t) =>
  t.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

function deBase64(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function descifrar(codigo, { salt, iv, datos }) {
  try {
    const material = await crypto.subtle.importKey(
      "raw", new TextEncoder().encode(normalizar(codigo)), "PBKDF2", false, ["deriveKey"]
    );
    const llave = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: deBase64(salt), iterations: ITERACIONES, hash: "SHA-256" },
      material, { name: "AES-GCM", length: 256 }, false, ["decrypt"]
    );
    const plano = await crypto.subtle.decrypt({ name: "AES-GCM", iv: deBase64(iv) }, llave, deBase64(datos));
    return JSON.parse(new TextDecoder().decode(plano));
  } catch {
    return null; // código incorrecto (o navegador sin soporte)
  }
}

// Descarga y descifra solo las fotos de la persona que entró
async function cargarFotos({ archivo, llave, iv, version }) {
  const respuesta = await fetch(`${archivo}?v=${version}`);
  if (!respuesta.ok) throw new Error(`No se pudo descargar ${archivo}`);
  const clave = await crypto.subtle.importKey("raw", deBase64(llave), "AES-GCM", false, ["decrypt"]);
  const plano = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: deBase64(iv) }, clave, await respuesta.arrayBuffer()
  );
  return JSON.parse(new TextDecoder().decode(plano));
}

let fotosPendientes = null; // promesa con las fotos; empieza a bajar al entrar

function pedirFotos(carta) {
  const fijas = carta.fotos || [];
  fotosPendientes = carta.album
    ? cargarFotos(carta.album).then((fotos) => [...fijas, ...fotos])
    : Promise.resolve(fijas);
  fotosPendientes.catch(() => {}); // el error se muestra en la galería
}

function mensajeGaleria(texto) {
  const p = document.createElement("p");
  p.className = "vacio";
  p.textContent = texto;
  document.getElementById("galeria").replaceChildren(p);
}

async function mostrarFotos() {
  const galeria = document.getElementById("galeria");
  const pedido = fotosPendientes;
  mensajeGaleria("Cargando recuerdos…");
  try {
    const fotos = await pedido;
    if (pedido !== fotosPendientes) return; // entró otra persona mientras cargaba
    if (fotos.length === 0) return mensajeGaleria("Aquí van a vivir nuestros recuerdos…");
    galeria.replaceChildren(...fotos.map((f) => {
      const fig = document.createElement("figure");
      const img = new Image();
      img.src = f.src;
      img.alt = f.pie || "Recuerdo";
      img.loading = "lazy";
      fig.appendChild(img);
      if (f.pie) {
        const cap = document.createElement("figcaption");
        cap.textContent = f.pie;
        fig.appendChild(cap);
      }
      return fig;
    }));
  } catch {
    if (pedido !== fotosPendientes) return;
    mensajeGaleria("No se pudieron cargar. Cierra y vuelve a abrir la carpeta.");
    pedirFotos(sesion); // reintenta para la próxima vez
  }
}

let sesion = null; // carta ya descifrada; solo vive en memoria

const formCodigo = document.getElementById("form-codigo");
const inputCodigo = document.getElementById("input-codigo");
const errorCodigo = document.getElementById("error-codigo");

formCodigo.addEventListener("submit", async (e) => {
  e.preventDefault();
  const codigo = inputCodigo.value;
  if (!normalizar(codigo)) return;

  errorCodigo.textContent = "Abriendo…";
  const resultados = await Promise.all(
    Object.values(CARTAS_CIFRADAS).map((entrada) => descifrar(codigo, entrada))
  );
  const carta = resultados.find(Boolean);

  if (!carta) {
    errorCodigo.textContent = "Ese no es el código… inténtalo otra vez";
    formCodigo.classList.remove("tiembla");
    void formCodigo.offsetWidth; // reinicia la animación
    formCodigo.classList.add("tiembla");
    return;
  }

  errorCodigo.textContent = "";
  sesion = carta;
  pedirFotos(carta);
  document.getElementById("saludo").textContent = carta.saludo;
  document.getElementById("nombre-amigo").textContent = carta.nombre;
  const avatar = document.getElementById("avatar-img");
  avatar.hidden = false;
  avatar.src = `img/avatares/${carta.id}.png`;
  inputCodigo.value = "";
  mostrarPantalla("bienvenida");
});

document.getElementById("btn-bienvenida").addEventListener("click", () => {
  mostrarPantalla("sobre");
});

/* ---------- Sobre y carta ---------- */
const musica = document.getElementById("musica");
const btnMusica = document.getElementById("btn-musica");

document.getElementById("btn-sobre").addEventListener("click", (e) => {
  const sobre = e.currentTarget;
  const espera = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 550;
  sobre.classList.add("abriendo");
  // El navegador solo deja sonar música tras un clic, por eso se inicia aquí
  abrirCarta(sesion, true);
  setTimeout(() => {
    mostrarPantalla("carta");
    sobre.classList.remove("abriendo");
  }, espera);
});

function abrirCarta(carta, conMusica) {
  if (!carta) return;

  // Texto
  const texto = document.getElementById("texto-carta");
  texto.replaceChildren(...carta.parrafos.map((t) => {
    const p = document.createElement("p");
    p.textContent = t;
    return p;
  }));

  // Dibujo de ustedes
  const retrato = document.getElementById("retrato");
  retrato.hidden = false;
  retrato.src = carta.retrato;

  // Personajes del fondo
  document.getElementById("decor").replaceChildren(...carta.personajes.map((p) => {
    const img = new Image();
    img.src = p.src;
    img.alt = "";
    img.onerror = () => { img.hidden = true; };
    img.style.setProperty("--x", p.x);
    img.style.setProperty("--y", p.y);
    img.style.setProperty("--w", p.ancho);
    img.style.setProperty("animation-delay", `${-Math.random() * 4}s`);
    return img;
  }));

  // Música
  musica.pause();
  btnMusica.hidden = !carta.cancion;
  if (carta.cancion && conMusica) {
    musica.src = carta.cancion;
    musica.volume = 0.6;
    musica.play()
      .then(() => btnMusica.setAttribute("aria-pressed", "true"))
      .catch(() => btnMusica.setAttribute("aria-pressed", "false"));
  }
}

btnMusica.addEventListener("click", () => {
  if (musica.paused) {
    musica.play();
    btnMusica.setAttribute("aria-pressed", "true");
    btnMusica.setAttribute("aria-label", "Pausar música");
  } else {
    musica.pause();
    btnMusica.setAttribute("aria-pressed", "false");
    btnMusica.setAttribute("aria-label", "Reproducir música");
  }
});

/* ---------- Carpeta de memorias ---------- */
const dialogoMemorias = document.getElementById("dialogo-memorias");
document.getElementById("btn-carpeta").addEventListener("click", () => {
  dialogoMemorias.showModal();
  mostrarFotos();
});
// Clic fuera de la tarjeta = cerrar
dialogoMemorias.addEventListener("click", (e) => {
  if (e.target === dialogoMemorias) dialogoMemorias.close();
});