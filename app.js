"use strict";
/* Catálogo NES para iPad y iPhone. La colección vive en el dispositivo y se guarda o se carga como «coleccion.db»,
   el mismo archivo (SQLite) que usa el programa de escritorio. */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const miles = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const plural = (n, a, b) => `${miles(n)} ${n === 1 ? a : b}`;
const TIPOS = [["oficial", "Oficiales", "Oficial"], ["sinlic", "Sin licencia", "Sin licencia"],
  ["proto", "Prototipos y muestras", "Prototipo o muestra"], ["pirata", "Piratas", "Pirata"],
  ["casero", "Caseros / posteriores", "Casero o posterior"], ["reed", "Reediciones modernas", "Reedición moderna"]];
const TIPO1 = Object.fromEntries(TIPOS.map(t => [t[0], t[2]]));
const SOPORTES = {NES: "Cartucho", FDS: "Famicom Disk System", GB: "Game Boy", GBC: "Game Boy Color"};
const SERIES = {nes: ["Serie negra", ...["Acción", "Arcade", "Deportes", "Educación", "Pistola", "Programable", "Robot"].map(x => "Serie negra · " + x)], gb: ["Cartucho negro"]};
const listaSerie = n => n ? [...new Set([n.split(" · ")[0], n])] : [];
const serieDe = e => (e.z || []).slice(-1)[0] || "";
const CONSOLAS = {nes: ["NES", "FDS"], gb: ["GB", "GBC"]}, CATALOGOS = {catalogo: "nes", gameboy: "gb"};
const consola = e => CONSOLAS.gb.includes(e.s) ? "gb" : "nes";
const ESTADOS = [["tengo", "Lo tengo", "#3E9A3E", "✓"], ["deseo", "Lo busco", "#C97A10", "♥"],
  ["intercambio", "Para cambiar", "#2379B5", "⇄"], ["vender", "Para vender", "#C43D39", "€"]];
const EST = Object.fromEntries(ESTADOS.map(e => [e[0], e]));
const MIOS = ["tengo", "intercambio", "vender"];
const CONSERVA = ["", "Suelto", "Con caja", "Completo (caja y manual)", "Precintado"];
const MESES = ["", "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const CAMPOS = ["estado", "conserva", "precio", "valor", "fecha", "nota", "puntos", "alta", "gastos"];
const PRECIOS = [["suelto", "Suelto", "Suelto"], ["caja", "Con caja", "Con caja"], ["completo", "Completo (caja y manual)", "Completo"], ["precintado", "Precintado", "Precintado"]];
const CORTO = {catalogo: "NES", gameboy: "Game Boy", coleccion: "Colección", buscados: "Busco", estadisticas: "Datos"};
const TRAZO = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"';
const MODULOS = [["inicio", "Inicio", `<path ${TRAZO} d="M3 11 12 4l9 7M6 10v10h12V10"/>`],
  ["catalogo", "Catálogo NES", `<path ${TRAZO} d="M5 3h14v18H5zM9 6h7v7H9zM9 21v-3h7v3"/>`],
  ["gameboy", "Catálogo Game Boy", `<path ${TRAZO} d="M6 2.5h12v16a3 3 0 0 1-3 3H6zM9 5.5h6v5H9zM9 14v3M7.5 15.5h3M15 14.5v.01M13.5 16.5v.01"/>`],
  ["coleccion", "Mi colección", `<path ${TRAZO} d="M4 5h4v14H4zM8 8h4v11H8zM13 6l4-1 3 14-4 1z"/>`],
  ["buscados", "Los que busco", `<path ${TRAZO} d="M12 20 4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6z"/>`],
  ["valoracion", "Valoración", `<circle ${TRAZO} cx="12" cy="12" r="9"/><path ${TRAZO} d="M15.5 8.5a4.5 4.5 0 1 0 0 7M7 11h6M7 13.5h6"/>`],
  ["estadisticas", "Estadísticas", `<path ${TRAZO} d="M4 20h16M7 20v-7M12 20V5M17 20v-10"/>`]];
const norm = x => String(x ?? "").normalize("NFKD").replace(/[^\x00-\x7f]/g, "").toLowerCase().replace(/'/g, "")
  .replace(/[^0-9a-z]+/g, " ").trim();
const claveOrden = t => norm((t || "").replace(/^(The|A|An|El|La|Los|Las|Le|Les) /, ""));
const euros = v => v == null ? "" : v.toLocaleString("es-ES", {minimumFractionDigits: 2, maximumFractionDigits: 2}) + "\u00a0€";
const hoy = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-"); };
function numero(t) {
  let s = String(t || "").replace(/[€\s]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  if (!/^\d+(\.\d+)?$/.test(s)) throw new Error("importe");
  return +s;
}

/* ------------------------------------------------------------------ almacén del dispositivo */
const bd = new Promise((ok, mal) => {
  const r = indexedDB.open("catalogo-nes", 1);
  r.onupgradeneeded = () => ["datos", "fotos"].forEach(n => r.result.createObjectStore(n));
  r.onsuccess = () => ok(r.result);
  r.onerror = () => mal(r.error);
});
const op = async (tabla, modo, f) => {
  const d = await bd;
  return new Promise((ok, mal) => {
    const t = d.transaction(tabla, modo), r = f(t.objectStore(tabla));
    t.oncomplete = () => ok(r && r.result);
    t.onerror = t.onabort = () => mal(t.error);
  });
};
let D = {mio: {}, cambios: {}, propios: {}, precios: {}, sucio: false, op: {}};
let cola = Promise.resolve();
function persistir(cambio = true) {
  if (cambio) D.sucio = true;
  const copia = JSON.parse(JSON.stringify(D));
  cola = cola.then(() => op("datos", "readwrite", s => s.put(copia, "todo")))
    .catch(() => avisar("No se ha podido guardar en el dispositivo. Libera espacio y vuelve a probar."));
  $("#b-guardar").hidden = !D.sucio;
  return cola;
}

/* ------------------------------------------------------------------ catálogo */
let CAT, titulos = [], eds = new Map(), fotos = new Set();
function montar() {
  titulos = []; eds = new Map();
  const meter = (nombre, w, l) => {
    const t = {t: nombre, w, e: l, n: titulos.length};
    l.forEach(e => { e._t = t; eds.set(e.i, e); });
    titulos.push(t);
    return t;
  };
  for (const t of CAT.titulos) meter(t.t, t.w || "nes", t.e.map(e => ({...e, g: t.g || "", j: t.j || 0, f: t.f || ""})));
  const porNombre = new Map(titulos.map(t => [t.w + norm(t.t), t]));
  for (const [i, p] of Object.entries(D.propios)) {
    const e = {...p.datos, i}, w = consola(e), k = w + norm(p.titulo), t = porNombre.get(k);
    if (t) { e._t = t; t.e.push(e); eds.set(i, e); } else porNombre.set(k, meter(p.titulo, w, [e]));
  }
  for (const [i, c] of Object.entries(D.cambios)) if (eds.has(i)) Object.assign(eds.get(i), c);
  titulos.forEach(preparar);
}
function preparar(t) {
  t.orden = claveOrden(t.t);
  const of = t.e.filter(e => e.a && e.k === "oficial"), con = of.length ? of : t.e.filter(e => e.a);
  t.a = con.length ? Math.min(...con.map(e => e.a)) : 0;
  t.e.forEach(e => { e._b = norm([t.t, e.t, e.p, e.d, e.n, e.f, (e.x || []).join(" "), (e.z || []).join(" ")].join(" ")); });
}
const estado = e => (D.mio[e.i] || {}).estado || "";
const esMio = e => MIOS.includes(estado(e));
const coste = i => { const m = D.mio[i] || {}; return m.precio == null && m.gastos == null ? null : (m.precio || 0) + (m.gastos || 0); };
function valorDe(i) {
  const m = D.mio[i] || {}, p = D.precios[i] || {};
  if (m.valor != null) return [m.valor, "fijado por ti"];
  const n = m.conserva || "Suelto", k = PRECIOS.find(x => x[1] === n), v = k ? p[k[0]] : null;
  return v == null ? [null, ""] : [v, `precio «${n}»${m.conserva ? "" : " (sin conservación puesta)"}`];
}
const conSigno = v => v == null ? "" : (v > 0 ? "+" : "") + euros(v);
const nuevoFiltro = m => ({tipos: new Set(CATALOGOS[m] ? ["oficial"] : []), consola: CATALOGOS[m] || "", sop: new Set(), regiones: new Set(), anios: new Set(), generos: new Set(),
  companias: new Set(), mios: m === "coleccion" ? MIOS : m === "buscados" ? ["deseo"] : null, buscar: "", letra: "", serie: "", faltan: false, sin: false});
const filtros = {catalogo: nuevoFiltro("catalogo"), gameboy: nuevoFiltro("gameboy"), coleccion: nuevoFiltro("coleccion"), buscados: nuevoFiltro("buscados")};
const TRES = ["Japón", "EE. UU.", "Europa"];
const regionVale = (e, rs) => (e.r || []).some(r => rs.has(r)) || ((e.r || []).includes("Mundial") && e.k === "oficial" && TRES.some(r => rs.has(r)));
function filtrar(f, agrupar = true) {
  const pal = norm(f.buscar).split(" ").filter(Boolean), sal = [];
  for (const t of titulos) {
    if (f.consola && t.w !== f.consola) continue;
    const ini = t.orden[0] || "";
    if (f.letra && (f.letra === "#" ? /[a-z]/.test(ini) : ini !== f.letra.toLowerCase())) continue;
    if (f.faltan && t.e.some(esMio)) continue;
    const l = t.e.filter(e => (!f.tipos.size || f.tipos.has(e.k)) && (!f.regiones.size || regionVale(e, f.regiones))
      && (!f.generos.size || f.generos.has(e.g || "")) && (!f.anios.size || f.anios.has(e.a || t.a))
      && (!f.sop.size || f.sop.has(e.s || "NES")) && (!f.serie || (e.z || []).includes(f.serie)) && (!f.companias.size || f.companias.has(e.p || ""))
      && (!f.mios || f.mios.includes(estado(e))) && (!f.sin || !tieneImg(e, "c")) && pal.every(p => e._b.includes(p)));
    if (!l.length) continue;
    if (agrupar) sal.push({t, eds: l, ed: mejor(l), nombre: t.t});
    else l.forEach(e => sal.push({t, eds: [e], ed: e, nombre: e.t}));
  }
  const ks = new Map(sal.map(i => [i, agrupar ? i.t.orden : claveOrden(i.nombre)]));
  return sal.sort((a, b) => ks.get(a) < ks.get(b) ? -1 : ks.get(a) > ks.get(b) ? 1 : 0);
}
function mejor(l) {
  const pr = D.op.preferida2 || "España", orden = [pr, ...(pr === "España" ? ["Europa", "Mundial", "EE. UU.", "Japón"] : ["EE. UU.", "Europa", "Mundial", "Japón"]).filter(r => r !== pr)];
  const nota = e => {
    const i = orden.findIndex(r => (e.r || []).includes(r));
    return (esMio(e) ? 0 : 1000) + (e.k === "oficial" ? 0 : 500) + (tieneImg(e, "c") ? 0 : 200) + (i < 0 ? 9 : i) * 10 + (e.s === "FDS" || e.s === "GBC" ? 1 : 0);
  };
  return l.reduce((a, b) => nota(b) < nota(a) ? b : a);
}
function cuentaDe(w) {
  const l = titulos.filter(t => t.w === w).map(t => t.e.filter(e => e.k === "oficial").length).filter(Boolean);
  return [l.length, l.reduce((a, b) => a + b, 0)];
}
function resumen() {
  const of = [...eds.values()].filter(e => e.k === "oficial"), n = {tengo: 0, deseo: 0, intercambio: 0, vender: 0};
  let pagado = 0, valor = 0, mias = 0; const tm = new Set();
  for (const [i, m] of Object.entries(D.mio)) {
    const e = eds.get(i);
    if (!e || !(m.estado in n)) continue;
    n[m.estado]++;
    if (MIOS.includes(m.estado)) { mias++; pagado += coste(i) || 0; valor += valorDe(i)[0] || 0; if (e.k === "oficial") tm.add(e._t); }
  }
  return {titulos: new Set(of.map(e => e._t)).size, ediciones: of.length, todo: titulos.length, n, mias, pagado, valor, tm: tm.size};
}

/* ------------------------------------------------------------------ carátulas */
const SIS = {NES: "Nintendo - Nintendo Entertainment System", FDS: "Nintendo - Family Computer Disk System", GB: "Nintendo - Game Boy", GBC: "Nintendo - Game Boy Color"};
const CARTUCHOS = "https://raw.githubusercontent.com/dually8/nes-cart-browser/441bc6041c079e06646fa10fbd8caf836b8227eb/static/assets/";
const claveFoto = (e, tipo) => tipo === "ct" ? "ct|" + e.i : e.i;
const conFoto = (e, tipo) => (tipo === "c" || tipo === "ct") && fotos.has(claveFoto(e, tipo));
const tipoGal = () => D.op.ver === "cartuchos" ? "ct" : "c";
const CARP = {c: "Named_Boxarts", ti: "Named_Titles", ca: "Named_Snaps"};
const ALMACEN = "nes-imagenes";
const tieneImg = (e, tipo) => !!e[tipo] || conFoto(e, tipo);
const claveImg = (e, tipo) => new URL(`imagen-local/${e.s || "NES"}/${tipo}/${encodeURIComponent(e[tipo])}.jpg`, location.href.split(/[?#]/)[0]).href;
const urls = new Map();
let activas = 0, sinRed = 0; const espera = [];
const turno = () => activas < 6 ? (activas++, Promise.resolve()) : new Promise(r => espera.push(r));
const libre = () => { const s = espera.pop(); s ? s() : activas--; };
async function reducir(blob, lado = 520, calidad = .86) {
  const url = URL.createObjectURL(blob);
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    const k = Math.min(1, lado / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    const x = c.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
    x.imageSmoothingQuality = "high";
    x.drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, "image/jpeg", calidad));
    c.width = c.height = 0;
    if (!b) throw new Error("imagen");
    return b;
  } finally { URL.revokeObjectURL(url); }
}
async function bajar(e, tipo, lado, calidad) {
  const fin = `/${CARP[tipo]}/${encodeURIComponent(e[tipo] + ".png")}`, sis = SIS[e.s || "NES"];
  let falta = false;
  for (const u of tipo === "ct" ? [`${CARTUCHOS}${encodeURIComponent(e.ct)}.webp`] : [`https://raw.githubusercontent.com/libretro-thumbnails/${sis.replace(/ /g, "_")}/master${fin}`,
    `https://thumbnails.libretro.com/${encodeURIComponent(sis)}${fin}`]) {
    try {
      const corte = new AbortController(), reloj = setTimeout(() => corte.abort(), 25000);
      try {
        const r = await fetch(u, {signal: corte.signal, cache: "no-store", referrerPolicy: "no-referrer"});
        if (r.status === 404) { falta = true; continue; }
        if (r.ok) return await reducir(await r.blob(), lado, calidad);
      } finally { clearTimeout(reloj); }
    } catch { /* se prueba con el otro servidor */ }
  }
  throw new Error(falta ? "no-existe" : "sin-red");
}
async function traer(e, tipo) {
  if (conFoto(e, tipo)) return op("fotos", "readonly", s => s.get(claveFoto(e, tipo)));
  const a = await caches.open(ALMACEN), k = claveImg(e, tipo), r = await a.match(k);
  if (r) return r.blob();
  await turno();
  try {
    const b = await bajar(e, tipo);
    try { await a.put(k, new Response(b, {headers: {"Content-Type": "image/jpeg"}})); } catch (x) { if (x.name === "QuotaExceededError") lleno = true; }
    return b;
  } finally { libre(); }
}
let lleno = false;
async function urlImg(e, tipo) {
  const k = (conFoto(e, tipo) ? "f:" + claveFoto(e, tipo) : e.s + tipo + e[tipo]);
  if (urls.has(k)) { const u = urls.get(k); urls.delete(k); urls.set(k, u); return u; }
  const b = await traer(e, tipo);
  if (urls.has(k)) return urls.get(k);
  const u = URL.createObjectURL(b);
  urls.set(k, u);
  if (urls.size > 500) {
    const enUso = new Set([...document.images].map(i => i.src));
    for (const [c, v] of urls) { if (urls.size <= 400) break; if (!enUso.has(v)) { URL.revokeObjectURL(v); urls.delete(c); } }
  }
  return u;
}
const hueco = texto => `<div class="sin">${esc(texto)}</div>`;
async function ponerImg(caja, e, tipo, nombre) {
  caja.dataset.ok = "1";
  try {
    const u = await urlImg(e, tipo), im = new Image();
    im.alt = `${{c: "Carátula", ct: "Cartucho", ti: "Pantalla de título", ca: "Imagen del juego"}[tipo]} de ${nombre}`;
    im.src = u;
    caja.replaceChildren(im);
  } catch (x) {
    if (x.message !== "no-existe") { sinRed = Date.now(); delete caja.dataset.ok; }
    caja.innerHTML = hueco(caja.classList.contains("grande") ? (x.message === "no-existe" ? "No se encuentra esta imagen."
      : "No se puede descargar ahora. Se verá cuando haya conexión.") : nombre);
  }
}

/* ------------------------------------------------------------------ piezas de la pantalla */
let modulo = "inicio", items = [], pintados = 0, actual = null, imgTipo = "c", vigia = null, fin = null;
const ancha = matchMedia("(min-width:1000px)");
let relojAviso;
function avisar(t) {
  const a = $("#aviso");
  a.textContent = t; a.classList.add("ver");
  clearTimeout(relojAviso); relojAviso = setTimeout(() => a.classList.remove("ver"), 3500);
}
let alCerrar = null;
function hoja(titulo, html) {
  const h = $("#hoja");
  h.innerHTML = `<div class="htit"><h2>${esc(titulo)}</h2><button class="redondo" data-cerrar aria-label="Cerrar">✕</button></div><div class="cuerpo">${html}</div>`;
  h.querySelector("[data-cerrar]").onclick = cerrar;
  if (!h.open) h.showModal();
  h.scrollTop = 0;
  return h;
}
function cerrar() { if ($("#hoja").open) $("#hoja").close(); }
$("#hoja").addEventListener("close", () => { if (!$("#hoja").open) $("#hoja").innerHTML = ""; const f = alCerrar; alCerrar = null; if (f) f(); });
$("#hoja").addEventListener("click", e => { if (e.target === $("#hoja") && !$("#hoja form")) cerrar(); });
function preguntar(titulo, texto, si) {
  return new Promise(ok => {
    const h = hoja(titulo, `<p>${esc(texto)}</p><div class="acc"><button class="primario" id="si">${esc(si)}</button><button id="no">Cancelar</button></div>`);
    let r = false;
    alCerrar = () => ok(r);
    h.querySelector("#si").onclick = () => { r = true; cerrar(); };
    h.querySelector("#no").onclick = cerrar;
  });
}
function tema() {
  const o = D.op.tema ? D.op.tema === "oscuro" : matchMedia("(prefers-color-scheme:dark)").matches;
  document.documentElement.classList.toggle("oscuro", o);
  $("meta[name=theme-color]").content = o ? "#1B1D21" : "#DCE6F2";
  return o;
}
function ir(m) {
  modulo = m; actual = null;
  $("#titulo").textContent = m === "inicio" ? "Catálogo NES" : MODULOS.find(x => x[0] === m)[1];
  $("#nav").innerHTML = MODULOS.map(([k, n, s]) => `<button data-m="${k}" ${k === m ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg><span class="largo">${n}</span><span class="corto">${CORTO[k] || n}</span></button>`).join("");
  $("#nav").querySelectorAll("button").forEach(b => b.onclick = () => ir(b.dataset.m));
  $("#lado").hidden = true;
  $("#main").scrollTop = 0;
  pintar();
}
function pintar() {
  if (vigia) vigia.disconnect();
  if (fin) fin.disconnect();
  ({inicio: verInicio, estadisticas: verEst, valoracion: verValor}[modulo] || verLista)();
}

/* ------------------------------------------------------------------ inicio */
function verInicio() {
  const r = resumen(), [n1, e1] = cuentaDe("nes"), [n2, e2] = cuentaDe("gb");
  const grafico = (w, color) => {
    const cu = {}, mi = {};
    for (const t of titulos) if (t.w === w && t.a && t.e.some(e => e.k === "oficial")) {
      cu[t.a] = (cu[t.a] || 0) + 1;
      if (t.e.some(e => e.k === "oficial" && esMio(e))) mi[t.a] = (mi[t.a] || 0) + 1;
    }
    const tope = Math.max(...Object.values(cu));
    return `<div class="anios">${Object.keys(cu).sort().map(a => `<button data-a="${a}" data-w="${w}" aria-label="${a}: ${cu[a]} títulos">${cu[a]}<i style="background:${color};height:${Math.round(cu[a] / tope * 120)}px"><u style="height:${100 * (mi[a] || 0) / cu[a]}%"></u></i>${ancha.matches ? a : "’" + a.slice(2)}</button>`).join("")}</div>`;
  };
  const tarj = (d, c, n, v, s) =>
    `<button class="tarjeta" data-ir="${d}" style="--c:${c}"><b>${n}</b><strong>${miles(v)}</strong><small>${s}</small></button>`;
  $("#main").innerHTML = `<div class="tarjetas">${tarj("catalogo", "#C62828", "Catálogo NES", n1, `títulos oficiales, ${miles(e1)} ediciones`)}
    ${tarj("gameboy", "#2A5CA8", "Catálogo Game Boy", n2, `títulos oficiales, ${miles(e2)} ediciones`)}
    ${tarj("coleccion", "#3E9A3E", "Mi colección", r.mias, `${r.n.intercambio} para cambiar · ${r.n.vender} para vender`)}
    ${tarj("buscados", "#C97A10", "Los que busco", r.n.deseo, "los que quieres conseguir")}</div>
    ${r.mias ? `<p>Tienes ${plural(r.tm, "título oficial", "títulos oficiales")} de ${miles(r.titulos)}.${r.pagado ? ` Te ha costado ${euros(r.pagado)}.` : ""}${r.valor ? ` Vale ${euros(r.valor)}.` : ""}</p>`
      : `<p>Aún no has marcado ningún juego. Elige uno en el catálogo y pulsa «Lo tengo» o «Lo busco», o carga tu colección del ordenador.</p>`}
    <button id="i-cargar">Cargar colección…</button>
    <h2>NES: títulos oficiales por año</h2>${grafico("nes", "#E06666")}<h2>Game Boy: títulos oficiales por año</h2>${grafico("gb", "#4A90D9")}
    ${r.mias ? '<p class="sub">En verde, los que tienes.</p>' : ""}`;
  $("#i-cargar").onclick = pedirArchivo;
  $("#main").querySelectorAll("[data-ir]").forEach(b => b.onclick = () => {
    const d = b.dataset.ir;
    if (CATALOGOS[d]) filtros[d] = nuevoFiltro(d);
    ir(d);
  });
  $("#main").querySelectorAll("[data-a]").forEach(b => b.onclick = () => {
    const m = b.dataset.w === "gb" ? "gameboy" : "catalogo";
    filtros[m] = nuevoFiltro(m); filtros[m].anios.add(+b.dataset.a); ir(m);
  });
}

/* ------------------------------------------------------------------ galería y lista */
const agrupar = () => D.op.agrupar !== false;
const nFiltros = f => f.regiones.size + f.anios.size + f.generos.size + f.companias.size + f.faltan + (f.serie ? 1 : 0) + f.sop.size + f.sin
  + (CATALOGOS[modulo] ? (f.tipos.size === 1 && f.tipos.has("oficial") ? 0 : 1) : f.tipos.size);
function verLista() {
  const f = filtros[modulo];
  $("#main").innerHTML = `<div class="barra"><div class="fila"><input type="search" id="buscar" placeholder="Título, editora, saga o código" aria-label="Buscar" autocomplete="off" autocorrect="off" enterkeyhint="search" value="${esc(f.buscar)}">
    <button id="b-filtro">Filtro</button></div><div class="abc" role="group" aria-label="Letra">${["", "#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map(l => `<button data-l="${l}">${l || "Todos"}</button>`).join("")}</div>
    <div class="cuenta"><span id="cuenta"></span><button class="enlace" id="b-vista">Vista…</button></div></div><div id="juegos"></div><div id="fin"></div>`;
  let reloj;
  $("#buscar").oninput = e => { clearTimeout(reloj); reloj = setTimeout(() => { f.buscar = e.target.value; aplicar(); }, 200); };
  $("#buscar").onkeydown = e => { if (e.key === "Enter") e.target.blur(); };
  $("#main").querySelectorAll("[data-l]").forEach(b => b.onclick = () => { f.letra = b.dataset.l; aplicar(); });
  $("#b-filtro").onclick = verFiltro;
  $("#b-vista").onclick = verVista;
  vigia = new IntersectionObserver(es => es.forEach(x => {
    if (!x.isIntersecting || x.target.dataset.ok) return;
    const it = items[+x.target.parentNode.dataset.n];
    if (it && tieneImg(it.ed, tipoGal())) ponerImg(x.target, it.ed, tipoGal(), it.nombre);
  }), {root: $("#main"), rootMargin: "300px"});
  fin = new IntersectionObserver(es => { if (es[0].isIntersecting) masItems(); }, {root: $("#main"), rootMargin: "900px"});
  $("#juegos").onclick = e => {
    const b = e.target.closest("[data-n]");
    if (b) elegir(items[+b.dataset.n].ed.i);
  };
  aplicar();
}
function aplicar(mantener) {
  const f = filtros[modulo], n = pintados, y = $("#main").scrollTop;
  items = filtrar(f, agrupar());
  const ne = items.reduce((s, i) => s + i.eds.length, 0);
  $("#cuenta").textContent = (agrupar() ? plural(items.length, "título", "títulos") + " · " : "") + plural(ne, "edición", "ediciones");
  const k = nFiltros(f);
  $("#b-filtro").textContent = k ? `Filtro (${k})` : "Filtro";
  $("#main").querySelectorAll("[data-l]").forEach(b => b.setAttribute("aria-pressed", b.dataset.l === f.letra));
  const j = $("#juegos"), lista = D.op.ver === "lista";
  vigia.disconnect(); fin.disconnect();
  j.className = lista ? "lista" : "rejilla";
  j.style.setProperty("--ancho", {p: "104px", m: "150px", g: "220px"}[D.op.tam || "m"]);
  j.innerHTML = items.length ? "" : `<p class="vacio" style="grid-column:1/-1">${!CATALOGOS[modulo] && !k && !f.buscar && !f.letra
    ? (modulo === "coleccion" ? "Aquí saldrán los juegos que marques con «Lo tengo»." : "Aquí saldrán los juegos que marques con «Lo busco».") : "Ningún juego cumple este filtro."}</p>`;
  pintados = 0;
  masItems(mantener ? Math.max(n, 120) : 120);
  $("#main").scrollTop = mantener ? y : 0;
  fin.observe($("#fin"));
}
function masItems(cuantos = 120) {
  if (pintados >= items.length) return;
  const lista = D.op.ver === "lista", hasta = Math.min(items.length, pintados + cuantos), trozos = [];
  for (let n = pintados; n < hasta; n++) {
    const it = items[n], e = it.ed, est = ["tengo", "intercambio", "vender", "deseo"].find(s => it.eds.some(x => estado(x) === s));
    const reg = it.eds.length > 1 ? `${it.eds.length} ediciones` : (e.r || []).join(", ");
    const m = est ? `<span class="marca" style="background:${EST[est][2]}" role="img" aria-label="${EST[est][1]}">${EST[est][3]}</span>` : "";
    const pie = [e.a || it.t.a || "", reg, ...(lista ? [e.g, e.p] : [])].filter(Boolean).map(esc).join(" · ");
    const img = `<div class="img">${hueco(it.nombre)}</div>`, sel = actual && it.eds.some(x => x.i === actual) ? " sel" : "";
    trozos.push(lista ? `<button class="linea${sel}" data-n="${n}">${img}<span><b>${esc(it.nombre)}</b><small>${pie}</small></span>${m}</button>`
      : `<button class="ficha${sel}" data-n="${n}">${img}<b>${esc(it.nombre)}</b><small>${pie}</small>${m}</button>`);
  }
  const j = $("#juegos"), antes = j.children.length;
  j.insertAdjacentHTML("beforeend", trozos.join(""));
  for (let i = pintados ? antes : 0; i < j.children.length; i++) { const c = j.children[i].querySelector(".img"); if (c) vigia.observe(c); }
  pintados = hasta;
  fin.unobserve($("#fin")); fin.observe($("#fin"));
}
function verVista() {
  const o = D.op, seg = (k, act, ops) => `<div class="seg" data-k="${k}">${ops.map(([v, n]) => `<button data-v="${v}" aria-pressed="${v === act}">${n}</button>`).join("")}</div>`;
  const h = hoja("Vista", `<p class="sub">Cómo se ven</p>${seg("ver", o.ver || "galeria", [["galeria", "Carátulas"], ["cartuchos", "Cartuchos"], ["lista", "Lista"]])}
    <p class="sub">Tamaño de las carátulas</p>${seg("tam", o.tam || "m", [["p", "Pequeñas"], ["m", "Medianas"], ["g", "Grandes"]])}
    <p class="sub">Ediciones del mismo juego</p>${seg("agrupar", String(agrupar()), [["true", "Agrupadas"], ["false", "Por separado"]])}
    <p class="sub">Carátula preferida al agrupar</p>${seg("preferida2", o.preferida2 || "España", [["España", "España"], ["Europa", "Europa"], ["EE. UU.", "EE. UU."], ["Japón", "Japón"]])}`);
  h.querySelectorAll("[data-v]").forEach(b => b.onclick = () => {
    const k = b.parentNode.dataset.k;
    D.op[k] = k === "agrupar" ? b.dataset.v === "true" : b.dataset.v;
    persistir(false); aplicar(); verVista();
  });
}
function verFiltro() {
  const f = filtros[modulo], abiertos = [...document.querySelectorAll("#hoja details[open]")].map(d => d.dataset.k), y = $("#hoja").scrollTop;
  const cuenta = (clave, saca) => {
    const c = new Map();
    for (const it of filtrar({...f, [clave]: new Set()})) new Set(it.eds.flatMap(e => saca(e, it.t))).forEach(v => c.set(v, (c.get(v) || 0) + 1));
    f[clave].forEach(v => c.has(v) || c.set(v, 0));
    return [...c].sort(clave === "anios" ? (a, b) => (a[0] || 9999) - (b[0] || 9999)   : (a, b) => (b[0] === "España") - (a[0] === "España") || b[1] - a[1] || String(a[0]).localeCompare(b[0]));
  };
  const grupos = [["regiones", "Región", e => e.r || []], ["anios", "Año", (e, t) => [e.a || t.a]], ["generos", "Género", e => [e.g || ""]], ["companias", "Editora", e => [e.p || ""]]]
    .map(([k, n, s]) => [k, n, cuenta(k, s)]);
  const casilla = (at, on, n, c) => `<label class="op"><input type="checkbox" ${at} ${on ? "checked" : ""}>${esc(n)}${c == null ? "" : `<em>${miles(c)}</em>`}</label>`;
  const h = hoja("Filtro", `<p class="sub" id="fcuenta">${plural(items.length, "resultado", "resultados")}</p>
    ${elige("serie", "Serie", f.serie, [["", "(todas)"], ...(SERIES[f.consola] || [...SERIES.nes, ...SERIES.gb])])}
    ${TIPOS.map(([k, n]) => casilla(`data-t="${k}"`, f.tipos.has(k), n)).join("")}<hr>
    ${(CONSOLAS[f.consola] || Object.keys(SOPORTES)).map(k => casilla(`data-s="${k}"`, f.sop.has(k), k === "NES" ? "Cartucho NES / Famicom" : SOPORTES[k])).join("")}<hr>
    ${CATALOGOS[modulo] ? casilla('data-b="faltan"', f.faltan, "Los que me faltan") : ""}${casilla('data-b="sin"', f.sin, "Sin carátula")}
    ${grupos.map(([k, n, l]) => `<details data-k="${k}" ${abiertos.includes(k) ? "open" : ""}><summary>${n}${f[k].size ? ` (${f[k].size})` : ""}</summary><div class="ops">${l.map(([v, c], i) => casilla(`data-g="${k}" data-i="${i}"`, f[k].has(v), v || (k === "anios" ? "(sin año)" : "(sin datos)"), c)).join("")}</div></details>`).join("")}
    <div class="acc"><button class="primario" data-ver>Ver los juegos</button><button data-quitar>Quitar filtro</button></div>`);
  h.scrollTop = y;
  const cambio = (s, v, on) => on ? s.add(v) : s.delete(v);
  h.querySelectorAll("input").forEach(c => c.onchange = () => {
    const d = c.dataset;
    if (d.t) cambio(f.tipos, d.t, c.checked);
    else if (d.s) cambio(f.sop, d.s, c.checked);
    else if (d.b) f[d.b] = c.checked;
    else {
      cambio(f[d.g], grupos.find(g => g[0] === d.g)[2][+d.i][0], c.checked);
      const dentro = c.closest(".ops").scrollTop, k = d.g;
      aplicar(); verFiltro();
      $(`#hoja details[data-k="${k}"] .ops`).scrollTop = dentro;
      return;
    }
    aplicar(); verFiltro();
  });
  h.querySelector("[name=serie]").onchange = e => { f.serie = e.target.value; aplicar(); verFiltro(); };
  h.querySelector("[data-ver]").onclick = cerrar;
  h.querySelector("[data-quitar]").onclick = () => { filtros[modulo] = nuevoFiltro(modulo); cerrar(); verLista(); };
}

/* ------------------------------------------------------------------ detalles */
function elegir(i) {
  actual = i; imgTipo = tipoGal();
  document.querySelectorAll("#juegos .sel").forEach(x => x.classList.remove("sel"));
  const n = items.findIndex(it => it.eds.some(e => e.i === i)), b = $(`#juegos [data-n="${n}"]`);
  if (b) b.classList.add("sel");
  detalles();
}
function detalles() {
  const e = eds.get(actual);
  if (!e) { $("#lado").hidden = true; return; }
  const t = e._t, m = D.mio[e.i] || {}, est = estado(e);
  if (!tieneImg(e, imgTipo) && imgTipo !== "ct") imgTipo = "c";
  const [val, valDe] = valorDe(e.i), cos = coste(e.i), pr = D.precios[e.i];
  const orden = TIPOS.map(x => x[0]);
  const todas = [...t.e].sort((a, b) => orden.indexOf(a.k) - orden.indexOf(b.k) || ["FDS", "GBC"].includes(a.s) - ["FDS", "GBC"].includes(b.s) || (a.a || 9999) - (b.a || 9999));
  const filas = [["Región", (e.r || []).join(", ")], ["Salida", e.a ? (e.m ? `${MESES[e.m]} de ` : "") + e.a : ""], ["Primera salida", t.a && t.a !== e.a ? t.a : ""],
    ["Género", e.g], ["Editora", e.p], ["Desarrolladora", e.d], ["Jugadores", e.j || ""], ["Saga", e.f], ["Serie", serieDe(e)], ["Soporte", SOPORTES[e.s || "NES"]], ["Tipo", TIPO1[e.k]],
    ["Código", e.n], ["Versión", [...(e.x || []), ...(e.v || [])].join(", ")], ["Conservación", m.conserva], ["Pagado", euros(m.precio)], ["Otros gastos", euros(m.gastos)], ["Valor", est && val != null ? `${euros(val)} · ${valDe}` : ""], ["Diferencia", est && val != null && cos != null ? conSigno(val - cos) : ""],
    ...(pr ? [...PRECIOS.map(([k, , n]) => [`Precio ${n.toLowerCase()}`, euros(pr[k])]), ["Precios de", `${pr.fecha} (${pr.fuente})`]] : []),
    ["Comprado", m.fecha], ["Mi nota", m.puntos ? `${m.puntos} / 10` : ""], ["Comentario", m.nota]].filter(x => x[1]);
  const html = `${norm(t.t) !== norm(e.t) ? `<p class="sub">Conocido como: ${esc(t.t)}</p>` : ""}
    <div class="grande">${hueco(tieneImg(e, imgTipo) ? "Cargando…" : imgTipo === "ct" ? "No hay foto del cartucho de esta edición." : "No hay carátula de esta edición.")}</div>${imgTipo === "ct" && e.cx && !conFoto(e, "ct") ? '<p class="sub" style="text-align:center">Foto del cartucho de EE. UU.</p>' : ""}${imgTipo === "c" && e.cp && !conFoto(e, "c") ? `<p class="sub" style="text-align:center">Carátula de la edición «${e.cp}»</p>` : ""}
    <div class="seg">${[["c", "Carátula"], ["ct", "Cartucho"], ["ti", "Título"], ["ca", "El juego"]].map(([k, n]) => `<button data-img="${k}" aria-pressed="${k === imgTipo}" ${k === "ct" || tieneImg(e, k) ? "" : "disabled"}>${n}</button>`).join("")}</div>
    <div class="est4">${ESTADOS.map(([k, n, c]) => `<button data-e="${k}" aria-pressed="${k === est}" ${k === est ? `style="background:${c};border-color:${c};color:#fff"` : ""}>${n}</button>`).join("")}</div>
    <div class="acc"><button id="d-mio">Mi ejemplar: conservación y lo pagado…</button><button id="d-precios">Precio según el estado…</button></div>
    <h2>${plural(todas.length, "edición", "ediciones")} de este título</h2><div class="eds">${todas.map((x, i) => `<button data-x="${i}" aria-pressed="${x === e}">${estado(x) ? EST[estado(x)][3] + " " : ""}${esc([(x.r || []).join(", "), x.a, x.k !== "oficial" && TIPO1[x.k], x.s === "FDS" && "disquete", x.s === "GBC" && "Color"].filter(Boolean).join(" · "))} – ${esc(x.t)}</button>`).join("")}</div>
    <h2>Ficha</h2><dl>${filas.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
    <div class="acc"><button id="d-imprimir" ${tieneImg(e, "c") ? "" : "disabled"}>Imprimir carátula…</button><button id="d-foto">Poner mi foto ${imgTipo === "ct" ? "del cartucho" : "de la caja"}…</button>${conFoto(e, imgTipo === "ct" ? "ct" : "c") ? '<button id="d-nofoto">Quitar mi foto</button>' : ""}<button id="d-datos">Corregir datos…</button>
    ${e.i.startsWith("P:") ? '<button id="d-borrar" style="color:var(--rojo)">Eliminar este juego</button>' : ""}</div>`;
  let r;
  if (ancha.matches) {
    r = $("#lado"); r.hidden = false;
    const y = r.dataset.i === e.i ? r.scrollTop : 0;
    r.innerHTML = `<div class="htit"><h2>${esc(e.t)}</h2></div><div class="cuerpo">${html}</div>`;
    r.dataset.i = e.i; r.scrollTop = y;
  } else {
    const h = $("#hoja"), y = h.open && h.dataset.i === e.i ? h.scrollTop : 0;
    r = hoja(e.t, html); h.dataset.i = e.i; h.scrollTop = y;
  }
  if (tieneImg(e, imgTipo)) ponerImg(r.querySelector(".grande"), e, imgTipo, e.t);
  r.querySelectorAll("[data-img]").forEach(b => b.onclick = () => { imgTipo = b.dataset.img; detalles(); });
  r.querySelectorAll("[data-e]").forEach(b => b.onclick = () => marcar(e, b.dataset.e));
  r.querySelectorAll("[data-x]").forEach(b => b.onclick = () => { actual = todas[+b.dataset.x].i; detalles(); });
  r.querySelector("#d-mio").onclick = () => fichaMio(e);
  r.querySelector("#d-imprimir").onclick = verImprimir;
  r.querySelector("#d-precios").onclick = () => fichaPrecios(e);
  r.querySelector("#d-datos").onclick = () => fichaDatos(e);
  r.querySelector("#d-foto").onclick = () => { $("#foto").value = ""; $("#foto").click(); };
  const nf = r.querySelector("#d-nofoto"), bo = r.querySelector("#d-borrar");
  if (nf) nf.onclick = async () => { const k = claveFoto(e, imgTipo); await op("fotos", "readwrite", s => s.delete(k)); fotos.delete(k); refrescar(); };
  if (bo) bo.onclick = async () => {
    if (!await preguntar("Eliminar juego", `¿Eliminar «${e.t}»? Lo añadiste a mano y no se puede deshacer.`, "Eliminar")) return;
    delete D.propios[e.i]; delete D.mio[e.i]; delete D.cambios[e.i]; delete D.precios[e.i];
    for (const k of [e.i, "ct|" + e.i]) if (fotos.delete(k)) await op("fotos", "readwrite", s => s.delete(k));
    persistir(); montar(); actual = null; $("#lado").hidden = true; pintar();
  };
}
function refrescar() {
  if (filtros[modulo]) aplicar(true); else pintar();
  if (actual) detalles();
}
function guardarMio(i, campos) {
  const m = {...Object.fromEntries(CAMPOS.map(k => [k, null])), ...D.mio[i], ...campos};
  m.alta = m.alta || hoy();
  if (m.estado) D.mio[i] = m; else delete D.mio[i];
  persistir();
}
async function marcar(e, k) {
  let nuevo = k;
  if (estado(e) === k) {
    nuevo = "";
    const m = D.mio[e.i];
    if (["conserva", "precio", "gastos", "valor", "fecha", "nota", "puntos"].some(c => m[c]) && !await preguntar("Quitar de mi colección",
      `Se borrarán también los datos de tu ejemplar de «${e.t}» (precio, comentario…).`, "Quitar")) { detalles(); return; }
  }
  guardarMio(e.i, {estado: nuevo});
  refrescar();
}
$("#foto").onchange = async ev => {
  const a = ev.target.files[0], tipo = imgTipo === "ct" ? "ct" : "c";
  if (!a || !actual) return;
  const i = claveFoto({i: actual}, tipo);
  try {
    const b = await reducir(a, 2200, .9);
    await op("fotos", "readwrite", s => s.put(b, i));
    fotos.add(i);
    if (urls.has("f:" + i)) { URL.revokeObjectURL(urls.get("f:" + i)); urls.delete("f:" + i); }
    imgTipo = tipo; refrescar();
  } catch { avisar("No se puede leer esa imagen."); }
};

/* ------------------------------------------------------------------ formularios */
const campo = (k, n, v, extra = "") => `<label>${n}<input name="${k}" value="${esc(v ?? "")}" autocomplete="off" ${extra}></label>`;
const elige = (k, n, v, ops) => `<label>${n}<select name="${k}">${ops.map(o => { const [a, b] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(a)}" ${String(a) === String(v ?? "") ? "selected" : ""}>${esc(b)}</option>`; }).join("")}</select></label>`;
const falla = (f, k, t) => { avisar(t); f.elements[k].focus(); };
const volver = () => { cerrar(); if (actual) detalles(); };
function fichaMio(e) {
  const m = D.mio[e.i] || {}, dec = x => x == null ? "" : x.toFixed(2).replace(".", ",");
  const iso = (m.fecha || "").split("/").reverse().join("-");
  const h = hoja("Mi ejemplar", `<p class="sub">${esc(e.t)} · ${esc((e.r || []).join(", "))}</p><form novalidate>${elige("estado", "Estado", m.estado || "tengo", [...ESTADOS.map(x => [x[0], x[1]]), ["", "Quitar de mi colección"]])}
    ${elige("conserva", "Conservación", m.conserva, CONSERVA)}${campo("precio", "Pagado (€)", dec(m.precio), 'inputmode="decimal"')}${campo("gastos", "Otros gastos (€): envío, limpieza…", dec(m.gastos), 'inputmode="decimal"')}${campo("valor", "Valor (€), solo si quieres fijarlo tú", dec(m.valor), 'inputmode="decimal"')}<p class="sub">Si lo dejas vacío, se usa el precio según la conservación.</p>
    ${campo("fecha", "Fecha de compra", iso, 'type="date"')}${elige("puntos", "Mi nota (1 a 10)", m.puntos, ["", 10, 9, 8, 7, 6, 5, 4, 3, 2, 1])}
    <label>Comentario<textarea name="nota" rows="3">${esc(m.nota || "")}</textarea></label><div class="acc"><button class="primario">Guardar</button><button type="button" data-no>Cancelar</button></div></form>`);
  const f = h.querySelector("form");
  h.querySelector("[data-no]").onclick = volver;
  f.onsubmit = ev => {
    ev.preventDefault();
    const v = n => f.elements[n].value.trim(), d = {estado: v("estado"), conserva: v("conserva"), nota: v("nota"), puntos: v("puntos") ? +v("puntos") : null, fecha: v("fecha").split("-").reverse().join("/")};
    for (const k of ["precio", "gastos", "valor"]) try { d[k] = numero(v(k)); } catch { return falla(f, k, "Ese importe no se entiende. Ejemplo: 24,50"); }
    guardarMio(e.i, d);
    cerrar(); refrescar();
  };
}
function enlacesPrecio(e) {
  const r = e.r || [], gb = {GB: "gameboy", GBC: "gameboy color"}[e.s];
  const con = gb ? (r.includes("Japón") ? "jp " : ["EE. UU.", "Canadá", "Mundial"].some(x => r.includes(x)) ? "" : "pal ") + gb : e.s === "FDS" ? "famicom disk system" : r.includes("Japón") ? "famicom" : ["EE. UU.", "Canadá", "Mundial"].some(x => r.includes(x)) ? "nes" : "pal nes";
  const q = encodeURIComponent(`${e.t} ${con}`);
  return [["PriceCharting", `https://www.pricecharting.com/search-products?type=prices&q=${q}`], ["eBay, vendidos", `https://www.ebay.es/sch/i.html?_nkw=${q}&LH_Sold=1&LH_Complete=1`]];
}
function fichaPrecios(e) {
  const p = D.precios[e.i] || {}, dec = x => x == null ? "" : x.toFixed(2).replace(".", ",");
  const h = hoja("Precio según el estado", `<p class="sub">${esc(e.t)} · ${esc((e.r || []).join(", "))}</p><p>Mira por cuánto se vende y apúntalo aquí. En PriceCharting, cambia la moneda a EUR.</p>
    <div class="seg">${enlacesPrecio(e).map(([n, u]) => `<a class="boton" target="_blank" rel="noopener noreferrer" href="${esc(u)}">${n}</a>`).join("")}</div>
    <form novalidate>${PRECIOS.map(([k, n]) => campo(k, `${n} (€)`, dec(p[k]), 'inputmode="decimal"')).join("")}${p.fecha ? `<p class="sub">Último cambio: ${esc(p.fecha)} (${esc(p.fuente)}).</p>` : ""}
    <div class="acc"><button class="primario">Guardar</button><button type="button" data-no>Cancelar</button></div></form>`);
  const f = h.querySelector("form");
  h.querySelector("[data-no]").onclick = volver;
  f.onsubmit = ev => {
    ev.preventDefault();
    const d = {};
    for (const [k] of PRECIOS) try { d[k] = numero(f.elements[k].value); } catch { return falla(f, k, "Ese importe no se entiende. Ejemplo: 24,50"); }
    if (PRECIOS.some(([k]) => d[k] !== (p[k] ?? null))) {
      if (Object.values(d).every(v => v == null)) delete D.precios[e.i];
      else D.precios[e.i] = {...d, fuente: "a mano", fecha: hoy().split("-").reverse().join("/")};
      persistir();
    }
    cerrar(); refrescar();
  };
}
function fichaDatos(e) {
  const x = e || {}, val = k => [...new Set([...eds.values()].map(o => o[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const dl = (id, l) => `<datalist id="${id}">${l.map(v => `<option value="${esc(v)}">`).join("")}</datalist>`;
  const h = hoja(e ? "Corregir datos" : "Añadir un juego a mano", `<form novalidate>${campo("t", "Título", x.t)}${campo("r", "Región (varias, con comas)", e ? (x.r || []).join(", ") : "España")}
    ${elige("k", "Tipo", x.k || "oficial", TIPOS.map(t => [t[0], t[2]]))}${e ? "" : elige("s", "Soporte", modulo === "gameboy" ? "GB" : "NES", Object.entries(SOPORTES))}
    ${campo("a", "Año", x.a || "", 'inputmode="numeric"')}${elige("m", "Mes", x.m || 0, MESES.map((n, i) => [i, n]))}${campo("g", "Género", x.g, 'list="l-g"')}${campo("p", "Editora", x.p, 'list="l-p"')}${campo("d", "Desarrolladora", x.d, 'list="l-d"')}
    ${campo("j", "Jugadores", x.j || "", 'inputmode="numeric"')}${elige("z", "Serie", serieDe(x), ["", ...SERIES.nes, ...SERIES.gb])}${campo("n", "Código", x.n)}${dl("l-g", val("g"))}${dl("l-p", val("p"))}${dl("l-d", val("d"))}
    <div class="acc"><button class="primario">Guardar</button>${e && D.cambios[e.i] ? '<button type="button" data-orig>Volver a los datos originales</button>' : ""}<button type="button" data-no>Cancelar</button></div></form>`);
  const f = h.querySelector("form"), or = h.querySelector("[data-orig]");
  h.querySelector("[data-no]").onclick = volver;
  if (or) or.onclick = () => { delete D.cambios[e.i]; persistir(); montar(); cerrar(); refrescar(); };
  f.onsubmit = ev => {
    ev.preventDefault();
    const v = n => f.elements[n].value.trim();
    if (!v("t")) return falla(f, "t", "Falta el título.");
    for (const [k, lo, hi, n] of [["a", 1980, 2100, "El año"], ["j", 1, 16, "El número de jugadores"]])
      if (v(k) && !(/^\d+$/.test(v(k)) && +v(k) >= lo && +v(k) <= hi)) return falla(f, k, `${n} no es válido.`);
    const d = {t: v("t"), r: v("r").split(",").map(s => s.trim()).filter(Boolean), a: +v("a"), k: v("k"), s: e ? (e.s || "NES") : v("s"), m: +v("m"), g: v("g"), p: v("p"), d: v("d"), j: +v("j"), n: v("n"), z: listaSerie(v("z"))};
    if (e && e.i.startsWith("P:")) D.propios[e.i].datos = {...D.propios[e.i].datos, ...d};
    else if (e) {
      const dif = Object.entries(d).filter(([k, y]) => JSON.stringify(y) !== JSON.stringify(e[k] ?? (Array.isArray(y) ? [] : typeof y === "number" ? 0 : "")));
      if (dif.length) D.cambios[e.i] = {...D.cambios[e.i], ...Object.fromEntries(dif)};
    } else {
      actual = "P:" + (1 + Math.max(0, ...Object.keys(D.propios).map(i => +i.slice(2))));
      D.propios[actual] = {titulo: d.t, datos: d};
    }
    persistir(); montar(); cerrar();
    if (!e) {
      const i = actual;
      const m = consola(d) === "gb" ? "gameboy" : "catalogo";
      filtros[m] = {...nuevoFiltro(m), tipos: new Set([d.k]), buscar: d.t};
      ir(m); elegir(i);
    } else refrescar();
  };
}

/* ------------------------------------------------------------------ valoración */
let ordenVal = "valor", consolaVal = "";
const CONSOLA_VAL = {NES: "NES", FDS: "Disk System", GB: "Game Boy", GBC: "GB Color"};
function verValor() {
  const todo = Object.entries(D.mio).filter(([i, m]) => eds.has(i) && MIOS.includes(m.estado)).map(([i, m]) => {
    const c = coste(i), [v, de] = valorDe(i);
    return {i, e: eds.get(i), m, c, v, de, d: c == null || v == null ? null : v - c};
  });
  const cs = Object.keys(CONSOLA_VAL).map(k => [k, todo.filter(x => (x.e.s || "NES") === k)]).filter(x => x[1].length);
  if (!cs.some(x => x[0] === consolaVal)) consolaVal = "";
  const l = todo.filter(x => !consolaVal || (x.e.s || "NES") === consolaVal), separar = !consolaVal && cs.length > 1;
  const suma = (g, k) => g.reduce((a, x) => a + (x[k] || 0), 0);
  const linea = x => `<button class="linea" data-v="${esc(x.i)}"><span><b>${esc(x.e.t)}</b><small>${esc([SOPORTES[x.e.s || "NES"].replace("Cartucho", "NES"), (x.e.r || []).join(", "), x.m.conserva || "sin conservación"].join(" · "))}</small><small>Costó ${x.c == null ? "(sin poner)" : euros(x.c)}</small></span><span class="imp"><b>${x.v == null ? "sin precio" : euros(x.v)}</b><small class="${x.d < 0 ? "baja" : "sube"}">${conSigno(x.d)}</small></span></button>`;
  const s = k => l.reduce((a, x) => a + (x[k] || 0), 0), amb = l.filter(x => x.d != null), dif = s("d"), ca = amb.reduce((a, x) => a + x.c, 0);
  const caja = (c, n, v, p) => `<div class="tarjeta" style="--c:${c}"><b>${n}</b><strong>${v}</strong><small>${p}</small></div>`;
  const por = new Map();
  l.forEach(x => { const k = x.m.conserva || "(sin conservación)", g = por.get(k) || [0, 0, 0]; g[0]++; g[1] += x.c || 0; g[2] += x.v || 0; por.set(k, g); });
  const val = {valor: x => x.v, coste: x => x.c, dif: x => x.d}[ordenVal];
  l.sort((a, b) => val ? (val(b) ?? -Infinity) - (val(a) ?? -Infinity) || 0 : claveOrden(a.e.t).localeCompare(claveOrden(b.e.t)));
  $("#main").innerHTML = `${cs.length ? `<div class="seg">${[["", todo], ...cs].map(([k, g]) => `<button data-cv="${k}" aria-pressed="${k === consolaVal}">${CONSOLA_VAL[k] || "Todas"} (${g.length})</button>`).join("")}</div>` : ""}<div class="tarjetas dinero">${caja("#2A5CA8", "Te ha costado", euros(s("c")), `${l.filter(x => x.c == null).length} de ${l.length} sin precio pagado`)}
    ${caja("#3E9A3E", "Vale ahora", euros(s("v")), `${l.filter(x => x.v == null).length} de ${l.length} sin precio de mercado`)}
    ${caja(dif < 0 ? "#C43D39" : "#3E9A3E", "Diferencia", (conSigno(dif) || euros(0)) + "", `${ca ? `${dif > 0 ? "+" : ""}${Math.round(100 * dif / ca)}\u00a0%, ` : ""}con ${plural(amb.length, "juego que tiene", "juegos que tienen")} los dos datos`)}</div>
    ${separar ? `<table class="est din"><thead><tr><th>Consola</th><th>Juegos</th><th>Costó</th><th>Vale</th></tr></thead><tbody>${cs.map(([k, g]) => `<tr><td>${CONSOLA_VAL[k]}</td><td>${g.length}</td><td>${euros(suma(g, "c"))}</td><td>${euros(suma(g, "v"))}</td></tr>`).join("")}</tbody></table>` : ""}
    ${l.length ? `<table class="est din"><thead><tr><th>Conservación</th><th>Juegos</th><th>Costó</th><th>Vale</th></tr></thead><tbody>${[...por].sort((a, b) => b[1][2] - a[1][2]).map(([k, g]) => `<tr><td>${esc(k)}</td><td>${g[0]}</td><td>${euros(g[1])}</td><td>${euros(g[2])}</td></tr>`).join("")}</tbody></table>
    <h2>Juego a juego</h2><select id="v-orden" aria-label="Ordenar">${[["valor", "Ordenar por valor"], ["coste", "Ordenar por lo que costó"], ["dif", "Ordenar por diferencia"], ["nombre", "Ordenar por título"]].map(([k, n]) => `<option value="${k}" ${k === ordenVal ? "selected" : ""}>${n}</option>`).join("")}</select>
    ${(separar ? cs : [["", l]]).map(([k, g]) => `${k ? `<h3>${CONSOLA_VAL[k]}</h3>` : ""}<div class="lista">${l.filter(x => g.includes(x)).map(linea).join("")}</div>`).join("")}
    <p class="sub">El valor es el precio que corresponde a la conservación de tu ejemplar; si no la has puesto, cuenta como suelto. Si fijas tú un valor, manda el tuyo.</p>`
      : '<p class="vacio">Marca juegos con «Lo tengo» para valorarlos aquí.</p>'}`;
  if (!l.length) return;
  $("#main").querySelectorAll("[data-cv]").forEach(b => b.onclick = () => { consolaVal = b.dataset.cv; verValor(); });
  $("#v-orden").onchange = e => { ordenVal = e.target.value; verValor(); };
  $("#main").querySelectorAll("[data-v]").forEach(b => b.onclick = () => { actual = b.dataset.v; imgTipo = tipoGal(); detalles(); });
}

/* ------------------------------------------------------------------ estadísticas */
const estad = {por: "anio", de: "catalogo", con: "nes"};
function verEst() {
  const pors = [["anio", "Año"], ["region", "Región"], ["genero", "Género"], ["editor", "Editora"], ["desarrollo", "Desarrolladora"], ["saga", "Saga"], ["serie", "Serie"], ["jugadores", "Jugadores"]];
  const {por, de} = estad, g = new Map(), clave = {genero: "g", editor: "p", desarrollo: "d", saga: "f", jugadores: "j"}[por];
  for (const t of titulos) for (const e of t.e) {
    if (e.k !== "oficial" || (estad.con && t.w !== estad.con)) continue;
    const s = estado(e);
    for (const v of por === "anio" ? [t.a || "(sin año)"] : por === "region" ? (e.r && e.r.length ? e.r : ["(sin región)"]) : por === "serie" ? (e.z && e.z.length ? e.z : ["(sin serie)"]) : [e[clave] || (por === "saga" ? "(sin saga)" : "(sin datos)")]) {
      if (!g.has(v)) g.set(v, {catalogo: new Set(), mia: new Set(), buscados: new Set()});
      const o = g.get(v);
      o.catalogo.add(t);
      if (MIOS.includes(s)) o.mia.add(t); else if (s) o.buscados.add(t);
    }
  }
  const sin = k => String(k).startsWith("(sin"), num = por === "anio" || por === "jugadores";
  const l = [...g].filter(([, o]) => o[de].size).sort((a, b) => sin(a[0]) - sin(b[0]) || (num ? a[0] - b[0] : b[1][de].size - a[1][de].size || String(a[0]).localeCompare(b[0])));
  const tope = Math.max(1, ...l.filter(x => !sin(x[0])).map(x => x[1][de].size));
  $("#main").innerHTML = `<div class="barra"><div class="seg">${[["nes", "NES"], ["gb", "Game Boy"], ["", "Las dos"]].map(([k, n]) => `<button data-con="${k}" aria-pressed="${k === estad.con}">${n}</button>`).join("")}</div><div class="fila"><select id="e-de" aria-label="De qué juegos">${[["catalogo", "Catálogo oficial"], ["mia", "Mi colección"], ["buscados", "Los que busco"]].map(([k, n]) => `<option value="${k}" ${k === de ? "selected" : ""}>${n}</option>`).join("")}</select>
    <select id="e-por" aria-label="Agrupado por">${pors.map(([k, n]) => `<option value="${k}" ${k === por ? "selected" : ""}>Por ${n.toLowerCase()}</option>`).join("")}</select></div></div>
    ${l.length ? `<table class="est"><thead><tr><th>${pors.find(x => x[0] === por)[1]}</th><th>Catálogo</th><th>Tengo</th><th>%</th><th>Busco</th></tr></thead><tbody>${l.map(([k, o]) => {
      const a = o.catalogo.size, b = o.mia.size, n = o[de].size;
      return `<tr><td>${esc(k)}<div class="trazo" style="width:${Math.min(100, 100 * n / tope)}%">${de === "catalogo" ? `<u style="width:${100 * b / a}%"></u>` : ""}</div></td><td>${miles(a)}</td><td>${b || ""}</td><td>${b ? Math.round(100 * b / a) : ""}</td><td>${o.buscados.size || ""}</td></tr>`;
    }).join("")}</tbody></table><p class="sub">Se cuentan títulos: varias ediciones del mismo juego suman uno en cada grupo.</p>` : '<p class="vacio">Todavía no has marcado juegos.</p>'}`;
  $("#main").querySelectorAll("[data-con]").forEach(b => b.onclick = () => { estad.con = b.dataset.con; verEst(); });
  $("#e-de").onchange = e => { estad.de = e.target.value; verEst(); };
  $("#e-por").onchange = e => { estad.por = e.target.value; verEst(); };
}

/* ------------------------------------------------------------------ coleccion.db */
let sqlListo;
const sql = () => sqlListo || (sqlListo = new Promise((ok, mal) => {
  const s = document.createElement("script");
  s.src = "sql-wasm.js";
  s.onload = () => initSqlJs({locateFile: f => f}).then(ok, mal);
  s.onerror = () => mal(new Error("sql"));
  document.head.append(s);
}).catch(e => { sqlListo = null; throw e; }));
async function hacerDb() {
  const S = await sql(), b = new S.Database();
  try {
    b.run(`CREATE TABLE mio(id TEXT PRIMARY KEY, estado TEXT, conserva TEXT, precio REAL, valor REAL, fecha TEXT, nota TEXT, puntos INTEGER, alta TEXT, gastos REAL);
      CREATE TABLE cambios(id TEXT PRIMARY KEY, datos TEXT); CREATE TABLE propios(id TEXT PRIMARY KEY, titulo TEXT, datos TEXT);
      CREATE TABLE precios(id TEXT PRIMARY KEY, suelto REAL, caja REAL, completo REAL, precintado REAL, fuente TEXT, fecha TEXT); BEGIN`);
    for (const [i, m] of Object.entries(D.mio)) b.run("INSERT INTO mio VALUES(?,?,?,?,?,?,?,?,?,?)", [i, ...CAMPOS.map(k => m[k] ?? null)]);
    for (const [i, c] of Object.entries(D.cambios)) b.run("INSERT INTO cambios VALUES(?,?)", [i, JSON.stringify(c)]);
    for (const [i, p] of Object.entries(D.propios)) b.run("INSERT INTO propios VALUES(?,?,?)", [i, p.titulo, JSON.stringify(p.datos)]);
    for (const [i, p] of Object.entries(D.precios)) b.run("INSERT INTO precios VALUES(?,?,?,?,?,?,?)", [i, ...PRECIOS.map(([k]) => p[k] ?? null), p.fuente, p.fecha]);
    b.run("COMMIT");
    return b.export();
  } finally { b.close(); }
}
async function leerDb(bytes) {
  const S = await sql(), b = new S.Database(bytes);
  try {
    const filas = q => { const s = b.prepare(q), l = []; while (s.step()) l.push(s.getAsObject()); s.free(); return l; };
    const r = {mio: {}, cambios: {}, propios: {}, precios: {}};
    for (const f of filas("SELECT * FROM mio")) if (EST[f.estado]) r.mio[f.id] = Object.fromEntries(CAMPOS.map(k => [k, f[k] ?? null]));
    for (const f of filas("SELECT * FROM cambios")) r.cambios[f.id] = JSON.parse(f.datos);
    for (const f of filas("SELECT * FROM propios")) r.propios[f.id] = {titulo: f.titulo, datos: JSON.parse(f.datos)};
    if (filas("SELECT name FROM sqlite_master WHERE name='precios'").length) for (const f of filas("SELECT * FROM precios")) { const {id, ...p} = f; r.precios[id] = p; }
    return r;
  } finally { b.close(); }
}
async function entregar(archivo) {
  if (navigator.canShare && navigator.canShare({files: [archivo]}) && matchMedia("(pointer:coarse)").matches) {
    try { await navigator.share({files: [archivo]}); return true; } catch (e) { if (e.name === "AbortError") return false; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(archivo); a.download = archivo.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}
async function verGuardar() {
  const h = hoja("Guardar la colección", '<p>Preparando el archivo…</p>');
  let a;
  try { a = new File([await hacerDb()], "coleccion.db", {type: "application/octet-stream"}); } catch { cerrar(); avisar("No se ha podido preparar el archivo. Abre la app con conexión y vuelve a probar."); return; }
  if (!h.open) return;
  hoja("Guardar la colección", `<p>Pulsa el botón y elige <b>Guardar en Archivos</b> → tu carpeta de iCloud Drive. Si ya hay un <b>coleccion.db</b>, elige reemplazarlo.</p>
    <p class="sub">Tus marcas están siempre guardadas en este dispositivo. Este archivo sirve para llevarlas al ordenador o a otro dispositivo, y como copia. No incluye tus fotos.</p>
    <div class="acc"><button class="primario" id="g-ya">Guardar coleccion.db</button></div>`);
  $("#g-ya").onclick = async () => {
    if (!await entregar(a)) return;
    D.sucio = false; persistir(false); cerrar(); avisar("Colección guardada.");
  };
}
function pedirArchivo() { $("#archivo").value = ""; $("#archivo").click(); }
$("#archivo").onchange = async ev => {
  const a = ev.target.files[0];
  if (!a) return;
  let r;
  try { r = await leerDb(new Uint8Array(await a.arrayBuffer())); } catch { avisar("Ese archivo no es una colección de Catálogo NES."); return; }
  const n = Object.keys(r.mio).length, y = Object.keys(D.mio).length;
  if ((y || Object.keys(D.cambios).length || Object.keys(D.propios).length) && !await preguntar("Cargar la colección",
    `El archivo tiene ${plural(n, "juego marcado", "juegos marcados")} y sustituirá a lo que hay en este dispositivo (${plural(y, "juego", "juegos")}).${D.sucio ? " Hay cambios que aún no has guardado en un archivo y se perderán." : ""}`, "Cargar y sustituir")) return;
  Object.assign(D, r, {sucio: false});
  await persistir(false);
  montar(); actual = null; ir("coleccion"); avisar(`Colección cargada: ${plural(n, "juego", "juegos")}.`);
};
async function exportarCsv() {
  const l = filtros[modulo] ? items.flatMap(i => i.eds) : [...eds.values()].filter(e => e.k === "oficial");
  if (!l.length) return avisar("No hay nada que exportar.");
  const c = v => { let s = typeof v === "number" ? String(v).replace(".", ",") : String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const filas = [["Título", "Nombre de la edición", "Región", "Tipo", "Soporte", "Año", "Mes", "Género", "Editora", "Desarrolladora", "Jugadores", "Saga", "Serie", "Código", "Versión", "Estado", "Conservación", "Pagado (€)", "Otros gastos (€)", "Valor (€)", "Diferencia (€)", "Precio suelto (€)", "Precio con caja (€)", "Precio completo (€)", "Precio precintado (€)", "Fecha de compra", "Nota /10", "Comentario"],
    ...l.map(e => { const m = D.mio[e.i] || {}, v = m.estado ? valorDe(e.i)[0] : null, k = coste(e.i); return [e._t.t, e.t, (e.r || []).join(", "), TIPO1[e.k], SOPORTES[e.s || "NES"], e.a || "", MESES[e.m || 0], e.g, e.p, e.d, e.j || "", e.f, serieDe(e), e.n, [...(e.x || []), ...(e.v || [])].join(", "), m.estado ? EST[m.estado][1] : "", m.conserva, m.precio, m.gastos, v, v == null || k == null ? null : Math.round((v - k) * 100) / 100, ...PRECIOS.map(([x]) => (D.precios[e.i] || {})[x]), m.fecha, m.puntos, m.nota]; })];
  const a = new File(["\ufeff" + filas.map(f => f.map(c).join(";")).join("\r\n")], "Catalogo NES.csv", {type: "text/csv"});
  hoja("Exportar para Excel", `<p>${plural(l.length, "edición", "ediciones")}, con el filtro que tienes puesto.</p><div class="acc"><button class="primario" id="x-ya">Guardar o enviar el archivo</button></div>`);
  $("#x-ya").onclick = async () => { if (await entregar(a)) cerrar(); };
}

/* ------------------------------------------------------------------ descarga de todas */
let masiva = null;
async function verDescarga() {
  if (masiva) return pintarMasiva();
  const guardadas = new Set((await (await caches.open(ALMACEN)).keys()).map(r => r.url));
  const faltan = (l, tipo = "c") => { const m = new Map(); for (const e of l) if (e[tipo] && !conFoto(e, tipo)) { const k = claveImg(e, tipo); if (!guardadas.has(k)) m.set(k, e); } return [...m.values()]; };
  const ops = [...[["nes", "Carátulas oficiales de NES"], ["gb", "Carátulas oficiales de Game Boy"]].map(([w, n]) => [n, faltan([...eds.values()].filter(e => e.k === "oficial" && consola(e) === w)), "c"]), ["Carátulas de todo el catálogo", faltan([...eds.values()]), "c"], ["Fotos de cartuchos de NES", faltan([...eds.values()], "ct"), "ct"]];
  if (filtros[modulo] && items.length) ops.unshift(["Lo que se ve ahora", faltan(items.flatMap(i => i.eds), tipoGal()), tipoGal()]);
  hoja("Descargar carátulas", `<p>Se descargan solas según las vas viendo. Aquí puedes traerlas de una vez, para verlas sin conexión. Hazlo con wifi: se bajan en tamaño grande y se guardan reducidas.</p>
    <div class="acc">${ops.map(([n, l, tipo], i) => `<button data-d="${i}" ${l.length ? "" : "disabled"}>${n}: ${l.length ? `faltan ${miles(l.length)} (se bajan unos ${miles(Math.max(1, Math.round(l.length * (tipo === "ct" ? .09 : .42))))} MB y ocupan ${Math.max(1, Math.round(l.length * .07))} MB)` : "ya las tienes"}</button>`).join("")}</div>`)
    .querySelectorAll("[data-d]").forEach(b => b.onclick = () => descargar(ops[+b.dataset.d][1], ops[+b.dataset.d][2]));
}
async function descargar(l, tipo) {
  const m = masiva = {total: l.length, n: 0, mal: 0, parar: false, corte: ""};
  lleno = false;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  let bloqueo = null, seguidos = 0;
  try { bloqueo = await navigator.wakeLock.request("screen"); } catch { /* la pantalla puede apagarse */ }
  pintarMasiva();
  const pend = [...l].reverse();
  await Promise.all([1, 2, 3, 4].map(async () => {
    while (pend.length && !m.parar) {
      const e = pend.pop();
      try { await traer(e, tipo); seguidos = 0; } catch (x) {
        m.mal++;
        if (x.message !== "no-existe" && ++seguidos > 12) { m.parar = true; m.corte = "Se ha perdido la conexión."; }
      }
      if (lleno) { m.parar = true; m.corte = "No queda espacio en el dispositivo."; }
      m.n++;
      const p = $("#m-p");
      if (p) { p.value = m.n; $("#m-t").textContent = `${miles(m.n)} de ${miles(m.total)}`; }
    }
  }));
  if (bloqueo) bloqueo.release().catch(() => {});
  masiva = null;
  if ($("#m-p")) cerrar();
  avisar(m.corte || (m.parar ? "Descarga parada." : `Carátulas descargadas: ${miles(m.n - m.mal)} de ${miles(m.total)}.`));
}
function pintarMasiva() {
  hoja("Descargando carátulas", `<p id="m-t">${miles(masiva.n)} de ${miles(masiva.total)}</p><progress id="m-p" max="${masiva.total}" value="${masiva.n}" aria-label="Progreso"></progress>
    <p class="sub">Deja la app abierta en pantalla. Puedes cerrar esta ventana y seguir mirando juegos; si se corta, al repetir sigue por donde iba.</p><div class="acc"><button id="m-parar">Parar</button></div>`);
  $("#m-parar").onclick = () => { masiva.parar = true; $("#m-parar").disabled = true; };
}

/* ------------------------------------------------------------------ imprimir (PDF en A4, medidas en milímetros) */
const MARGEN = 8, HUECO = 5;
function anchoCaja(e) {
  const jp = (e.r || []).includes("Japón") || e.s === "FDS";
  return jp ? [100, true] : [consola(e) === "gb" ? 125 : 127, false];
}
function colocar(med, w, h) {
  const hojas = [[]];
  let x = MARGEN, y = MARGEN, fila = 0;
  med.forEach(([a, b], i) => {
    if (x > MARGEN && x + a > w - MARGEN + .01) { x = MARGEN; y += fila + HUECO; fila = 0; }
    if (y > MARGEN && y + b > h - MARGEN + .01) { hojas.push([]); x = y = MARGEN; fila = 0; }
    hojas[hojas.length - 1].push([i, x, y]);
    x += a + HUECO; fila = Math.max(fila, b);
  });
  return hojas;
}
function hacerPdf(imgs, copias, cortar) {
  const uni = imgs.flatMap((m, n) => Array(copias).fill([n, m.a, m.b])), med = uni.map(u => [u[1], u[2]]);
  let mejorOp = null;
  for (const [w, h] of [[210, 297], [297, 210]]) {
    if (!med.every(([a, b]) => a <= w - 2 * MARGEN + .01 && b <= h - 2 * MARGEN + .01)) continue;
    const hs = colocar(med, w, h);
    if (!mejorOp || hs.length < mejorOp.hs.length) mejorOp = {w, h, hs};
  }
  const {w, h, hs} = mejorOp, k = 72 / 25.4, f = v => (v * k).toFixed(3), pag = i => 3 + imgs.length + 2 * i;
  const partes = [], sitios = [], enc = new TextEncoder();
  let pos = 0;
  const pon = x => { const b = typeof x === "string" ? enc.encode(x) : x; partes.push(b); pos += b.length; };
  const obj = (...xs) => { sitios.push(pos); pon(`${sitios.length} 0 obj\n`); xs.forEach(pon); pon("\nendobj\n"); };
  pon("%PDF-1.4\n"); pon(new Uint8Array([37, 226, 227, 207, 211, 10]));
  obj("<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</PrintScaling/None>>>>");
  obj(`<</Type/Pages/Count ${hs.length}/Kids[${hs.map((_, i) => `${pag(i)} 0 R`).join(" ")}]>>`);
  for (const m of imgs) obj(`<</Type/XObject/Subtype/Image/Width ${m.pw}/Height ${m.ph}/ColorSpace/DeviceRGB/BitsPerComponent 8/Interpolate true/Filter/DCTDecode/Length ${m.jpg.length}>>stream\n`, m.jpg, "\nendstream");
  hs.forEach((hoja, i) => {
    const us = new Set(), c = hoja.map(([u, x, y]) => {
      const [n, a, b] = uni[u];
      us.add(n);
      return `q ${f(a)} 0 0 ${f(b)} ${f(x)} ${f(h - y - b)} cm /I${n} Do Q` + (cortar ? `\n0.6 G 0.3 w ${f(x)} ${f(h - y - b)} ${f(a)} ${f(b)} re S` : "");
    }).join("\n");
    obj(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${f(w)} ${f(h)}]/Resources<</XObject<<${[...us].map(n => `/I${n} ${3 + n} 0 R`).join(" ")}>>>>/Contents ${pag(i) + 1} 0 R>>`);
    obj(`<</Length ${c.length}>>stream\n${c}\nendstream`);
  });
  const xref = pos;
  pon(`xref\n0 ${sitios.length + 1}\n0000000000 65535 f \n${sitios.map(s => `${String(s).padStart(10, "0")} 00000 n \n`).join("")}trailer<</Size ${sitios.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return {pdf: new Blob(partes, {type: "application/pdf"}), hojas: hs.length};
}
async function imagenGrande(e) {
  if (conFoto(e, "c")) return traer(e, "c");
  try { return await bajar(e, "c", 4000, .95); } catch (x) {
    const r = await (await caches.open(ALMACEN)).match(claveImg(e, "c"));
    if (r) return r.blob();
    throw x;
  }
}
const impr = {tam: "caja", mm: "60", copias: 1, cortar: true};
function verImprimir() {
  const e = eds.get(actual), conC = l => l.filter(x => tieneImg(x, "c")), ops = [];
  if (e && tieneImg(e, "c")) ops.push([`Solo este: ${e.t} (${(e.r || []).join(", ")})`, [e]]);
  const vis = filtros[modulo] ? conC(items.map(i => i.ed)) : [], mias = conC(Object.keys(D.mio).map(i => eds.get(i)).filter(x => x && esMio(x)));
  if (vis.length) ops.push([`Lo que se ve ahora: ${miles(vis.length)}`, vis]);
  if (mias.length) ops.push([`Mi colección: ${miles(mias.length)}`, mias.sort((a, b) => claveOrden(a.t).localeCompare(claveOrden(b.t)))]);
  if (!ops.length) { cerrar(); avisar("Elige antes un juego que tenga carátula."); return; }
  const h = hoja("Imprimir carátulas", `<form novalidate>${elige("que", "Qué imprimir", 0, ops.map((o, i) => [i, o[0]]))}
    ${elige("tam", "Tamaño", impr.tam, [["caja", "Como la caja original"], ["mitad", "La mitad"], ["medida", "Ancho a medida"]])}
    <div id="i-mm">${campo("mm", "Ancho en milímetros", impr.mm, 'inputmode="decimal"')}</div>${elige("copias", "Copias de cada una", impr.copias, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])}
    <div class="op"><input type="checkbox" name="cortar" id="i-cor" ${impr.cortar ? "checked" : ""}><span>Línea fina para recortar</span></div>
    <p class="sub">Solo hay frontales, no el lomo ni la trasera. Se usa el ancho habitual de la caja europea y americana (127 mm en NES, 125 mm en Game Boy). Las japonesas varían: mide la tuya y usa «Ancho a medida».</p>
    <div class="acc"><button class="primario">Crear PDF</button><button type="button" data-no>Cancelar</button></div></form>`);
  const fo = h.querySelector("form"), ver = () => { $("#i-mm").hidden = fo.elements.tam.value !== "medida"; };
  ver(); fo.elements.tam.onchange = ver;
  h.querySelector("[data-no]").onclick = volver;
  fo.onsubmit = async ev => {
    ev.preventDefault();
    let mm = 0;
    try { mm = numero(fo.elements.mm.value) || 0; } catch { /* se avisa abajo */ }
    Object.assign(impr, {tam: fo.elements.tam.value, mm: fo.elements.mm.value, copias: +fo.elements.copias.value, cortar: fo.elements.cortar.checked});
    if (impr.tam === "medida" && !(mm >= 15 && mm <= 190)) return falla(fo, "mm", "El ancho tiene que estar entre 15 y 190 mm.");
    const l = ops[+fo.elements.que.value][1];
    if (l.length > 150) return avisar("Son demasiadas de una vez para el iPad. Filtra hasta quedarte con 150 o menos, o hazlo en el ordenador.");
    let parar = false, borrosas = 0, aprox = 0;
    const faltan = [], imgs = [];
    hoja("Preparando el PDF", `<p id="i-t"></p><progress id="i-p" max="${l.length}" value="0" aria-label="Progreso"></progress><div class="acc"><button data-no>Cancelar</button></div>`).querySelector("[data-no]").onclick = cerrar;
    alCerrar = () => { parar = true; };
    for (const [n, x] of l.entries()) {
      if (parar) return;
      $("#i-t").textContent = `${n + 1} de ${l.length}`; $("#i-p").value = n;
      try {
        const b = await imagenGrande(x), u = URL.createObjectURL(b), im = new Image();
        im.src = u;
        try { await im.decode(); } finally { URL.revokeObjectURL(u); }
        const pw = im.naturalWidth, ph = im.naturalHeight, [an, ap] = anchoCaja(x);
        let a = {caja: an, mitad: an / 2}[impr.tam] || mm, alto = a * ph / pw;
        if (alto > 281) { a *= 281 / alto; alto = 281; }
        if (ap && impr.tam !== "medida") aprox++;
        if (pw / (a / 25.4) < 90) borrosas++;
        imgs.push({jpg: new Uint8Array(await b.arrayBuffer()), pw, ph, a, b: alto});
      } catch { faltan.push(x.t); }
    }
    if (parar) return;
    alCerrar = null;
    if (!imgs.length) { cerrar(); avisar("No se han podido descargar las carátulas. Comprueba la conexión."); return; }
    const {pdf, hojas} = hacerPdf(imgs, impr.copias, impr.cortar);
    const nombre = l.length === 1 ? l[0].t.replace(/[^\p{L}\p{N} .-]/gu, "").trim() : "varias", a = new File([pdf], `Caratulas ${nombre}.pdf`, {type: "application/pdf"});
    hoja("PDF listo", `<p>${plural(hojas, "hoja", "hojas")} A4. Pulsa el botón y elige <b>Imprimir</b>, o guárdalo en Archivos.</p><p>Imprímelo a tamaño real (100 %), sin ajustar a la página.</p>
      ${borrosas ? `<p class="sub">${miles(borrosas)} ${borrosas === 1 ? "sale" : "salen"} con poca definición a ese tamaño. Más pequeñas se verán mejor.</p>` : ""}${aprox ? `<p class="sub">${miles(aprox)} con medida aproximada (cajas japonesas).</p>` : ""}
      ${faltan.length ? `<p class="sub">No se han podido conseguir ${miles(faltan.length)}: ${esc(faltan.slice(0, 5).join(", "))}${faltan.length > 5 ? "…" : ""}</p>` : ""}
      <div class="acc"><button class="primario" id="i-ya">Imprimir o guardar</button></div>`);
    $("#i-ya").onclick = async () => { if (await entregar(a)) cerrar(); };
  };
}

/* ------------------------------------------------------------------ menú y arranque */
$("#b-guardar").onclick = verGuardar;
$("#b-mas").onclick = () => {
  const o = tema(), l = [["Guardar la colección (iCloud)…", verGuardar], ["Cargar una colección…", () => { cerrar(); pedirArchivo(); }], ["Imprimir carátulas…", verImprimir], ["Descargar carátulas…", verDescarga],
    ["Añadir un juego a mano…", () => { actual = null; fichaDatos(null); }], ["Exportar para Excel…", exportarCsv],
    ...(filtros[modulo] && items.length ? [["Un juego al azar", () => { cerrar(); elegir(items[Math.floor(Math.random() * items.length)].ed.i); }]] : []),
    [o ? "Modo claro" : "Modo oscuro", () => { D.op.tema = o ? "claro" : "oscuro"; persistir(false); tema(); cerrar(); }]];
  hoja("Opciones", `<div class="acc">${l.map(([n], i) => `<button data-o="${i}">${n}</button>`).join("")}</div><p class="sub" style="margin-top:14px">Datos: libretro, No-Intro y Retool. Carátulas: libretro-thumbnails. Cartuchos: nes-cart-browser. Las imágenes son de sus respectivos dueños.</p>`)
    .querySelectorAll("[data-o]").forEach(b => b.onclick = () => l[+b.dataset.o][1]());
};
ancha.addEventListener("change", () => { if (actual) { cerrar(); $("#lado").hidden = true; detalles(); } });
matchMedia("(prefers-color-scheme:dark)").addEventListener("change", tema);
addEventListener("online", () => { if (vigia && filtros[modulo]) aplicar(true); });
(async () => {
  try {
    const g = await op("datos", "readonly", s => s.get("todo"));
    if (g) D = {...D, ...g};
    (await op("fotos", "readonly", s => s.getAllKeys())).forEach(k => fotos.add(k));
  } catch { avisar("Este navegador no deja guardar datos (¿navegación privada?)."); }
  tema();
  try {
    const r = await fetch("catalogo.json");
    if (!r.ok) throw new Error(r.status);
    CAT = await r.json();
  } catch {
    $("#main").innerHTML = '<p class="vacio">No se ha podido cargar el catálogo. Comprueba la conexión y que «catalogo.json» esté subido junto a los demás archivos.</p>';
    return;
  }
  montar();
  $("#b-guardar").hidden = !D.sucio;
  ir("inicio");
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
