"use strict";
/* World map tab: event places (from data.json "geo") plus empires and migrations (layers.json, optional). */
window.WorldMap = (() => {
  const LF = { css: ["https://unpkg.com/leaflet@1.9.4/dist/leaflet.css", "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="],
               js: ["https://unpkg.com/leaflet@1.9.4/dist/leaflet.js", "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="] };
  const K = [[-1250, 0], [-600, .14], [0, .44], [700, .66], [1500, .84], [2030, 1]];
  const pos = y => { for (let i = 1; i < K.length; i++) if (y <= K[i][0]) { const [a, p] = K[i - 1], [b, q] = K[i]; return Math.max(0, p + (q - p) * (y - a) / (b - a)); } return 1; };
  const unpos = x => { for (let i = 1; i < K.length; i++) if (x <= K[i][1]) { const [a, p] = K[i - 1], [b, q] = K[i]; return a + (b - a) * (x - p) / (q - p); } return 2030; };
  const on = { events: true, empires: false, migrations: false };
  const markers = {}, terr = new Map();
  let TY = Infinity, play = null, map, gPins, gTerr, gMig, loading, LY, fitted = false;
  const tx = o => (o && (o[lang] || o.en)) || "";

  const leaflet = () => window.L ? Promise.resolve() : loading ||= new Promise((res, rej) => {
    const l = document.createElement("link"); Object.assign(l, { rel: "stylesheet", href: LF.css[0], integrity: LF.css[1], crossOrigin: "" }); document.head.appendChild(l);
    const s = document.createElement("script"); Object.assign(s, { src: LF.js[0], integrity: LF.js[1], crossOrigin: "", onload: res, onerror: () => { loading = null; rej(new Error("leaflet")); } }); document.head.appendChild(s);
  });
  const layers = fetch("./layers.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : null).then(d => { LY = d; }).catch(() => {});

  function popup(title, text) {
    const box = document.createElement("div"); box.className = "pop";
    const h = document.createElement("h5"); h.textContent = title; box.appendChild(h);
    if (text) { const p = document.createElement("div"); p.textContent = text; box.appendChild(p); }
    return box;
  }
  const label = () => !isFinite(TY) ? T().allTime : `${T().upTo} ${Math.max(1, Math.abs(Math.round(TY)))} ${TY < 0 ? T().bce : T().ce}`;
  function sync() { $("tlabel").textContent = label(); $("tplay").textContent = play ? T().pause : T().play; $("tslider").setAttribute("aria-valuetext", label()); }
  function stop() { clearTimeout(play); play = null; sync(); }
  function setYear(y) { TY = y; $("tslider").value = isFinite(y) ? Math.round(pos(y) * 1000) : 1000; refresh(); }

  const active = s => s.year <= TY && (s.until == null || TY < s.until);
  function drawLayers() {
    const act = [], mig = [], want = new Map();
    if (LY && on.empires && isFinite(TY)) for (const emp of LY.empires) {
      let cur = null;
      emp.stages.forEach((s, i) => { if (!active(s)) return; if (!cur || s.year >= cur.year) cur = s; for (const sh of s.shapes) want.set(`${emp.id}|${i}|${sh}`, { emp, s, sh }); });
      if (cur) act.push({ emp, cur });
    }
    for (const [k, l] of terr) if (!want.has(k)) { gTerr.removeLayer(l); terr.delete(k); }
    for (const [k, w] of want) if (!terr.has(k)) {
      const p = L.polygon(LY.shapes[w.sh], { color: w.emp.color, weight: 1.2, opacity: .7, fillColor: w.emp.color, fillOpacity: .28, className: "terr" });
      p.bindPopup(popup(tx(w.emp.name), tx(w.s.label))); p.addTo(gTerr); terr.set(k, p);
    }
    gMig.clearLayers();
    if (LY && on.migrations && isFinite(TY)) for (const m of LY.migrations) {
      if (TY < m.start || TY >= m.end + 100) continue;
      mig.push(m);
      const f = m.end <= m.start ? 1 : Math.min(1, (TY - m.start) / (m.end - m.start));
      for (const path of m.paths) {
        const pts = partial(path, f); if (pts.length < 2) continue;
        L.polyline(pts, { color: m.color, weight: 3, dashArray: "7 8" }).bindPopup(popup(tx(m.name), tx(m.description))).addTo(gMig);
        const a = pts[pts.length - 2], b = pts[pts.length - 1];
        const ang = -Math.atan2(b[0] - a[0], (b[1] - a[1]) * Math.cos(b[0] * Math.PI / 180)) * 180 / Math.PI;
        L.marker(b, { interactive: false, keyboard: false, icon: L.divIcon({ className: "", iconSize: [20, 20], iconAnchor: [10, 10], html: `<div class="arrow" style="transform:rotate(${ang.toFixed(0)}deg)">➤</div>` }) }).addTo(gMig);
      }
    }
    const box = $("legend");
    if (!on.empires && !on.migrations) box.innerHTML = "";
    else if (!isFinite(TY)) box.innerHTML = `<p>${esc(T().legendHint)}</p>`;
    else box.innerHTML = act.map(a => `<button type="button" class="lg" data-emp="${esc(a.emp.id)}" style="--c:${color(a.emp.color)}"><i></i><b>${esc(tx(a.emp.name))}</b><span>${esc(tx(a.cur.label))}</span></button>`).join("")
      + mig.map(m => `<span class="lg mg" style="--c:${color(m.color)}"><i></i><b>${esc(tx(m.name))}</b></span>`).join("");
  }
  function partial(path, f) {
    const d = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], (p[1] - path[i][1]) * Math.cos(path[i][0] * Math.PI / 180)));
    let need = d.reduce((a, b) => a + b, 0) * f;
    const pts = [path[0]];
    for (let i = 0; i < d.length; i++) {
      if (need >= d[i]) { pts.push(path[i + 1]); need -= d[i]; continue; }
      const k = need / d[i]; pts.push([path[i][0] + (path[i + 1][0] - path[i][0]) * k, path[i][1] + (path[i + 1][1] - path[i][1]) * k]); break;
    }
    return pts;
  }
  function drawPins() {
    gPins.clearLayers();
    const groups = {};
    if (on.events) for (const e of visible()) if (e.geo && e.sortKey <= TY) (groups[e.geo.id] ||= []).push(e);
    const all = [];
    for (const [id, es] of Object.entries(groups)) {
      es.sort((a, b) => a.sortKey - b.sortKey);
      const g = es[0].geo, done = es.some(e => e.st === "published" || e.st === "scheduled" || !e.st);
      const recent = !isFinite(TY) || es[es.length - 1].sortKey >= TY - 150;
      const m = L.marker([g.lat, g.lon], { title: es[0].location, icon: L.divIcon({ className: "", iconSize: [30, 30], html: `<div class="pin${recent ? "" : " old"}${done ? "" : " hollow"}" style="--c:${colorOf(es[0])}">${es.length}</div>` }) });
      const box = popup(es[0].location);
      for (const e of es) {
        const b = document.createElement("button"); b.type = "button"; b.style.setProperty("--c", colorOf(e));
        b.textContent = `${when(e)} · ${e.title}`; b.addEventListener("click", () => openEvent(e.id)); box.appendChild(b);
      }
      m.bindPopup(box, { maxWidth: 320 }).addTo(gPins); markers[id] = m; all.push([g.lat, g.lon]);
    }
    if (!fitted && all.length) { map.fitBounds(all, { padding: [30, 30], maxZoom: 5 }); fitted = true; }
  }
  function refresh() { sync(); if (map) { drawLayers(); drawPins(); } }

  async function draw() {
    $("layers").innerHTML = [["events", T().lEvents], ["empires", T().lEmpires], ["migrations", T().lMigr]].map(([k, l]) => `<button class="chip" type="button" data-l="${k}" aria-pressed="${on[k]}" style="--c:var(--gold)"><i></i>${esc(l)}</button>`).join("");
    $("disclaimer").textContent = T().disclaimer; $("tprev").setAttribute("aria-label", T().prev); $("tnext").setAttribute("aria-label", T().next);
    sync();
    try { await Promise.all([leaflet(), layers]); } catch (_) { $("disclaimer").textContent = T().mapErr; return; }
    if (!map) {
      map = L.map("wmap", { worldCopyJump: true, minZoom: 2, zoomSnap: .5 }).setView([36, 25], 4);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 12, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
      gTerr = L.layerGroup().addTo(map); gMig = L.layerGroup().addTo(map); gPins = L.layerGroup().addTo(map);
    }
    map.invalidateSize(); drawLayers(); drawPins();
  }
  async function show(placeId) {
    view = "map"; TY = Infinity; $("tslider").value = 1000; render(); await draw();
    const m = markers[placeId]; if (!m) return;
    $("view-map").scrollIntoView(); map.setView(m.getLatLng(), Math.max(map.getZoom(), 6)); m.openPopup();
  }
  function step(dir) {
    const ys = new Set(on.events ? visible().filter(e => e.geo).map(e => e.sortKey) : []);
    if (LY && on.empires) LY.empires.forEach(m => m.stages.forEach(s => { ys.add(s.year); if (s.until) ys.add(s.until); }));
    if (LY && on.migrations) LY.migrations.forEach(m => { ys.add(m.start); ys.add(m.end); });
    const kf = [...ys].sort((a, b) => a - b);
    const y = !isFinite(TY) ? (dir > 0 ? kf[0] : kf[kf.length - 1]) : dir > 0 ? kf.find(k => k > TY + .5) : kf.reverse().find(k => k < TY - .5);
    if (y === undefined) return false;
    setYear(y); return true;
  }
  function loop() { if (!step(1)) { stop(); return; } play = setTimeout(loop, 1200); sync(); }

  $("tslider").addEventListener("input", ev => { stop(); const v = +ev.target.value; TY = v >= 1000 ? Infinity : unpos(v / 1000); refresh(); });
  $("tprev").addEventListener("click", () => { stop(); step(-1); });
  $("tnext").addEventListener("click", () => { stop(); step(1); });
  $("tplay").addEventListener("click", () => { if (play) { stop(); return; } if (!isFinite(TY)) setYear(-1250); play = setTimeout(loop, 50); sync(); });
  $("layers").addEventListener("click", ev => {
    const b = ev.target.closest("[data-l]"); if (!b) return;
    const k = b.dataset.l; on[k] = !on[k]; b.setAttribute("aria-pressed", on[k]);
    if (k !== "events" && on[k] && !isFinite(TY)) setYear(750); else refresh();
  });
  $("legend").addEventListener("click", ev => {
    const b = ev.target.closest("[data-emp]"); if (!b || !map) return;
    const pts = [];
    for (const [k, l] of terr) if (k.startsWith(b.dataset.emp + "|")) pts.push(...l.getLatLngs()[0]);
    if (pts.length) map.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 6 });
  });
  return { draw, show };
})();
