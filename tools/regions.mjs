// Region of each event, used by the region filter.
// By default it comes from the coordinates of the event's place; events that belong
// to more than one region are listed in OVERRIDES.
export const REGIONS = [
  ["europe", "Europe", "Europa"],
  ["russia", "Russia", "Rusia"],
  ["middle-east", "Middle East", "Medio Oriente"],
  ["asia", "Asia", "Asia"],
  ["india", "India", "India"],
  ["china", "China", "China"],
  ["japan", "Japan", "Japón"],
  ["africa", "Africa", "África"],
  ["americas", "Americas", "América"],
  ["argentina", "Argentina", "Argentina"]
];

// Country filters, on top of the region: by English tag or by the place of the event.
const COUNTRIES = {
  russia: { tags: ["Russia", "Soviet Union"], places: ["moscow", "petersburg", "novgorod"] },
  india: { tags: ["India"], places: ["delhi", "agra", "pataliputra", "sarnath", "plassey", "meerut", "dandi", "calicut"] },
  china: { tags: ["China"], places: ["qufu", "anyang", "xianyang", "changan", "luoyang", "kaifeng", "nanjing", "guangzhou", "shenzhen", "beijing", "wuhan"] },
  japan: { tags: ["Japan"], places: ["tokyo", "hiroshima", "kyoto", "nara"] },
  argentina: { tags: ["Argentina"], places: ["buenosaires", "tucuman", "mendoza"] }
};
const AFRICAN_PLACES = new Set(["alexandria", "elephantine", "hippo", "elmina", "pretoria",
  "carthage", "tunis", "algiers", "marrakesh", "tangier", "cairo", "suez", "aksum", "lalibela", "adwa", "addis", "kilwa"]);

function fromPlace(id, p) {
  if (!p) return null;
  if (AFRICAN_PLACES.has(id) || (p.lat < 22 && p.lon > -20 && p.lon < 34)) return "africa";
  if (p.lon < -25) return "americas";
  if (p.lon >= 63) return "asia";
  if (p.lat > 12 && p.lat < 40.9 && p.lon > 26.5) return "middle-east";
  return "europe";
}

const EU = "europe", ME = "middle-east", AS = "asia", AF = "africa", AM = "americas";
const OVERRIDES = {
  "womens-vote": [], // New Zealand: Oceania has no filter of its own
  "columbus-1492": [AM, EU], "tordesillas": [EU, AM], "magellan-elcano": [EU, AM, AS], "vasco-da-gama": [AS, EU, AF],
  "cabral-brazil": [AM, EU], "atlantic-slave-trade": [AF, AM], "berlin-conference": [AF, EU], "marco-polo": [EU, AS],
  "silk-road": [AS, ME], "genghis-khan": [AS], "mongols-sack-baghdad": [ME, AS], "arab-conquests": [ME, AF],
  "conquest-of-iberia": [EU, AF], "alexander-successors": [ME, AF], "pax-romana": [EU, ME, AF],
  "crusaders-take-jerusalem": [ME, EU], "clermont-crusade": [EU, ME], "fall-of-constantinople": [EU, ME],
  "siege-of-vienna-1529": [EU, ME], "siege-of-vienna-1683": [EU, ME], "lepanto": [EU, ME], "ottoman-refuge": [EU, ME],
  "jews-ottoman-arab-world": [ME, AF], "exodus-arab-countries": [ME, AF], "expulsion-1492": [EU],
  "world-war-one": [EU, ME], "world-war-two": [EU, AS, AF], "balfour-declaration": [ME, EU],
  "cold-war": [EU, AM, AS], "crash-1929": [AM, EU], "financial-crisis-2008": [AM, EU], "covid-pandemic": [AS, EU, AM, AF, ME],
  "spanish-american-war": [AM, EU, AS], "louisiana-purchase": [AM], "plassey": [AS], "opium-war": [AS],
  "latin-american-independence": [AM], "haitian-revolution": [AM], "falklands-war": [AM, EU],
  "punic-wars": [AF, EU], "cleopatra": [AF, EU], "hijra-to-abyssinia": [AF, ME], "cairo-founded": [AF, ME],
  "almoravids": [AF, EU], "ibn-battuta": [AF, ME, AS], "suez-canal": [AF, ME], "suez-crisis": [AF, ME],
  "italy-invades-ethiopia": [AF, EU], "arab-spring": [AF, ME],
  "portuguese-reach-japan": [AS, EU], "perry-expedition": [AS, AM], "russo-japanese-war": [AS, EU], "pearl-harbor": [AS, AM],
  "conquest-of-siberia": [AS, EU], "alaska-sale": [AM, EU], "trans-siberian": [EU, AS], "sputnik": [EU, AS], "gagarin": [EU, AS],
  "soviet-afghan-war": [AS, EU],
  "east-india-company": [EU, AS],
  "macau-portuguese": [AS, EU], "qianlong-macartney": [AS, EU], "hong-kong-handover": [AS, EU], "nixon-in-china": [AS, AM]
};

export function regionsOf(event, place, tags = []) {
  const r = fromPlace(event.place, place);
  const out = [...(OVERRIDES[event.id] || (r ? [r] : []))];
  for (const [id, c] of Object.entries(COUNTRIES)) if (c.tags.some(t => tags.includes(t)) || c.places.includes(event.place)) out.push(id);
  return out;
}
