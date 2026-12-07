(() => {
"use strict";

const ADMIN = new URLSearchParams(location.search).has("admin");

const UI = {
  en: {
    h1: "History, side by side",
    lead: "Every story on the channel, on one timeline. Tap an event to see what it connects to and what else was happening in the world at the same time.",
    mapAria: "Map of 3,000 years with the events of each playlist",
    maphint: "Tap the strip to jump to that era.",
    admin: "Admin mode: ideas are visible. Remove ?admin from the URL for the public view.",
    published: "Published", scheduled: "Coming soon", idea: "Idea", context: "Context",
    stPub: "videos out", stSoon: "coming soon", stIdea: "ideas",
    fAll: "All", fVideos: "Videos", fIdeas: "Ideas",
    close: "Close", connects: "Connects to", meanwhile: "Meanwhile in the world",
    watch: "Watch on YouTube", soon: "Coming soon", publishedOn: "Published", copy: "Copy link", copied: "Link copied",
    video: "Video", more: "More from this playlist →", empty: "No events match these filters.",
    err: "Could not load events.json. If you opened index.html straight from a folder, run a local server (see README).",
    bce: "BCE", ce: "CE", today: "today",
    eras: ["Antiquity", "Classical world", "Roman Empire", "Middle Ages", "Modern era"],
    vList: "📜 Timeline", vMap: "🗺️ World map", subscribe: "Subscribe on YouTube", maphintMap: "Tap the strip to set the map's time.", series: "Watch the full series", place: "Place", showMap: "Show on map", mapHint: "Each circle is a place. Tap it to see its events. Filled = video; dashed = idea.", mapErr: "The map could not be loaded. Check your connection and try again.", events: "events", wmapAria: "World map of events",
    searchPh: "Search events, places, people…", results: "results", result: "result", episode: "Episode", special: "Special", folder: "Production folder", lEvents: "Events", lEmpires: "Empires", lMigr: "Migrations", prev: "Previous milestone", next: "Next milestone", legendHint: "Move the slider back in time to see the empires and migrations of each period.", legendNone: "Nothing from these layers at this date.", disclaimer: "Empire extents and routes are simplified approximations, not exact borders.", play: "▶ Play", pause: "❚❚ Pause", upTo: "Up to", allTime: "All periods",
    other: "ES"
  },
  es: {
    h1: "La historia, en paralelo",
    lead: "Todas las historias del canal en una sola línea del tiempo. Tocá un hecho para ver con qué se conecta y qué pasaba al mismo tiempo en el mundo.",
    mapAria: "Mapa de 3.000 años con los hechos de cada playlist",
    maphint: "Tocá la franja para saltar a esa época.",
    admin: "Modo admin: se ven las ideas. Sacá ?admin de la URL para ver la versión pública.",
    published: "Publicado", scheduled: "Próximamente", idea: "Idea", context: "Contexto",
    stPub: "videos publicados", stSoon: "próximamente", stIdea: "ideas",
    fAll: "Todo", fVideos: "Videos", fIdeas: "Ideas",
    close: "Cerrar", connects: "Conecta con", meanwhile: "Mientras tanto en el mundo",
    watch: "Ver en YouTube", soon: "Próximamente", publishedOn: "Publicado", copy: "Copiar link", copied: "Link copiado",
    video: "Video", more: "Más de esta playlist →", empty: "No hay hechos con estos filtros.",
    err: "No se pudo cargar events.json. Si abriste index.html directo desde la carpeta, usá un servidor local (ver README).",
    bce: "a. C.", ce: "d. C.", today: "hoy",
    eras: ["Antigüedad", "Mundo clásico", "Imperio romano", "Edad Media", "Edad Moderna y contemporánea"],
    vList: "📜 Línea del tiempo", vMap: "🗺️ Mapa mundi", subscribe: "Suscribirse en YouTube", maphintMap: "Tocá la franja para fijar la época del mapa.", series: "Ver la serie completa", place: "Lugar", showMap: "Ver en el mapa", mapHint: "Cada círculo es un lugar. Tocalo para ver sus hechos. Lleno = video; punteado = idea.", mapErr: "No se pudo cargar el mapa. Revisá tu conexión e intentá de nuevo.", events: "hechos", wmapAria: "Mapa mundi de los hechos",
    searchPh: "Buscar hechos, lugares, personajes…", results: "resultados", result: "resultado", episode: "Episodio", special: "Especial", folder: "Carpeta de producción", lEvents: "Hechos", lEmpires: "Imperios", lMigr: "Migraciones", prev: "Hito anterior", next: "Hito siguiente", legendHint: "Mové el control hacia atrás en el tiempo para ver los imperios y migraciones de cada época.", legendNone: "No hay nada de estas capas en esta fecha.", disclaimer: "Las extensiones de los imperios y las rutas son aproximaciones simplificadas, no fronteras exactas.", play: "▶ Reproducir", pause: "❚❚ Pausar", upTo: "Hasta", allTime: "Todas las épocas",
    other: "EN"
  }
};
const ERA_BOUNDS = [[-9999, -500], [-500, 0], [0, 500], [500, 1500], [1500, 9999]];

let lang = "en";
try {
  const q = new URLSearchParams(location.search).get("lang");
  lang = q === "es" || q === "en" ? q : (localStorage.getItem("tl-lang") || "en");
  if (lang !== "es") lang = "en";
} catch (_) {}
const T = () => UI[lang];

let st = { tr: {}, s: "all", v: "list" };
let PL = {}, PLACES = {}, E = [], byId = {};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const tx = o => (o && (o[lang] || o.en)) || "";

/* ---------- data ---------- */
const ytId = u => { const m = String(u || "").match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/); return m ? m[1] : ""; };
const safeUrl = u => /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(u || "") ? u : "";
const today = () => new Date().toISOString().slice(0, 10);

const nq = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
let qs = [];
function normalize(raw) {
  return raw.map(r => {
    const e = { ...r, link: safeUrl(r.youtube), vid: ytId(r.youtube) };
    // A "scheduled" video whose date has passed and that already has its link counts as published.
    e.hay = nq([tx(r.title), r.title && r.title.es, r.videoTitle, r.description && r.description.en, r.description && r.description.es, PLACES[r.place] && PLACES[r.place].name.en, PLACES[r.place] && PLACES[r.place].name.es, PL[r.playlist] && PL[r.playlist].en, PL[r.playlist] && PL[r.playlist].es, r.title && r.title.en, String(Math.abs(r.year))].join(" "));
    e.s = (r.status === "scheduled" && e.link && r.publishDate && r.publishDate <= today()) ? "published" : r.status;
    return e;
  });
}
const isPublic = e => e.s !== "idea";
const shown = e => ADMIN || isPublic(e);
const matchQ = e => qs.every(w => e.hay.includes(w));
const filt = e => st.tr[e.playlist] && matchQ(e) && (st.s === "all" || (st.s === "videos" ? (e.s === "published" || e.s === "scheduled") : e.s === "idea"));

function fy(e) {
  const y = e.year, p = e.approx ? "c. " : "", t = T();
  return y < 0 ? [p + (-y), t.bce] : y < 600 ? [p + y, t.ce] : [p + y, ""];
}
const fdate = d => { try { return new Intl.DateTimeFormat(lang, { dateStyle: "medium" }).format(new Date(d + "T12:00:00")); } catch (_) { return d; } };
const epTag = e => e.kind === "episode" && e.episode ? ` · ${T().episode} ${e.episode}` : e.kind === "special" ? ` · ${T().special}` : "";
const badge = e => {
  const t = T();
  const extra = e.s === "scheduled" && e.publishDate ? ` · ${esc(fdate(e.publishDate))}` : "";
  return `<span class="badge b-${e.s}">${esc(t[e.s])}${extra}</span>`;
};

/* ---------- static UI ---------- */
function drawStatic() {
  const t = T();
  document.documentElement.lang = lang;
  $("h1").textContent = t.h1;
  $("lead").textContent = t.lead;
  $("maphint").textContent = st.v === "map" ? t.maphintMap : t.maphint;
  $("map").setAttribute("aria-label", t.mapAria);
  $("close").setAttribute("aria-label", t.close);
  $("lang").textContent = t.other;
  $("q").placeholder = t.searchPh; $("q").setAttribute("aria-label", t.searchPh);
  $("lang").setAttribute("aria-label", lang === "en" ? "Cambiar a español" : "Switch to English");
  const ab = $("adminbar"); ab.hidden = !ADMIN; ab.textContent = t.admin;
  const vis = E.filter(shown), n = k => vis.filter(e => e.s === k).length;
  $("stats").innerHTML = `<span><b>${n("published")}</b>${esc(t.stPub)}</span><span><b>${n("scheduled")}</b>${esc(t.stSoon)}</span>` +
    (ADMIN ? `<span><b>${n("idea")}</b>${esc(t.stIdea)}</span>` : "");
}

function drawFoot() {
  const t = T(), pl = safeUrl(PL.jud && PL.jud.url);
  $("foot").innerHTML = `<a class="btn" href="https://www.youtube.com/@TellAndScroll" target="_blank" rel="noopener">▶ ${esc(t.subscribe)}</a>${pl ? `<a class="btn ghost" href="${esc(pl)}" target="_blank" rel="noopener">${esc(t.series)}</a>` : ""}<span>Tell &amp; Scroll</span>`;
}
function drawCtl() {
  const t = T();
  $("tracks").innerHTML = Object.keys(PL).map(k =>
    `<button class="chip" type="button" style="--c:var(--${k})" data-t="${k}" aria-pressed="${!!st.tr[k]}"><i></i>${esc(tx(PL[k]))}</button>`).join("");
  const opts = [["all", t.fAll], ["videos", t.fVideos]];
  if (ADMIN) opts.push(["ideas", t.fIdeas]);
  $("status").innerHTML = opts.map(([k, l]) => `<button type="button" data-s="${k}" aria-pressed="${st.s === k}">${esc(l)}</button>`).join("");
  $("view").innerHTML = [["list", t.vList], ["map", t.vMap]].map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${st.v === k}">${esc(l)}</button>`).join("");
}

/* ---------- list ---------- */
function drawList() {
  const t = T();
  let h = "";
  ERA_BOUNDS.forEach(([a, b], i) => {
    const es = E.filter(e => shown(e) && filt(e) && e.year >= a && e.year < b);
    if (!es.length) return;
    h += `<div class="era">${esc(t.eras[i])}</div>` + es.map(e => {
      const [y, u] = fy(e);
      return `<div class="ev ${e.s}" id="e-${esc(e.id)}" style="--c:var(--${e.playlist})"><div class="yr">${esc(y)}<small>${esc(u)}</small></div><div class="dot"></div><button class="card" type="button" data-id="${esc(e.id)}"><div class="cbody"><div class="trk">${esc(tx(PL[e.playlist]) + epTag(e))}${badge(e)}</div><div class="ttl">${esc(tx(e.title))}</div>${e.videoTitle ? `<div class="vid">${esc(e.videoTitle)}</div>` : ""}</div>${e.vid ? `<img class="th" src="https://i.ytimg.com/vi/${e.vid}/mqdefault.jpg" alt="" loading="lazy">` : ""}</button></div>`;
    }).join("");
  });
  $("list").innerHTML = h || `<p class="empty">${esc(t.empty)}</p>`;
}

/* ---------- map strip ---------- */
const K = [[-1250, 0], [-600, .14], [0, .44], [700, .66], [1500, .84], [2030, 1]];
const pos = y => { for (let i = 1; i < K.length; i++) if (y <= K[i][0]) { const [a, p] = K[i - 1], [b, q] = K[i]; return p + (q - p) * (y - a) / (b - a); } return 1; };
const unpos = x => { for (let i = 1; i < K.length; i++) if (x <= K[i][1]) { const [a, p] = K[i - 1], [b, q] = K[i]; return a + (b - a) * (x - p) / (q - p); } return 2030; };
const svg = $("mapsvg");
function drawMap() {
  const W = svg.clientWidth; if (!W || !E.length) return;
  const t = T(), keys = Object.keys(PL), pad = 8, top = 6, rh = 15, X = y => pad + pos(y) * (W - pad * 2);
  let g = "";
  keys.forEach((k, i) => { const yy = top + i * rh + rh / 2; g += `<line x1="${pad}" x2="${W - pad}" y1="${yy}" y2="${yy}" stroke="var(--line)"/>`; });
  for (const e of E.filter(shown)) {
    const yy = top + keys.indexOf(e.playlist) * rh + rh / 2, on = filt(e), f = e.s === "published" || e.s === "scheduled";
    g += `<circle cx="${X(e.year).toFixed(1)}" cy="${yy}" r="${f ? 5 : 4}" fill="${f ? `var(--${e.playlist})` : "var(--bg)"}" stroke="var(--${e.playlist})" stroke-width="1.6" opacity="${on ? 1 : .2}"/>`;
  }
  const b = " " + t.bce, ticks = W < 520
    ? [[-1000, "1000" + b], [0, "0"], [1000, "1000"], [2000, t.today]]
    : [[-1000, "1000" + b], [-500, "500" + b], [0, "0"], [500, "500"], [1000, "1000"], [1500, "1500"], [2000, t.today]];
  const ly = top + keys.length * rh + 18;
  for (const [y, l] of ticks) {
    const x = X(y);
    g += `<line x1="${x}" x2="${x}" y1="${top}" y2="${top + keys.length * rh + 4}" stroke="var(--line)" stroke-dasharray="2 3"/><text x="${x}" y="${ly}" font-size="12" fill="var(--mute)" text-anchor="${y === -1000 && W < 520 ? "start" : y === 2000 ? "end" : "middle"}">${esc(l)}</text>`;
  }
  svg.innerHTML = g;
}
new ResizeObserver(drawMap).observe(svg);
svg.addEventListener("click", ev => {
  const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left - 8) / (r.width - 16), y = unpos(Math.max(0, Math.min(1, x)));
  if (st.v === "map") { stopPlay(); setTime(Math.round(Math.max(0, Math.min(1, x)) * 1000)); return; }
  const c = E.filter(e => shown(e) && filt(e)).sort((a, b) => Math.abs(a.year - y) - Math.abs(b.year - y))[0];
  if (c) jump(c.id);
});

function jump(id) {
  const el = $("e-" + id); if (!el) return;
  el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block: "center" });
  el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
}

/* ---------- event sheet ---------- */
const back = $("back"), sheet = $("sheet"), body = $("sheetBody");
let openId = null, lastFocus = null;

const lk = e => { const [y, u] = fy(e); return `<button class="lk" type="button" style="--c:var(--${e.playlist})" data-go="${esc(e.id)}"><b>${esc(y)} ${esc(u)}</b>${esc(tx(e.title))}${e.s === "idea" ? `<span class="st">${esc(T().idea)}</span>` : ""}</button>`; };

function drawSheet() {
  const e = byId[openId]; if (!e) return;
  const t = T(), [y, u] = fy(e), pool = E.filter(shown);
  const con = [...new Set([...e.connections, ...pool.filter(o => (o.connections || []).includes(e.id)).map(o => o.id)])]
    .map(i => byId[i]).filter(o => o && shown(o)).sort((a, b) => a.year - b.year);
  const near = pool.filter(o => o.playlist !== e.playlist && !con.includes(o))
    .sort((a, b) => Math.abs(a.year - e.year) - Math.abs(b.year - e.year)).slice(0, 4)
    .filter(o => Math.abs(o.year - e.year) <= 150).sort((a, b) => a.year - b.year);

  let media = "";
  if (e.vid) {
    media = `<a class="thumb" href="${esc(e.link)}" target="_blank" rel="noopener" aria-label="${esc(t.watch)}"><img src="https://i.ytimg.com/vi/${e.vid}/hqdefault.jpg" alt="" loading="lazy"></a>`;
  } else if (e.s === "scheduled") {
    media = `<div class="soon"><b>${esc(t.soon)}</b>${e.publishDate ? `<span>${esc(fdate(e.publishDate))}</span>` : ""}</div>`;
  }
  const watch = e.link ? `<a class="btn" href="${esc(e.link)}" target="_blank" rel="noopener">▶ ${esc(t.watch)}</a>` : "";
  const pu = safeUrl(PL[e.playlist].url) ? `<a class="btn ghost" href="${esc(PL[e.playlist].url)}" target="_blank" rel="noopener">${esc(t.more)}</a>` : "";
  const pub = e.s === "published" && e.publishDate ? `<div class="vid">${esc(t.publishedOn)} ${esc(fdate(e.publishDate))}</div>` : "";

  body.innerHTML = `<div class="trk" style="--c:var(--${e.playlist})">${esc(tx(PL[e.playlist]) + epTag(e))} · ${esc(y)} ${esc(u)}${badge(e)}</div>
<h2 id="sh-t">${esc(tx(e.title))}</h2>
${e.videoTitle ? `<div class="vid">${esc(t.video)}: ${esc(e.videoTitle)}</div>` : ""}${pub}${media}
<div class="actions">${watch}${pu}<button class="btn ghost" type="button" data-copy>${esc(t.copy)}</button></div>
<p>${esc(tx(e.description))}</p>
${PLACES[e.place] ? `<div class="where">📍 ${esc(t.place)}: ${esc(tx(PLACES[e.place].name))}<button type="button" data-map="${esc(e.place)}">${esc(t.showMap)}</button></div>` : ""}
${ADMIN && e.folder ? `<div class="where">📁 ${esc(t.folder)}: ${esc(e.folder)}</div>` : ""}
${con.length ? `<h3>${esc(t.connects)}</h3><div class="links">${con.map(lk).join("")}</div>` : ""}
${near.length ? `<h3>${esc(t.meanwhile)}</h3><div class="links">${near.map(lk).join("")}</div>` : ""}`;
}

function openE(id, setHash) {
  const e = byId[id]; if (!e || !shown(e)) return;
  if (!(filt(e))) { st.tr[e.playlist] = 1; st.s = "all"; qs = []; $("q").value = ""; saveSt(); render(); }
  openId = id; lastFocus = document.activeElement;
  drawSheet();
  back.classList.add("on"); sheet.classList.add("on"); sheet.scrollTop = 0;
  $("close").focus({ preventScroll: true });
  document.title = tx(e.title) + " — " + T().h1;
  if (setHash && location.hash.slice(1) !== id) history.replaceState(null, "", "#" + id + "");
  jump(id);
}
function closeS() {
  openId = null;
  back.classList.remove("on"); sheet.classList.remove("on");
  document.title = T().h1;
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
}
back.addEventListener("click", closeS);
$("close").addEventListener("click", closeS);
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && openId) closeS(); });
body.addEventListener("click", ev => {
  const g = ev.target.closest("[data-go]");
  if (g) { openE(g.dataset.go, true); return; }
  const m = ev.target.closest("[data-map]");
  if (m) { closeS(); showOnMap(m.dataset.map); return; }
  const c = ev.target.closest("[data-copy]");
  if (c && openId) {
    const url = location.origin + location.pathname + "#" + openId;
    const done = () => { c.textContent = T().copied; setTimeout(() => { c.textContent = T().copy; }, 1500); };
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(done, () => { prompt(T().copy, url); });
  }
});
$("list").addEventListener("click", ev => { const b = ev.target.closest("[data-id]"); if (b) openE(b.dataset.id, true); });

/* ---------- filters, language ---------- */
const saveSt = () => { try { localStorage.setItem("tl-st", JSON.stringify(st)); } catch (_) {} };
$("tracks").addEventListener("click", ev => { const b = ev.target.closest("[data-t]"); if (!b) return; st.tr[b.dataset.t] = st.tr[b.dataset.t] ? 0 : 1; saveSt(); render(); });
$("view").addEventListener("click", ev => { const b = ev.target.closest("[data-v]"); if (b) setView(b.dataset.v); });
$("status").addEventListener("click", ev => { const b = ev.target.closest("[data-s]"); if (!b) return; st.s = b.dataset.s; saveSt(); render(); });
$("lang").addEventListener("click", () => {
  lang = lang === "en" ? "es" : "en";
  try { localStorage.setItem("tl-lang", lang); } catch (_) {}
  render(); if (openId) drawSheet();
  document.title = openId ? tx(byId[openId].title) + " — " + T().h1 : T().h1;
});

/* ---------- world map (Leaflet, loaded only when the Map tab is opened) ---------- */
const LF = { css: ["https://unpkg.com/leaflet@1.9.4/dist/leaflet.css", "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="],
             js: ["https://unpkg.com/leaflet@1.9.4/dist/leaflet.js", "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="] };
let TY = Infinity, playTimer = null, tween = null, pinTimer = null;
let lmap = null, llayer = null, lterr = null, lmig = null, lload = null, fitted = false;
const markers = {}, terr = new Map(), layerOn = { events: true, empires: false, migrations: false };
let LY = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  if (lload) return lload;
  lload = new Promise((res, rej) => {
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = LF.css[0]; l.integrity = LF.css[1]; l.crossOrigin = ""; document.head.appendChild(l);
    const sc = document.createElement("script"); sc.src = LF.js[0]; sc.integrity = LF.js[1]; sc.crossOrigin = "";
    sc.onload = res; sc.onerror = () => { lload = null; rej(new Error("leaflet")); }; document.head.appendChild(sc);
  });
  return lload;
}

/* --- time control --- */
function tLabel() {
  const t = T(); if (!isFinite(TY)) return t.allTime;
  const y = Math.round(TY), a = Math.max(1, Math.abs(y));
  return a + " " + (y < 0 ? t.bce : t.ce);
}
function syncTime() {
  $("tlabel").textContent = (isFinite(TY) ? T().upTo + " " : "") + tLabel();
  $("tplay").textContent = playTimer ? T().pause : T().play;
  $("tslider").setAttribute("aria-valuetext", tLabel());
}
function refreshTime() { syncTime(); drawLayers(); if (!pinTimer) pinTimer = setTimeout(() => { pinTimer = null; drawPins(); }, 90); }
function cancelTween() { if (tween) { cancelAnimationFrame(tween); tween = null; } }
function stopPlay() { if (playTimer) { clearTimeout(playTimer); playTimer = null; } syncTime(); }
function setTime(v) { cancelTween(); $("tslider").value = v; TY = v >= 1000 ? Infinity : unpos(v / 1000); refreshTime(); }
function animateTo(y, dur = 700) {
  cancelTween();
  if (!isFinite(TY)) { TY = y; $("tslider").value = Math.round(pos(y) * 1000); refreshTime(); return; }
  const p0 = pos(TY), p1 = pos(y), t0 = performance.now();
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3), p = p0 + (p1 - p0) * e;
    TY = k >= 1 ? y : unpos(p); $("tslider").value = Math.round(p * 1000); refreshTime();
    tween = k < 1 ? requestAnimationFrame(step) : null;
  };
  tween = requestAnimationFrame(step);
}
function keyframes() {
  const ys = new Set();
  if (LY && layerOn.empires) for (const m of LY.empires) for (const s of m.stages) { ys.add(s.year); if (s.until) ys.add(s.until); }
  if (LY && layerOn.migrations) for (const m of LY.migrations) { ys.add(m.start); ys.add(m.end); }
  if (layerOn.events) for (const e of E) if (shown(e) && filt(e) && PLACES[e.place]) ys.add(e.year);
  return [...ys].filter(y => y >= -1250 && y <= 2030).sort((a, b) => a - b);
}
function stepTime(dir) {
  const kf = keyframes(); if (!kf.length) return false;
  let y;
  if (!isFinite(TY)) y = dir > 0 ? kf[0] : kf[kf.length - 1];
  else y = dir > 0 ? kf.find(k => k > TY + 0.5) : [...kf].reverse().find(k => k < TY - 0.5);
  if (y === undefined) return false;
  animateTo(y); return true;
}
function playLoop() {
  if (!stepTime(1)) { stopPlay(); return; }
  playTimer = setTimeout(playLoop, 1700); syncTime();
}
$("tslider").addEventListener("input", ev => { stopPlay(); setTime(+ev.target.value); });
$("tprev").addEventListener("click", () => { stopPlay(); stepTime(-1); });
$("tnext").addEventListener("click", () => { stopPlay(); stepTime(1); });
$("tplay").addEventListener("click", () => {
  if (playTimer) { stopPlay(); return; }
  if (!isFinite(TY)) { cancelTween(); TY = -1250; $("tslider").value = 0; refreshTime(); }
  playTimer = setTimeout(playLoop, 50); syncTime();
});
function drawLayerBar() {
  const t = T();
  $("layers").innerHTML = [["events", t.lEvents], ["empires", t.lEmpires], ["migrations", t.lMigr]]
    .filter(([k]) => k === "events" || LY)
    .map(([k, l]) => `<button class="chip" type="button" data-l="${k}" aria-pressed="${layerOn[k]}" style="--c:var(--gold)"><i></i>${esc(l)}</button>`).join("");
  $("tprev").setAttribute("aria-label", t.prev); $("tnext").setAttribute("aria-label", t.next);
  $("tprev").title = t.prev; $("tnext").title = t.next;
  $("disclaimer").textContent = LY ? t.disclaimer : "";
}
$("layers").addEventListener("click", ev => {
  const b = ev.target.closest("[data-l]"); if (!b) return;
  const k = b.dataset.l; layerOn[k] = !layerOn[k];
  if (k !== "events" && layerOn[k] && !isFinite(TY)) { cancelTween(); $("tslider").value = Math.round(pos(750) * 1000); TY = 750; }
  drawLayerBar(); refreshTime(); drawLegend();
});

/* --- empires and migrations --- */
function activeStages() {
  const out = [];
  if (!LY || !layerOn.empires || !isFinite(TY)) return out;
  for (const emp of LY.empires) {
    let cur = null;
    emp.stages.forEach((s, i) => { if (s.year <= TY && (s.until == null || TY < s.until)) { if (!cur || s.year >= cur.s.year) cur = { s, i }; } });
    if (cur) out.push({ emp, cur: cur.s, list: emp.stages.map((s, i) => ({ s, i })).filter(x => x.s.year <= TY && (x.s.until == null || TY < x.s.until)) });
  }
  return out;
}
function drawLayers() {
  if (!lmap || !LY) return;
  const want = new Map(), act = activeStages();
  for (const a of act) for (const { s, i } of a.list) for (const sh of s.shapes) want.set(a.emp.id + "|" + i + "|" + sh, { emp: a.emp, s, sh });
  for (const [k, l] of terr) if (!want.has(k)) { lterr.removeLayer(l); terr.delete(k); }
  for (const [k, w] of want) {
    if (terr.has(k)) continue;
    const poly = L.polygon(LY.shapes[w.sh], { color: w.emp.color, weight: 1.2, opacity: .7, fillColor: w.emp.color, fillOpacity: .28, className: "terr" });
    const box = document.createElement("div"); box.className = "pop";
    const h = document.createElement("h4"); h.textContent = tx(w.emp.name); box.appendChild(h);
    const p = document.createElement("div"); p.textContent = tx(w.s.label); box.appendChild(p);
    poly.bindPopup(box); poly.addTo(lterr); terr.set(k, poly);
  }
  drawMigrations();
  drawLegend(act);
}
const dist = (a, b) => Math.hypot(b[0] - a[0], (b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180));
function partial(path, f) {
  const segs = []; let tot = 0;
  for (let i = 1; i < path.length; i++) { const d = dist(path[i - 1], path[i]); segs.push(d); tot += d; }
  let need = tot * f; const pts = [path[0]];
  for (let i = 1; i < path.length; i++) {
    if (need >= segs[i - 1]) { pts.push(path[i]); need -= segs[i - 1]; }
    else { const k = need / segs[i - 1]; pts.push([path[i - 1][0] + (path[i][0] - path[i - 1][0]) * k, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * k]); break; }
  }
  return pts;
}
function activeMigrations() {
  if (!LY || !layerOn.migrations || !isFinite(TY)) return [];
  return LY.migrations.filter(m => TY >= m.start && TY < m.end + 100).map(m => ({ m, f: m.end <= m.start ? 1 : Math.max(0, Math.min(1, (TY - m.start) / (m.end - m.start))) }));
}
function drawMigrations() {
  lmig.clearLayers();
  for (const { m, f } of activeMigrations()) {
    for (const path of m.paths) {
      const pts = partial(path, f); if (pts.length < 2) continue;
      const line = L.polyline(pts, { color: m.color, weight: 3, opacity: .9, dashArray: "7 8", className: "mig" });
      const box = document.createElement("div"); box.className = "pop";
      const h = document.createElement("h4"); h.textContent = tx(m.name); box.appendChild(h);
      const p = document.createElement("div"); p.textContent = tx(m.description); box.appendChild(p);
      line.bindPopup(box); line.addTo(lmig);
      const a = pts[pts.length - 2], b = pts[pts.length - 1];
      const ang = -Math.atan2(b[0] - a[0], (b[1] - a[1]) * Math.cos(b[0] * Math.PI / 180)) * 180 / Math.PI;
      L.marker(b, { interactive: false, keyboard: false, icon: L.divIcon({ className: "", iconSize: [20, 20], iconAnchor: [10, 10], html: `<div class="arrow" style="transform:rotate(${ang.toFixed(0)}deg)">➤</div>` }) }).addTo(lmig);
    }
  }
}
function drawLegend(act) {
  act = act || activeStages();
  const t = T(), box = $("legend"), mig = activeMigrations();
  if (!LY || (!layerOn.empires && !layerOn.migrations)) { box.innerHTML = ""; return; }
  if (!isFinite(TY)) { box.innerHTML = `<p>${esc(t.legendHint)}</p>`; return; }
  let h = "";
  for (const a of act) h += `<button type="button" class="lg" data-emp="${esc(a.emp.id)}" style="--c:${a.emp.color}"><i></i><b>${esc(tx(a.emp.name))}</b><span>${esc(tx(a.cur.label))}</span></button>`;
  for (const { m } of mig) h += `<span class="lg mg"><i></i><b>${esc(tx(m.name))}</b></span>`;
  box.innerHTML = h || `<p>${esc(t.legendNone)}</p>`;
}
$("legend").addEventListener("click", ev => {
  const b = ev.target.closest("[data-emp]"); if (!b || !lmap) return;
  const pts = [];
  for (const [k, l] of terr) if (k.startsWith(b.dataset.emp + "|")) pts.push(...l.getLatLngs()[0]);
  if (pts.length) lmap.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 6 });
});

/* --- pins and view --- */
function setView(v) {
  if (v !== "map") stopPlay(); st.v = v; saveSt(); render(); }
async function drawMapView() {
  const on = st.v === "map";
  $("mapwrap").hidden = !on; $("list").hidden = on;
  if (!on) return;
  drawLayerBar(); syncTime();
  $("wmaphint").textContent = T().mapHint; $("wmap").setAttribute("aria-label", T().wmapAria);
  try { await loadLeaflet(); } catch (_) { $("wmaphint").textContent = T().mapErr; return; }
  if (!lmap) {
    lmap = L.map("wmap", { worldCopyJump: true, minZoom: 2, zoomSnap: .5 }).setView([36, 25], 4);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 12, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(lmap);
    lterr = L.layerGroup().addTo(lmap); lmig = L.layerGroup().addTo(lmap); llayer = L.layerGroup().addTo(lmap);
  }
  lmap.invalidateSize();
  drawPins(); drawLayers();
}
function drawPins() {
  if (!lmap || st.v !== "map") return;
  llayer.clearLayers();
  const groups = {};
  if (layerOn.events) for (const e of E.filter(e => shown(e) && filt(e) && PLACES[e.place] && e.year <= TY)) (groups[e.place] ||= []).push(e);
  const pts = [];
  for (const [pid, es] of Object.entries(groups)) {
    es.sort((a, b) => a.year - b.year);
    const p = PLACES[pid], pls = new Set(es.map(e => e.playlist)), done = es.some(e => e.s === "published" || e.s === "scheduled");
    const recent = !isFinite(TY) || es[es.length - 1].year >= TY - 150;
    const c = pls.size === 1 ? [...pls][0] : "";
    const icon = L.divIcon({ className: "", iconSize: [30, 30], html: `<div class="pin${recent ? "" : " old"}${done ? "" : " hollow"}${c ? "" : " mixed"}" style="--c:var(--${c || "gold"})">${es.length}</div>` });
    const m = L.marker([p.lat, p.lon], { icon, title: tx(p.name), keyboard: true });
    const box = document.createElement("div"); box.className = "pop";
    const h = document.createElement("h4"); h.textContent = tx(p.name); box.appendChild(h);
    for (const e of es) {
      const [y, u] = fy(e), b = document.createElement("button");
      b.type = "button"; b.style.setProperty("--c", `var(--${e.playlist})`);
      const bb = document.createElement("b"); bb.textContent = y + " " + u; b.appendChild(bb); b.appendChild(document.createTextNode(tx(e.title)));
      b.addEventListener("click", () => openE(e.id, true)); box.appendChild(b);
    }
    m.bindPopup(box, { maxWidth: 300 }); m.addTo(llayer); markers[pid] = m; pts.push([p.lat, p.lon]);
  }
  if (!fitted && pts.length) { lmap.fitBounds(pts, { padding: [30, 30], maxZoom: 5 }); fitted = true; }
}
async function showOnMap(pid) {
  st.v = "map"; saveSt(); render(); await drawMapView();
  const m = markers[pid], p = PLACES[pid]; if (!m || !lmap) return;
  $("mapwrap").scrollIntoView({ block: "start" });
  lmap.setView([p.lat, p.lon], Math.max(lmap.getZoom(), 6)); m.openPopup();
}

function drawCount() {
  const n = E.filter(e => shown(e) && filt(e)).length;
  $("qcount").textContent = qs.length ? n + " " + (n === 1 ? T().result : T().results) : "";
}
let qTimer = null;
$("q").addEventListener("input", ev => {
  clearTimeout(qTimer);
  qTimer = setTimeout(() => { qs = nq(ev.target.value).split(/s+/).filter(Boolean); render(); }, 150);
});
document.addEventListener("keydown", ev => {
  if (ev.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && !openId) { ev.preventDefault(); $("q").focus(); }
});
function render() { drawStatic(); drawFoot(); drawCtl(); drawList(); drawCount(); drawMap(); drawMapView(); }

/* ---------- hash links: index.html#bar-kokhba ---------- */
function fromHash() {
  const id = decodeURIComponent(location.hash.slice(1));
  if (id && byId[id] && shown(byId[id])) openE(id, false);
  else if (openId && !id) { openId = null; back.classList.remove("on"); sheet.classList.remove("on"); }
}
addEventListener("hashchange", fromHash);

/* ---------- start ---------- */
const layersP = fetch("layers.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : null).then(d => { LY = d; }).catch(() => {});
fetch("events.json", { cache: "no-cache" })
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(async d => {
    await layersP;
    PL = d.playlists; PLACES = d.places || {}; E = normalize(d.events).sort((a, b) => a.year - b.year);
    byId = Object.fromEntries(E.map(e => [e.id, e]));
    try { const k = JSON.parse(localStorage.getItem("tl-st") || "null"); if (k && k.tr) st = k; } catch (_) {}
    for (const k in PL) if (st.tr[k] === undefined) st.tr[k] = 1;
    if (st.s === "ideas" && !ADMIN) st.s = "all";
    const qv = new URLSearchParams(location.search).get("view"); if (qv === "map" || qv === "list") st.v = qv;
    st.v = qv === "map" ? "map" : "list";
    document.title = T().h1;
    render();
    fromHash();
  })
  .catch(() => { $("list").innerHTML = `<p class="empty">${esc(T().err)}</p>`; drawStatic(); });
})();
