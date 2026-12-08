// Topic filters. The channel playlists "jud", "fil" and "per" come from events.json;
// the broad playlist "rom" is split here into topics, using each event's English tags
// (extras.json). An event can belong to several topics; the first two show on its card.
export const TOPICS = [
  ["greco-roman", "Greece & Rome", "Grecia y Roma", "#d9a54a"],
  ["religion", "Religions", "Religiones", "#b08cf0"],
  ["war", "Wars & revolutions", "Guerras y revoluciones", "#ee6f55"],
  ["politics", "Empires & politics", "Imperios y política", "#a9b4c6"],
  ["science", "Science & technology", "Ciencia y tecnología", "#4fc3f7"],
  ["art", "Art & culture", "Arte y cultura", "#f28cc8"],
  ["economy", "Economy & trade", "Economía y comercio", "#9ccc65"],
  ["society", "Society & rights", "Sociedad y derechos", "#ffd166"]
];

const BY_TAG = {
  "greco-roman": ["Rome", "Greece", "Alexander", "Hellenism", "Augustus", "Ptolemies", "Seleucids", "Constantine"],
  religion: ["religion", "Christianity", "Buddhism", "Hinduism", "Jainism", "Sikhism", "Church", "papacy", "Crusades", "Reformation", "monasteries", "persecution", "Gospels", "Paul", "council", "schism"],
  war: ["war", "revolution", "conquest", "independence", "civil war", "battle", "Cold War", "terrorism"],
  politics: ["politics", "empire", "empires", "dynasty", "tsars", "Habsburgs", "Habsburg", "diplomacy", "colonialism", "colonies", "government", "democracy", "power", "law", "nation", "states", "dictatorship"],
  science: ["science", "technology", "exploration", "writing", "printing", "electricity", "aviation", "internet", "mathematics", "nuclear", "space", "university", "knowledge", "books"],
  art: ["art", "culture", "architecture", "literature", "Renaissance", "ideas", "liberalism"],
  economy: ["economy", "trade", "industry", "crisis"],
  society: ["human rights", "rights", "women", "slavery", "migration", "migrations", "native peoples", "disaster", "plague", "pandemic", "ethics"]
};
const CLASSICAL_PLACES = new Set(["rome", "athens", "pella", "milan", "ravenna", "corinth", "pompeii"]);

// topics the tags do not express
const EXTRA = {
  "athenian-democracy": ["greco-roman"], "peloponnesian-war": ["greco-roman", "war"], "persepolis-burns": ["greco-roman", "war"],
  "vikings-lindisfarne": ["war"], "norman-conquest": ["war"], "fall-of-constantinople": ["war"], "french-revolution": ["war"]
};

export function topicsOf(event, tags) {
  const has = list => list.some(t => tags.includes(t));
  const out = [];
  if (event.playlist !== "rom") out.push(event.playlist);
  else if (has(["Islam", "Persia"])) out.push("per");
  if (has(["Jews", "Judaism", "Holocaust", "Judea"])) out.push("jud");
  if (event.playlist === "rom") {
    for (const [id] of TOPICS) if (has(BY_TAG[id]) || (id === "greco-roman" && event.year < 500 && CLASSICAL_PLACES.has(event.place))) out.push(id);
    out.push(...(EXTRA[event.id] || []));
    if (!out.length) out.push("politics");
  }
  return [...new Set(out)];
}
