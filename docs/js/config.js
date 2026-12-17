// Zentrale Einstellungen. Hier wird später das Backend umgestellt.
const CONFIG = {
  center: [47.0707, 15.4395],          // Graz
  zoom: 14,
  searchViewbox: "15.30,47.17,15.55,46.97",
  // Kachel-Server und Quellenangabe prüfen (basemap.at-Nutzungsbedingungen)!
  tiles: "https://mapsneu.wien.gv.at/basemap/geolandbasemap/normal/google3857/{z}/{y}/{x}.png",
  attribution: "Grundkarte: basemap.at, Daten: OpenStreetMap-Mitwirkende",
  segmentsUrl: "data/segments.geojson",
  maxSegments: 20,                      // wie viele Straßen pro Person
  backend: "local",                     // "local" (nur Test) | "supabase"
  supabase: { url: "", anonKey: "", table: "responses" },
  reasons: [
    ["surface", "Oberfläche / Belag"], ["barriers", "(Nicht-)Vorhandensein von Barrieren (Kanten, Hindernisse, ...)"],
    ["slope", "Steigung"], ["width", "Gehwegbreite"], ["traffic", "Verkehrsaufkommen und Geschwindigkeit"], 
    ["people", "viel/wenig los"], ["greenery", "Begrünung/Schatten"], ["safety", "Sicherheitsgefühl"], 
    ["sensory", "Reize/Lärm"], ["construction", "Baustellen"], ["other", "Sonstiges"]
  ],
  pairsUrl: "data/pairs.json",
  maxPairs: 5,                          // wie viele Bildpaare pro Person
  repeatPairsForTest: true,             // Testmodus: vorhandene Paare wiederholen, bis maxPairs erreicht ist
};

