/****************************
 * CONFIGURACIÓN
 ****************************/
const SHEET_URL = "https://script.google.com/macros/s/AKfycbxk_4Wn5_WjdXmGUwFGDbow26C1cmXYm-h5pWkG8lVd-xOxkjFTXxF1T6gtBTuHFhzl/exec";
const WHATSAPP_NUMERO = "522731180394";

/****************************
 * SONIDO
 ****************************/
let sonidoActivo = true;
let audioCtx = null;

document.addEventListener("click", () => {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}, { once: true });

function playSound(freq = 600, duration = 0.08) {
  if (!sonidoActivo || !audioCtx) return;

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.frequency.value = freq;
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

/****************************
 * PARTIDOS
 ****************************/
const partidosData = [
  "Guadalajara vs Tigres",
  "Cruz Azul vs Atlas",
  "Pachuca vs Toluca",
  "Pumas vs América",
  "Real Sociedad vs Real Betis",
  "Barcelona vs Real Madrid",
  "Liverpool vs Chelsea",
  "Nottingham vs Newcastle",
  "Crystal Palace vs Everton",
  "West Ham vs Arsenal"
];

let seleccionActual = [];
let quinielas = [];

/****************************
 * CARGA
 ****************************/
document.addEventListener("DOMContentLoaded", () => {
  const cont = document.getElementById("partidos");
  cont.innerHTML = "";

  partidosData.forEach((p, i) => {
    cont.innerHTML += `
      <div class="partido">
        <span class="equipo">${p}</span>
        <div class="botones">
          <button onclick="sel(${i},'L',this)">L</button>
          <button onclick="sel(${i},'E',this)">E</button>
          <button onclick="sel(${i},'V',this)">V</button>
        </div>
      </div>
    `;
  });

  actualizarEstado();
});

/****************************
 * UTILIDADES
 ****************************/
function esSencilla(p) {
  return p.every(x => x.length === 1);
}

function contarDobles(p) {
  return p.filter(x => x && x.length === 2).length;
}

/****************************
 * SELECCIÓN
 ****************************/
function sel(i, v, btn) {

  playSound(700);

  if (!seleccionActual[i]) seleccionActual[i] = [];

  const idx = seleccionActual[i].indexOf(v);

  if (idx === -1) {

    if (seleccionActual[i].length >= 2) {
      return alert(`❌ No se permiten triples.

Opciones válidas:

• Sencillas:
• 1 X $10 / 3 X $25 /6 X $50
• 3 dobles ($30)
• 5 dobles ($50)
• 7 dobles ($80)`);
    }

    const doblesActuales = contarDobles(seleccionActual);

    if (seleccionActual[i].length === 1 && doblesActuales >= 7) {
      return alert(`❌ Máximo permitido: 7 dobles.

Opciones válidas:

• Sencillas:
• 1 X $10 / 3 X $25 /6 X $50
• 3 dobles ($30)
• 5 dobles ($50)
• 7 dobles ($80)`);
    }

    seleccionActual[i].push(v);

  } else {
    seleccionActual[i].splice(idx, 1);
  }

  btn.parentNode.querySelectorAll("button")
    .forEach(b => b.classList.remove("seleccionado"));

  seleccionActual[i].forEach(s => {
    const pos = s === "L" ? 1 : s === "E" ? 2 : 3;

    btn.parentNode.querySelector(`button:nth-child(${pos})`)
      ?.classList.add("seleccionado");
  });

  actualizarEstado();
}

/****************************
 * COSTOS
 ****************************/
function calcularTotal(p) {

  if (esSencilla(p)) return 10;

  const dobles = contarDobles(p);

  if (dobles === 3) return 30;
  if (dobles === 5) return 50;
  if (dobles === 7) return 80;

  return 0;
}

function calcularPromoSencillas(c) {

  let total = 0;

  total += Math.floor(c / 6) * 50;
  c %= 6;

  total += Math.floor(c / 3) * 25;
  c %= 3;

  total += c * 10;

  return total;
}

/****************************
 * VALIDACIÓN
 ****************************/
function sistemaValido(p) {
  if (esSencilla(p)) return true;

  const dobles = contarDobles(p);
  return [3, 5, 7].includes(dobles);
}

/****************************
 * AGREGAR
 ****************************/
function agregar() {

  const nombre = document.getElementById("nombre").value.trim();
  const tel = document.getElementById("telefono").value.trim();

  if (!nombre || !/^\d{10}$/.test(tel))
    return alert("❌ Datos inválidos");

  if (
    seleccionActual.length !== partidosData.length ||
    seleccionActual.some(p => !p || p.length === 0)
  ) {
    return alert("❌ Completa todos los partidos");
  }

  if (!sistemaValido(seleccionActual)) {
    return alert(`❌ Sistema inválido.

Solo puedes registrar:

• Sencillas:
• 1 X $10 / 3 X $25 /6 X $50
• 3 dobles ($30)
• 5 dobles ($50)
• 7 dobles ($80)`);
  }

  const folio = Math.random().toString(36).substring(2, 8).toUpperCase();

  quinielas.push({
    folio,
    nombre,
    tel,
    pronosticos: JSON.parse(JSON.stringify(seleccionActual))
  });

  const data = {
    fecha: new Date().toLocaleString(),
    folio,
    nombre,
    telefono: tel,
    total: calcularTotal(seleccionActual)
  };

  seleccionActual.forEach((p, i) => {
    data["p" + (i + 1)] = p.join("/");
  });

  fetch(SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });

  mostrarRegistros();
  limpiar();
  actualizarWhatsApp();
}

/****************************
 * TABLA
 ****************************/
function mostrarRegistros() {

  const tbody = document.querySelector("#registros tbody");
  tbody.innerHTML = "";

  let sencillas = 0;
  let total = 0;

  quinielas.forEach((q, i) => {

    let filaTotal = "";

    if (esSencilla(q.pronosticos)) {
      sencillas++;
      filaTotal = "PROMO";
    } else {
      const t = calcularTotal(q.pronosticos);
      total += t;
      filaTotal = `$${t}`;
    }

    tbody.innerHTML += `
      <tr>
        <td>${i + 1}</td>
        <td>${q.folio}</td>
        <td>${q.nombre}</td>
        <td>${q.tel}</td>
        ${q.pronosticos.map(p => `<td>${p.join("/")}</td>`).join("")}
        <td>${filaTotal}</td>
      </tr>
    `;
  });

  total += calcularPromoSencillas(sencillas);

  document.getElementById("totalP").innerText = total;
}

/****************************
 * ESTADO
 ****************************/
function actualizarEstado() {

  const dobles = contarDobles(seleccionActual);
  const precio = calcularTotal(seleccionActual);

  document.getElementById("estadoJuego").innerText =
    `Dobles: ${dobles}`;

  document.getElementById("precioActual").innerText =
    precio ? `Total: $${precio}` : "Sistema inválido";
}

/****************************
 * BOTONES
 ****************************/
function limpiar() {
  seleccionActual = [];

  document.querySelectorAll("#partidos button")
    .forEach(b => b.classList.remove("seleccionado"));

  actualizarEstado();
}

function aleatorio() {
  limpiar();

  partidosData.forEach((_, i) => {
    const ops = ["L", "E", "V"];
    const r = ops[Math.floor(Math.random() * 3)];

    seleccionActual[i] = [r];

    document.querySelectorAll(
      `.partido:nth-child(${i + 1}) .botones button`
    )[r === "L" ? 0 : r === "E" ? 1 : 2]
      .classList.add("seleccionado");
  });

  actualizarEstado();
}

function reiniciar() {
  quinielas = [];
  limpiar();

  document.querySelector("#registros tbody").innerHTML = "";
  document.getElementById("totalP").innerText = "0";

  actualizarWhatsApp();
}

function toggleSonido() {
  sonidoActivo = !sonidoActivo;

  document.getElementById("toggleSonido").innerText =
    sonidoActivo ? "🔊 Sonido ON" : "🔇 Sonido OFF";
}

/****************************
 * WHATSAPP
 ****************************/
function actualizarWhatsApp() {

  let texto = "🚨 Quinielas GL ⚽🏆\n\n";
  let sencillas = 0;
  let totalNoSencillas = 0;

  quinielas.forEach((q, i) => {

    const pronos = q.pronosticos
      .map((p, j) => `P${j + 1}:${p.join("/")}`)
      .join(" | ");

    texto += `${i + 1}) ${q.nombre} - ${q.folio}\n`;
    texto += `${pronos}\n`;

    if (esSencilla(q.pronosticos)) {
      sencillas++;
      texto += `Tipo: Sencilla\n\n`;
    } else {
      const t = calcularTotal(q.pronosticos);
      totalNoSencillas += t;
      texto += `COBERTURA: $${t}\n\n`;
    }
  });

  const promo = calcularPromoSencillas(sencillas);
  const totalFinal = totalNoSencillas + promo;

  texto += `🎟️ Promo sencillas: $${promo}\n`;
  texto += `⚙️ DOBLES: $${totalNoSencillas}\n`;
  texto += `💰 TOTAL: $${totalFinal}`;

  const wa = document.querySelector(".whatsapp");

  wa.href = `https://wa.me/${WHATSAPP_NUMERO}?text=${encodeURIComponent(texto)}`;
  wa.target = "_blank";
}