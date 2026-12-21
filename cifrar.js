/* Cifra las cartas.
   Uso:   node cifrar.js
   Lee:   privado/cartas-privadas.json   (este archivo NO se sube a GitHub)
   Crea:  cartas.js                       (este sí se sube: solo contiene texto cifrado)

   Cada carta se cifra con AES-256-GCM. La clave sale del código de esa persona
   (PBKDF2). Sin el código, el contenido es ilegible. */
const fs = require("fs");
const crypto = require("crypto");
const path = require("path");

const ITERACIONES = 200000; // más iteraciones = más difícil adivinar, pero más lento en celulares
const origen = process.argv[2] || "privado/cartas-privadas.json";

const normalizar = (t) =>
  t.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const TIPOS = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };

// Lee todas las imágenes de una carpeta y las convierte a "data:...;base64,..."
function leerFotos(carpeta, pies = {}) {
  const archivos = fs.readdirSync(carpeta)
    .filter((a) => TIPOS[path.extname(a).toLowerCase()])
    .sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
  if (archivos.length === 0) throw new Error(`No hay imágenes en ${carpeta}`);
  return archivos.map((a) => ({
    src: `data:${TIPOS[path.extname(a).toLowerCase()]};base64,${fs.readFileSync(path.join(carpeta, a), "base64")}`,
    pie: pies[a] || "",
  }));
}

const cartas = JSON.parse(fs.readFileSync(origen, "utf8"));
const salida = {};
const usados = new Set();

for (const [id, { codigo, ...contenido }] of Object.entries(cartas)) {
  const clave = normalizar(String(codigo ?? ""));

  if (clave.includes("cambia-este")) {
    console.error(`✗ ${id}: todavía tiene el código de ejemplo. Cámbialo en ${origen}`);
    process.exit(1);
  }
  if (usados.has(clave)) {
    console.error(`✗ ${id}: su código es igual al de otra persona`);
    process.exit(1);
  }
  usados.add(clave);
  if (clave.length < 8) {
    console.warn(`⚠ ${id}: código corto (${clave.length} caracteres), conviene que tenga 8 o más`);
  }

  // "carpetaFotos" es opcional: sus imágenes se cifran dentro de la carta
  const { carpetaFotos, pies, ...carta } = contenido;
  if (carpetaFotos) {
    carta.fotos = [...(carta.fotos || []), ...leerFotos(carpetaFotos, pies)];
    console.log(`  ${id}: ${carta.fotos.length} fotos`);
  }

  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const llave = crypto.pbkdf2Sync(clave, salt, ITERACIONES, 32, "sha256");
  const cifrador = crypto.createCipheriv("aes-256-gcm", llave, iv);
  const texto = JSON.stringify({ id, ...carta });
  const datos = Buffer.concat([cifrador.update(texto, "utf8"), cifrador.final(), cifrador.getAuthTag()]);

  salida[id] = {
    salt: salt.toString("base64"),
    iv: iv.toString("base64"),
    datos: datos.toString("base64"),
  };
}

fs.writeFileSync(
  "cartas.js",
  `/* GENERADO por cifrar.js. No lo edites a mano: cambia privado/cartas-privadas.json y vuelve a correr "node cifrar.js". */\n` +
    `const ITERACIONES = ${ITERACIONES};\n` +
    `const CARTAS_CIFRADAS = ${JSON.stringify(salida, null, 2)};\n`
);
const mb = (fs.statSync("cartas.js").size / 1e6).toFixed(1);
console.log(`✓ cartas.js generado con ${Object.keys(salida).length} cartas cifradas (${mb} MB)`);