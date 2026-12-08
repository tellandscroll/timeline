"use strict";
/* Horizontal timeline. All content comes from ./data.json (or data.es.json). */

const params = new URLSearchParams(location.search);
const ADMIN = params.has("admin");
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nq = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const color = (c, fallback = "#e6b652") => /^#[0-9a-f]{3,8}$/i.test(c || "") ? c : fallback;
const smooth = () => matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth";
const compact = matchMedia("(max-width:600px)");

const UI = {
  en: { timeline: "Timeline", map: "World map", search: "Search events, places, tags…", allEras: "All eras", regions: "Region", allRegions: "All regions", topics: "Topic", allTopics: "All topics", jump: "Jump to…", all: "All", videos: "Videos", ideas: "Ideas",
    prev: "Previous event", next: "Next event", of: "of", hint: "Scroll with the mouse wheel or trackpad, drag, or use the ← → keys. Click a card for details.",
    empty: "No events match these filters.", close: "Close", context: "Context", take: "Key takeaway", location: "Location", tags: "Tags", related: "Related events",
    source: "Source", watch: "Watch on YouTube", soon: "Coming soon", published: "Published", scheduled: "Coming soon", idea: "Idea", context_: "Context",
    episode: "Episode", special: "Special", playlist: "Full playlist", copy: "Copy link", copied: "Link copied", readMore: "Read more on Britannica", showMap: "Show on map", subscribe: "Subscribe on YouTube",
    folder: "Production folder", lEvents: "Events", lEmpires: "Empires", lMigr: "Migrations", play: "▶ Play", pause: "❚❚ Pause", upTo: "Up to", allTime: "All periods",
    bce: "BCE", ce: "CE", legendHint: "Move the slider back in time to see empires and migrations.", disclaimer: "Empire extents and routes are simplified approximations, not exact borders.",
    mapErr: "The map could not be loaded. Check your connection.", other: "ES" },
  es: { timeline: "Línea de tiempo", map: "Mapa mundi", search: "Buscar hechos, lugares, etiquetas…", allEras: "Todas las épocas", regions: "Región", allRegions: "Todas las regiones", topics: "Tema", allTopics: "Todos los temas", jump: "Saltar a…", all: "Todo", videos: "Videos", ideas: "Ideas",
    prev: "Hito anterior", next: "Hito siguiente", of: "de", hint: "Desplazate con la rueda o el trackpad, arrastrando o con las teclas ← →. Tocá una tarjeta para ver el detalle.",
    empty: "No hay hechos con estos filtros.", close: "Cerrar", context: "Contexto", take: "Idea clave", location: "Lugar", tags: "Etiquetas", related: "Hechos relacionados",
    source: "Fuente", watch: "Ver en YouTube", soon: "Próximamente", published: "Publicado", scheduled: "Próximamente", idea: "Idea", context_: "Contexto",
    episode: "Episodio", special: "Especial", playlist: "Playlist completa", copy: "Copiar link", copied: "Link copiado", readMore: "Leer más en Britannica (en inglés)", showMap: "Ver en el mapa", subscribe: "Suscribirse en YouTube",
    folder: "Carpeta de producción", lEvents: "Hechos", lEmpires: "Imperios", lMigr: "Migraciones", play: "▶ Reproducir", pause: "❚❚ Pausar", upTo: "Hasta", allTime: "Todas las épocas",
    bce: "a. C.", ce: "d. C.", legendHint: "Mové el control hacia atrás para ver imperios y migraciones.", disclaimer: "Las extensiones y rutas son aproximaciones simplificadas, no fronteras exactas.",
    mapErr: "No se pudo cargar el mapa. Revisá tu conexión.", other: "EN" }
};

let lang = params.get("lang") === "es" ? "es" : params.get("lang") === "en" ? "en" : "";
if (!lang) { try { lang = localStorage.getItem("tl-lang") || ""; } catch (_) {} }
const T = () => UI[lang] || UI.en;

const S = { meta: {}, eras: [], cats: [], regions: [], events: [], byId: {}, catById: {}, eraById: {} };
const F = { cat: "", era: "", region: "", status: "all", words: [] };
let current = null, openId = null, lastFocus = null, view = params.get("view") === "map" ? "map" : "timeline";
let layout = { xs: [], list: [], X: () => 0 };

/* ---------- load and validate ---------- */
class LoadError extends Error {}

async function readJson(file) {
  if (location.protocol === "file:") throw new LoadError("The page was opened as a file, so the browser blocks reading " + file + ". Run a local server in this folder: <code>python -m http.server 8860</code> and open <code>http://localhost:8860/</code>.");
  // one retry: a dropped download must not leave the page empty
  let text;
  for (let attempt = 1; text === undefined; attempt++) {
    try {
      const res = await fetch("./" + file, { cache: attempt > 1 ? "reload" : "no-cache" });
      if (!res.ok) throw new LoadError("Could not load " + esc(file) + " (HTTP " + res.status + ").");
      text = await res.text();
    } catch (e) {
      if (e instanceof LoadError) throw e;
      if (attempt > 1) throw new LoadError("The download of " + esc(file) + " failed. Check your connection and reload the page.");
    }
  }
  try { return JSON.parse(text); }
  catch (e) { throw new LoadError(esc(file) + " is not valid JSON: " + esc(e.message)); }
}

function validate(d) {
  const fatal = [];
  if (!d || typeof d !== "object") fatal.push("The file must contain an object");
  else {
    if (!d.meta?.title) fatal.push("Missing meta.title");
    for (const k of ["eras", "categories", "events"]) if (!Array.isArray(d[k])) fatal.push("Missing list: " + k);
  }
  if (fatal.length) throw new LoadError(fatal.map(esc).join("<br>"));

  const warn = [], seen = new Set(), eraIds = new Set(d.eras.map(e => e.id)), catIds = new Set(d.categories.map(c => c.id));
  const events = [];
  d.events.forEach((e, i) => {
    const name = e?.id || "events[" + i + "]";
    const missing = ["id", "sortKey", "title"].filter(k => e?.[k] === undefined || e[k] === null || e[k] === "");
    if (missing.length) { warn.push(`${name}: missing ${missing.join(", ")} (event skipped)`); return; }
    if (typeof e.sortKey !== "number") { warn.push(`${name}: sortKey must be a number (event skipped)`); return; }
    if (seen.has(e.id)) { warn.push(`${name}: duplicated id (event skipped)`); return; }
    seen.add(e.id);
    if (!eraIds.has(e.eraId)) warn.push(`${name}: unknown or missing eraId`);
    const cats = (e.categoryIds || []).filter(c => catIds.has(c));
    if (!cats.length) warn.push(`${name}: no valid categoryIds`);
    events.push({ ...e, categoryIds: cats, displayDate: e.displayDate || String(e.sortKey), relatedEventIds: e.relatedEventIds || [], tags: e.tags || [], media: e.media || {} });
  });
  return { events, warn };
}

function showNotice(title, html) {
  const n = $("notice"); n.hidden = false; n.innerHTML = `<strong>${esc(title)}</strong><div>${html}</div>`;
}

async function load() {
  // ?data=other.json loads another file from this folder (for testing).
  const custom = params.get("data");
  let d;
  if (custom && /^[\w.-]+\.json$/.test(custom)) d = await readJson(custom);
  else if (lang === "es") { try { d = await readJson("data.es.json"); } catch (_) { d = await readJson("data.json"); } }
  else d = await readJson("data.json");
  const { events, warn } = validate(d);
  if (!lang) lang = d.meta.lang === "es" ? "es" : "en";

  S.meta = d.meta; S.eras = d.eras; S.cats = d.categories;
  S.regions = Array.isArray(d.regions) ? d.regions : []; // optional
  const regionById = Object.fromEntries(S.regions.map(r => [r.id, r]));
  S.eraById = Object.fromEntries(d.eras.map(e => [e.id, e]));
  S.catById = Object.fromEntries(d.categories.map(c => [c.id, c]));
  const dir = d.meta.defaultSort === "desc" ? -1 : 1;
  const today = new Date().toISOString().slice(0, 10);
  S.events = events.map(e => {
    const link = /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(e.youtube || "") ? e.youtube : "";
    const vid = (link.match(/(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/) || [])[1] || "";
    const st = e.status === "scheduled" && link && e.publishDate && e.publishDate <= today ? "published" : e.status || "";
    const hay = nq([e.title, e.summary, e.context, e.keyTakeaway, e.location, e.videoTitle, e.displayDate, ...e.tags,
      ...e.categoryIds.map(c => S.catById[c]?.label), ...(e.regionIds || []).map(r => regionById[r]?.label), S.eraById[e.eraId]?.label].join(" "));
    return { ...e, link, vid, st, hay };
  }).sort((a, b) => dir * (a.sortKey - b.sortKey));
  S.byId = Object.fromEntries(S.events.map(e => [e.id, e]));
  if (warn.length) showNotice("data.json has " + warn.length + " problem(s)", "<ul>" + warn.slice(0, 8).map(w => `<li>${esc(w)}</li>`).join("") + "</ul>");
}

/* ---------- filtering and labels ---------- */
const shown = e => ADMIN || e.st !== "idea";
const filt = e => shown(e)
  && (!F.cat || e.categoryIds.includes(F.cat))
  && (!F.era || e.eraId === F.era)
  && (!F.region || (e.regionIds || []).includes(F.region))
  && (F.status === "all" || (F.status === "videos" ? (e.st === "published" || e.st === "scheduled") : e.st === "idea"))
  && F.words.every(w => e.hay.includes(w));
const visible = () => S.events.filter(filt);

const when = e => (e.isApproximate ? "c. " : "") + e.displayDate + (e.displayEndDate ? " – " + e.displayEndDate : "");
const topicsFirst = e => F.cat && e.categoryIds.includes(F.cat) ? [F.cat, ...e.categoryIds.filter(c => c !== F.cat)] : e.categoryIds;
const colorOf = e => color(S.catById[topicsFirst(e)[0]]?.badgeColor);
const fdate = d => { try { return new Intl.DateTimeFormat(lang, { dateStyle: "medium" }).format(new Date(d + "T12:00:00")); } catch (_) { return d; } };
const statusText = e => e.st === "context" ? T().context_ : e.st === "scheduled" && e.publishDate ? T().soon + " · " + fdate(e.publishDate) : T()[e.st] || "";
function badges(e, onCard) {
  let h = (onCard ? topicsFirst(e).slice(0, F.cat ? 1 : 2) : e.categoryIds).map(c => `<span class="badge" style="--c:${color(S.catById[c].badgeColor)}">${esc(S.catById[c].label)}</span>`).join("");
  if (e.st !== "context" && e.kind === "episode" && e.episode) h += `<span class="badge" style="--c:var(--mute)">${esc(T().episode)} ${esc(e.episode)}</span>`;
  else if (e.st !== "context" && e.kind === "special") h += `<span class="badge" style="--c:var(--mute)">${esc(T().special)}</span>`;
  // on a card the video thumbnail already says it is published
  if (e.st && !(onCard && e.st === "published" && e.vid)) h += `<span class="badge${e.st === "published" ? " solid" : ""}" style="--c:${e.st === "published" || e.st === "scheduled" ? "var(--gold)" : "var(--mute)"}">${esc(statusText(e))}</span>`;
  return h;
}
const cardImage = e => e.media?.imageUrl || (e.vid ? `https://i.ytimg.com/vi/${e.vid}/mqdefault.jpg` : "");

/* ---------- static chrome ---------- */
function drawChrome() {
  const t = T();
  document.documentElement.lang = lang;
  $("title").textContent = S.meta.title;
  $("subtitle").textContent = S.meta.subtitle || "";
  document.title = S.meta.title;
  $("lang").hidden = !!params.get("data"); $("lang").textContent = t.other;
  const hasMap = S.events.some(e => e.geo);
  $("tabs").innerHTML = hasMap ? [["timeline", "📜 " + t.timeline], ["map", "🗺️ " + t.map]].map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${view === k}">${esc(l)}</button>`).join("") : "";
  $("h-timeline").textContent = t.timeline; $("h-map").textContent = t.map;
  $("q").placeholder = t.search; $("q").setAttribute("aria-label", t.search);
  $("era").innerHTML = `<option value="">${esc(t.allEras)}</option>` + S.eras.map(e => `<option value="${esc(e.id)}"${F.era === e.id ? " selected" : ""}>${esc(e.label)}</option>`).join("");
  $("era").setAttribute("aria-label", t.allEras); $("jump").setAttribute("aria-label", t.jump);
  const hasStatus = S.events.some(e => e.st);
  const opts = [["all", t.all], ["videos", t.videos]]; if (ADMIN) opts.push(["ideas", t.ideas]);
  $("status").hidden = !hasStatus;
  $("status").innerHTML = opts.map(([k, l]) => `<button type="button" data-s="${k}" aria-pressed="${F.status === k}">${esc(l)}</button>`).join("");
  $("cats").setAttribute("aria-label", t.topics);
  $("cats").innerHTML = `<button class="chip region" type="button" data-c="" aria-pressed="${!F.cat}">${esc(t.allTopics)}</button>` + S.cats.map(c => `<button class="chip topic" type="button" data-c="${esc(c.id)}" aria-pressed="${F.cat === c.id}" style="--c:${color(c.badgeColor)}"><i></i>${esc(c.label)}</button>`).join("");
  $("regions").hidden = !S.regions.length;
  $("regions").setAttribute("aria-label", t.regions);
  $("regions").innerHTML = [{ id: "", label: t.allRegions }, ...S.regions].map(r => `<button class="chip region" type="button" data-r="${esc(r.id)}" aria-pressed="${F.region === r.id}">${esc(r.label)}</button>`).join("");
  $("prev").setAttribute("aria-label", t.prev); $("next").setAttribute("aria-label", t.next);
  $("close").setAttribute("aria-label", t.close);
  $("hint").textContent = t.hint;
  const channel = /^https:\/\//.test(S.meta.channelUrl || "") ? S.meta.channelUrl : "";
  $("foot").hidden = !channel;
  $("foot").innerHTML = channel ? `<a class="btn" href="${esc(channel)}" target="_blank" rel="noopener">▶ ${esc(t.subscribe)}</a>` : "";
}

/* ---------- horizontal layout ---------- */
// Events are placed in order; the gap grows with the time elapsed (square root, so
// crowded decades stay readable and empty centuries do not become endless).
// Cards alternate above and below the axis so neighbours can be compared side by side.
function computeLayout(list) {
  const xs = []; let x = 170;
  list.forEach((e, i) => {
    if (i) x += Math.min(300, 142 + Math.sqrt(Math.abs(e.sortKey - list[i - 1].sortKey)) * 5);
    xs.push(x);
  });
  // a short list is centred instead of piling up on the left
  const spare = list.length ? ($("scroller").clientWidth - (x + 190)) / 2 : 0;
  if (spare > 0) xs.forEach((v, i) => { xs[i] = v + spare; });
  const pts = list.map((e, i) => [e.sortKey, xs[i]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const X = y => {
    if (!pts.length) return 0;
    if (y <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (y <= pts[i][0]) {
      const [a, p] = pts[i - 1], [b, q] = pts[i]; return b === a ? q : p + (q - p) * (y - a) / (b - a);
    }
    return pts[pts.length - 1][1] + 90;
  };
  return { list, xs, X };
}

function drawTimeline() {
  const list = visible();
  layout = computeLayout(list);
  const { xs, X } = layout, track = $("track");
  if (!list.length) { track.style.width = "auto"; track.innerHTML = `<p class="empty">${esc(T().empty)}</p>`; current = null; updateProgress(); drawMini(); return; }
  const width = Math.max($("scroller").clientWidth, xs[xs.length - 1] + 190);
  track.style.width = width + "px";

  // era bands: one per consecutive run of events of the same era
  let h = "";
  const runs = [];
  list.forEach((e, i) => { const r = runs[runs.length - 1]; if (r && r.id === e.eraId) r.b = i; else runs.push({ id: e.eraId, a: i, b: i }); });
  runs.forEach((r, k) => {
    const era = S.eraById[r.id]; if (!era) return;
    const left = k === 0 ? 0 : (xs[r.a - 1] + xs[r.a]) / 2, right = k === runs.length - 1 ? width : (xs[r.b] + xs[r.b + 1]) / 2;
    h += `<div class="band" style="left:${left}px;width:${right - left}px;--c:${color(era.color)}"><button type="button" data-first="${esc(list[r.a].id)}" tabindex="-1">${esc(era.label)}</button></div>`;
  });
  h += `<div class="axis"></div>`;
  list.forEach(e => {
    if (e.endSortKey == null) return;
    const a = X(e.sortKey), b = X(e.endSortKey);
    h += `<div class="span" style="left:${Math.min(a, b)}px;width:${Math.max(14, Math.abs(b - a))}px;--c:${colorOf(e)}"></div>`;
  });
  list.forEach((e, i) => {
    const img = cardImage(e), era = S.eraById[e.eraId];
    if (era && (i === 0 || list[i - 1].eraId !== e.eraId)) h += `<div class="era-title" style="--c:${color(era.color)}">${esc(era.label)}</div>`;
    h += `<div class="node ${i % 2 ? "down" : "up"}${e.st === "idea" || e.st === "context" ? " hollow" : ""}" id="n-${esc(e.id)}" style="left:${xs[i]}px;--c:${colorOf(e)}">
<span class="stem"></span><span class="dot"></span><span class="when">${esc(when(e))}</span>
<button class="card${img ? " has-img" : ""}" type="button" data-id="${esc(e.id)}" aria-label="${esc(when(e) + ": " + e.title)}">
<span class="meta">${badges(e, true)}</span><b>${esc(e.title)}</b>${e.summary ? `<span class="sum">${esc(e.summary)}</span>` : ""}${img ? `<img src="${esc(img)}" alt="" loading="lazy" draggable="false" onerror="this.parentNode.classList.remove('has-img');this.remove()">` : ""}
</button></div>`;
  });
  track.innerHTML = h;
  if (!list.some(e => e.id === current)) current = list[0].id;
  markCurrent(); drawJump(); drawMini();
}

function drawJump() {
  const list = layout.list;
  $("jump").innerHTML = `<option value="">${esc(T().jump)}</option>` + S.eras.map(era => {
    const es = list.filter(e => e.eraId === era.id);
    return es.length ? `<optgroup label="${esc(era.label)}">${es.map(e => `<option value="${esc(e.id)}">${esc(when(e) + " · " + e.title)}</option>`).join("")}</optgroup>` : "";
  }).join("");
}

/* ---------- moving along the axis ---------- */
function markCurrent() {
  document.querySelectorAll(".node.current").forEach(n => n.classList.remove("current"));
  if (current) $("n-" + current)?.classList.add("current");
  updateProgress();
}
function updateProgress() {
  const i = layout.list.findIndex(e => e.id === current), n = layout.list.length, sc = $("scroller");
  $("counter").textContent = n ? `${i + 1} ${T().of} ${n}` : "0";
  const max = sc.scrollWidth - sc.clientWidth;
  $("bar").style.width = (max > 0 ? Math.max(4, sc.scrollLeft / max * 100) : 100) + "%";
  $("prev").disabled = i <= 0; $("next").disabled = i < 0 || i >= n - 1;
  moveMiniWindow();
}
let programmatic = 0;
function goTo(id, behavior = smooth()) {
  const i = layout.list.findIndex(e => e.id === id); if (i < 0) return;
  current = id; markCurrent();
  programmatic = Date.now() + 900;
  if (compact.matches) $("n-" + id)?.scrollIntoView({ block: "center", behavior });
  else $("scroller").scrollTo({ left: layout.xs[i] - $("scroller").clientWidth / 2, behavior });
}
function step(d) {
  const i = layout.list.findIndex(e => e.id === current), e = layout.list[i + d];
  if (e) goTo(e.id);
}

const sc = $("scroller");
sc.addEventListener("scroll", () => {
  if (Date.now() > programmatic && layout.list.length) {
    const max = sc.scrollWidth - sc.clientWidth, ratio = max > 0 ? sc.scrollLeft / max : 0;
    // the focus point slides from the left edge to the right edge, so the first and last events can be reached
    const mid = sc.scrollLeft + sc.clientWidth * ratio;
    let best = 0;
    layout.xs.forEach((x, i) => { if (Math.abs(x - mid) < Math.abs(layout.xs[best] - mid)) best = i; });
    current = layout.list[best].id; markCurrent();
  } else updateProgress();
}, { passive: true });
// mouse wheel: vertical movement scrolls the timeline until it reaches an end
sc.addEventListener("wheel", ev => {
  if (compact.matches || ev.ctrlKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) return;
  const d = ev.deltaY * (ev.deltaMode === 1 ? 32 : 1), max = sc.scrollWidth - sc.clientWidth;
  if ((d < 0 && sc.scrollLeft <= 0) || (d > 0 && sc.scrollLeft >= max - 1)) return;
  ev.preventDefault(); programmatic = 0; sc.scrollLeft += d;
}, { passive: false });
// drag to pan with the mouse (touch screens scroll natively)
let drag = null, dragged = false;
sc.addEventListener("pointerdown", ev => { if (ev.pointerType === "mouse" && ev.button === 0 && !compact.matches) { drag = { x: ev.clientX, left: sc.scrollLeft }; dragged = false; } });
addEventListener("pointermove", ev => {
  if (!drag) return;
  const dx = ev.clientX - drag.x;
  if (Math.abs(dx) > 5) { dragged = true; programmatic = 0; sc.classList.add("dragging"); }
  if (dragged) sc.scrollLeft = drag.left - dx;
});
addEventListener("pointerup", () => { drag = null; sc.classList.remove("dragging"); setTimeout(() => { dragged = false; }, 0); });
$("track").addEventListener("click", ev => {
  if (dragged) return;
  const first = ev.target.closest("[data-first]"); if (first) { goTo(first.dataset.first); return; }
  const card = ev.target.closest("[data-id]"); if (card) openEvent(card.dataset.id);
});
$("track").addEventListener("focusin", ev => { const card = ev.target.closest("[data-id]"); if (card && card.matches(":focus-visible")) goTo(card.dataset.id); });
$("prev").addEventListener("click", () => step(-1));
$("next").addEventListener("click", () => step(1));
$("jump").addEventListener("change", ev => { if (ev.target.value) { goTo(ev.target.value); ev.target.value = ""; } });
document.addEventListener("keydown", ev => {
  if (ev.key === "Escape" && openId) { closePanel(); return; }
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName) || ev.altKey || ev.ctrlKey || ev.metaKey) return;
  if (ev.key === "/" && !openId) { ev.preventDefault(); $("q").focus(); return; }
  if (view !== "timeline" || openId) return;
  if (ev.key === "ArrowRight") { ev.preventDefault(); step(1); }
  else if (ev.key === "ArrowLeft") { ev.preventDefault(); step(-1); }
  else if (ev.key === "Home" && layout.list.length) { ev.preventDefault(); goTo(layout.list[0].id); }
  else if (ev.key === "End" && layout.list.length) { ev.preventDefault(); goTo(layout.list[layout.list.length - 1].id); }
});

/* ---------- overview strip ---------- */
function miniScale() {
  const W = $("mini").clientWidth || 1, list = layout.list;
  const total = $("track").offsetWidth || 1;
  return { W, total, list };
}
function drawMini() {
  const { W, total, list } = miniScale();
  let h = `<line x1="0" x2="${W}" y1="20" y2="20" stroke="var(--line)" stroke-width="2"/>`;
  list.forEach((e, i) => { h += `<circle cx="${layout.xs[i] / total * W}" cy="20" r="4" fill="${colorOf(e)}"/>`; });
  let lastEnd = -99;
  list.forEach((e, i) => {
    if (i && list[i - 1].eraId === e.eraId) return;
    const era = S.eraById[e.eraId], x = layout.xs[i] / total * W - 4;
    if (!era || x < lastEnd) return;
    const right = x > W - era.label.length * 6.5; // keep the last label inside the strip
    h += `<text x="${right ? W : Math.max(0, x)}" text-anchor="${right ? "end" : "start"}" y="48" font-size="12" fill="var(--mute)">${esc(era.label)}</text>`;
    lastEnd = x + era.label.length * 6.5 + 14;
  });
  h += `<rect id="win" y="6" height="28" rx="6" fill="none" stroke="var(--gold)" stroke-width="2"/>`;
  $("mini").innerHTML = h;
  moveMiniWindow();
}
function moveMiniWindow() {
  const win = $("win"); if (!win) return;
  const { W, total } = miniScale(), s = $("scroller");
  win.setAttribute("x", s.scrollLeft / total * W + 1);
  win.setAttribute("width", Math.max(8, Math.min(1, s.clientWidth / total) * W - 2));
}
$("mini").addEventListener("click", ev => {
  const r = $("mini").getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * $("track").offsetWidth;
  let best = -1;
  layout.xs.forEach((v, i) => { if (best < 0 || Math.abs(v - x) < Math.abs(layout.xs[best] - x)) best = i; });
  if (best >= 0) goTo(layout.list[best].id);
});

/* ---------- detail panel ---------- */
function drawPanel() {
  const e = S.byId[openId]; if (!e) return;
  const t = T(), era = S.eraById[e.eraId], m = e.media || {};
  const related = e.relatedEventIds.map(id => S.byId[id]).filter(o => o && shown(o)).sort((a, b) => a.sortKey - b.sortKey);
  const figure = m.imageUrl || m.caption || m.source ? `<figure>${m.imageUrl ? `<img src="${esc(m.imageUrl)}" alt="${esc(m.caption || e.title)}" onerror="this.remove()">` : ""}${m.caption || m.source ? `<figcaption>${esc(m.caption || "")}${m.source ? `${m.caption ? " · " : ""}${esc(t.source)}: ${esc(m.source)}` : ""}</figcaption>` : ""}</figure>` : "";
  const video = e.vid ? `<a class="thumb" href="${esc(e.link)}" target="_blank" rel="noopener" aria-label="${esc(t.watch)}"><img src="https://i.ytimg.com/vi/${e.vid}/hqdefault.jpg" alt=""></a>` : "";
  const playlist = e.categoryIds.map(c => S.catById[c].url).find(u => /^https:\/\/(www\.)?youtube\.com\//.test(u || ""));
  $("panelBody").innerHTML = `<div class="meta">${badges(e)}</div>
<h3 id="p-title">${esc(e.title)}</h3>
<div><strong>${esc(when(e))}</strong>${era ? ` · ${esc(era.label)}` : ""}</div>
${e.videoTitle && e.st !== "context" ? `<div><em>Video: ${esc(e.videoTitle)}</em></div>` : ""}${figure}${video}
<div class="actions">${e.link ? `<a class="btn" href="${esc(e.link)}" target="_blank" rel="noopener">▶ ${esc(t.watch)}</a>` : ""}${String(e.readMore || "").startsWith("https://www.britannica.com/") ? `<a class="btn ghost" href="${esc(e.readMore)}" target="_blank" rel="noopener">📖 ${esc(t.readMore)}</a>` : ""}${playlist ? `<a class="btn ghost" href="${esc(playlist)}" target="_blank" rel="noopener">${esc(t.playlist)}</a>` : ""}<button class="btn ghost" type="button" data-copy>${esc(t.copy)}</button></div>
${e.context || e.summary ? `<h4>${esc(t.context)}</h4><p>${esc(e.context || e.summary)}</p>` : ""}
${e.keyTakeaway ? `<div class="take"><strong>${esc(t.take)}</strong>${esc(e.keyTakeaway)}</div>` : ""}
${e.location ? `<h4>${esc(t.location)}</h4><div>📍 ${esc(e.location)}</div>${e.geo ? `<div class="actions"><button class="btn ghost" type="button" data-map="${esc(e.geo.id)}">${esc(t.showMap)}</button></div>` : ""}` : ""}
${e.tags.length ? `<h4>${esc(t.tags)}</h4><div class="tags">${e.tags.map(g => `<button type="button" data-tag="${esc(g)}">#${esc(g)}</button>`).join("")}</div>` : ""}
${related.length ? `<h4>${esc(t.related)}</h4><div class="links">${related.map(o => `<button class="lk" type="button" data-go="${esc(o.id)}" style="--c:${colorOf(o)}"><b>${esc(when(o))}</b>${esc(o.title)}</button>`).join("")}</div>` : ""}
${ADMIN && e.folder ? `<p>📁 ${esc(t.folder)}: ${esc(e.folder)}</p>` : ""}`;
}
function openEvent(id) {
  const e = S.byId[id]; if (!e || !shown(e)) return;
  if (!filt(e)) { F.era = ""; F.region = ""; F.status = "all"; F.words = []; $("q").value = ""; F.cat = ""; drawChrome(); drawTimeline(); }
  if (!openId) lastFocus = document.activeElement;
  openId = id; drawPanel();
  $("back").classList.add("on"); $("panel").classList.add("on"); $("panel").scrollTop = 0;
  $("close").focus({ preventScroll: true });
  history.replaceState(null, "", location.pathname + location.search + "#" + id);
  if (view === "timeline") goTo(id);
}
function closePanel() {
  openId = null;
  $("back").classList.remove("on"); $("panel").classList.remove("on");
  history.replaceState(null, "", location.pathname + location.search);
  if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
  else if (current) $("n-" + current)?.querySelector(".card").focus({ preventScroll: true });
}
$("back").addEventListener("click", closePanel);
$("close").addEventListener("click", closePanel);
$("panel").addEventListener("keydown", ev => {
  if (ev.key !== "Tab") return;
  const f = [...$("panel").querySelectorAll("button,a[href]")];
  if (ev.shiftKey && document.activeElement === f[0]) { ev.preventDefault(); f[f.length - 1].focus(); }
  else if (!ev.shiftKey && document.activeElement === f[f.length - 1]) { ev.preventDefault(); f[0].focus(); }
});
$("panelBody").addEventListener("click", ev => {
  const go = ev.target.closest("[data-go]"); if (go) { openEvent(go.dataset.go); return; }
  const tag = ev.target.closest("[data-tag]");
  if (tag) { closePanel(); $("q").value = tag.dataset.tag; F.words = nq(tag.dataset.tag).split(/\s+/); render(); return; }
  const map = ev.target.closest("[data-map]"); if (map) { closePanel(); window.WorldMap?.show(map.dataset.map); return; }
  const copy = ev.target.closest("[data-copy]");
  if (copy) {
    const url = location.href;
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => { copy.textContent = T().copied; }, () => prompt(T().copy, url));
  }
});
addEventListener("hashchange", () => { const id = decodeURIComponent(location.hash.slice(1)); if (id && S.byId[id]) openEvent(id); });

/* ---------- filters, view, language ---------- */
function render() {
  drawChrome();
  $("view-timeline").hidden = view !== "timeline";
  $("view-map").hidden = view !== "map";
  $("jump").hidden = view !== "timeline";
  if (view === "timeline") { drawTimeline(); if (current) goTo(current, "auto"); }
  else window.WorldMap?.draw();
}
$("tabs").addEventListener("click", ev => { const b = ev.target.closest("[data-v]"); if (b) { view = b.dataset.v; render(); } });
$("cats").addEventListener("click", ev => {
  const b = ev.target.closest("[data-c]"); if (!b) return;
  F.cat = b.dataset.c; current = null; render(); $("cats").querySelector(`[data-c="${F.cat}"]`)?.focus();
});
$("regions").addEventListener("click", ev => { const b = ev.target.closest("[data-r]"); if (b) { F.region = b.dataset.r; current = null; render(); $("regions").querySelector(`[data-r="${F.region}"]`)?.focus(); } });
$("status").addEventListener("click", ev => { const b = ev.target.closest("[data-s]"); if (b) { F.status = b.dataset.s; render(); } });
$("era").addEventListener("change", ev => { F.era = ev.target.value; current = null; render(); });
let qTimer;
$("q").addEventListener("input", ev => { clearTimeout(qTimer); qTimer = setTimeout(() => { F.words = nq(ev.target.value).split(/\s+/).filter(Boolean); render(); }, 150); });
$("lang").addEventListener("click", async () => {
  lang = lang === "es" ? "en" : "es";
  try { localStorage.setItem("tl-lang", lang); } catch (_) {}
  const u = new URL(location.href); u.searchParams.delete("lang"); history.replaceState(null, "", u);
  try { await load(); } catch (e) { showNotice("Error", e.message); return; }
  F.words = nq($("q").value).split(/\s+/).filter(Boolean);
  render();
});
let rTimer;
addEventListener("resize", () => { clearTimeout(rTimer); rTimer = setTimeout(() => { if (view === "timeline" && S.events.length) { drawTimeline(); if (current) goTo(current, "auto"); } }, 150); });

load().then(() => {
  render();
  const id = decodeURIComponent(location.hash.slice(1));
  if (id && S.byId[id]) openEvent(id);
}).catch(e => {
  console.error(e);
  $("toolbar").hidden = true; $("view-timeline").hidden = true; $("foot").hidden = true;
  $("title").textContent = "Timeline";
  showNotice("The timeline could not be loaded / No se pudo cargar la línea de tiempo", e instanceof LoadError ? e.message : esc(e.message));
});
