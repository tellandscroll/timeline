// Builds data.json (EN) and data.es.json (ES) from the channel's master list events.json.
// Usage: node tools/build-data.mjs [path/to/events.json]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { REGIONS, regionsOf } from "./regions.mjs";
import { TOPICS, topicsOf } from "./categories.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = process.argv[2] ? resolve(process.argv[2])
  : [join(root, "events.json"), join(root, "..", "web-linea-del-tiempo", "events.json")].find(existsSync);
const db = JSON.parse(readFileSync(src, "utf8"));
const extras = JSON.parse(readFileSync(join(root, "extras.json"), "utf8"));
// Britannica article of each event ("topic/Olmec"); events without a clear match have none
const links = JSON.parse(readFileSync(join(root, "links.json"), "utf8"));

const ERAS = [
  ["antiquity", -1250, -500, "#c8734f", "Antiquity", "Antigüedad"],
  ["classical", -500, 0, "#c9a23f", "Classical world", "Mundo clásico"],
  ["roman", 0, 500, "#9d7be0", "Roman Empire", "Imperio romano"],
  ["medieval", 500, 1500, "#4fae8f", "Middle Ages", "Edad Media"],
  ["modern", 1500, 1789, "#5b8fd9", "Early modern era", "Edad Moderna"],
  ["contemporary", 1789, 2030, "#d9667a", "Contemporary era", "Edad Contemporánea"]
];
const COLORS = { jud: "#7aa3ea", fil: "#e9808a", per: "#55c7b0" };
const date = (y, lang) => y < 0 ? `${-y} ${lang === "es" ? "a. C." : "BCE"}` : y < 600 ? `${y} ${lang === "es" ? "d. C." : "CE"}` : String(y);
const firstSentence = s => (s.match(/^.*?[.?!]["”]?(?=\s|$)/) || [s])[0];

for (const lang of ["en", "es"]) {
  const t = o => (o && (o[lang] || o.en)) || "";
  const events = db.events.map(e => {
    const x = extras[e.id] || {}, place = db.places?.[e.place], desc = t(e.description);
    const related = new Set(e.connections || []);
    for (const o of db.events) if ((o.connections || []).includes(e.id)) related.add(o.id);
    const era = ERAS.find(r => e.year >= r[1] && e.year < r[2]) || ERAS.at(-1);
    return {
      id: e.id, sortKey: e.year, displayDate: date(e.year, lang),
      endSortKey: x.end ?? null, displayEndDate: x.end != null ? date(x.end, lang) : null,
      isApproximate: !!e.approx, eraId: era[0], categoryIds: topicsOf(e, x.tags?.en || []), regionIds: regionsOf(e, place, x.tags?.en || []),
      title: t(e.title), location: place ? t(place.name) : "",
      summary: firstSentence(desc), context: desc, keyTakeaway: t(x.takeaway),
      relatedEventIds: [...related],
      readMore: links[e.id] ? "https://www.britannica.com/" + links[e.id] : "",
      media: { imageUrl: "", caption: "", source: "" },
      tags: x.tags?.[lang] || [],
      // channel extensions (optional)
      status: e.status, videoTitle: e.videoTitle || "", youtube: e.youtube || "", publishDate: e.publishDate || "",
      kind: e.kind || "", episode: e.episode ?? null, folder: e.folder || "",
      geo: place ? { id: e.place, lat: place.lat, lon: place.lon } : null
    };
  });
  const data = {
    meta: {
      title: lang === "es" ? "La historia, en paralelo" : "History, side by side",
      subtitle: lang === "es" ? "Recorré 3.000 años y mirá qué pasaba al mismo tiempo en el mundo" : "Travel 3,000 years and see what was happening around the world at the same time",
      defaultSort: "asc", lang,
      channelUrl: "https://www.youtube.com/@TellAndScroll"
    },
    eras: ERAS.map(([id, startYear, endYear, color, en, es]) => ({ id, label: lang === "es" ? es : en, startYear, endYear, color })),
    regions: REGIONS.map(([id, en, es]) => ({ id, label: lang === "es" ? es : en })),
    categories: [
      ...Object.entries(db.playlists).filter(([id]) => id !== "rom").map(([id, p]) => ({ id, label: t(p), badgeColor: COLORS[id] || "#e0b04f", url: p.url || "" })),
      ...TOPICS.map(([id, en, es, badgeColor]) => ({ id, label: lang === "es" ? es : en, badgeColor, url: "" }))
    ],
    events
  };
  const out = join(root, lang === "en" ? "data.json" : "data.es.json");
  writeFileSync(out, JSON.stringify(data, null, 1) + "\n");
  console.log("wrote", out, events.length, "events");
}
