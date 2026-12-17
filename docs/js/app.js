const $ = (id) => document.getElementById(id);
const state = {
  participantId: crypto.randomUUID(),   // zufällige ID, keine personenbezogenen Daten
  mobility: "", segments: [], index: 0, pins: 0, pendingLatLng: null
};

// ---------- Hilfsfunktionen ----------

function scrollToTop() { window.scrollTo(0, 0); }


function focusHeading(sectionId) {
  const h = document.querySelector(`#${sectionId} h2`);
  if (h) h.focus({ preventScroll: true });
}

function makeMap(el) {
  const map = L.map(el).setView(CONFIG.center, CONFIG.zoom);
  L.tileLayer(CONFIG.tiles, { attribution: CONFIG.attribution, maxZoom: 19 }).addTo(map);
  return map;
}
function show(id) {
  scrollToTop();
  ["step-consent", "step-rate", "step-map", "step-compare", "step-done"].forEach(s => $(s).hidden = s !== id);
  focusHeading(id);
}
function fillReasons(container) {
  const wrap = document.createElement("div");
  wrap.className = "chips";
  CONFIG.reasons.forEach(([key, label, icon]) => {
    const l = document.createElement("label");
    l.className = "chip";
    const input = document.createElement("input");
    input.type = "checkbox"; input.value = key;
    const span = document.createElement("span");
    if (icon) {
      const i = document.createElement("i");
      i.setAttribute("aria-hidden", "true");
      i.textContent = icon;
      span.appendChild(i);
    }
    span.appendChild(document.createTextNode(label));
    l.append(input, span);
    wrap.appendChild(l);
  });
  container.appendChild(wrap);
}
function checkedValues(container) {
  return [...container.querySelectorAll("input:checked")].map(i => i.value);
}

function shorten(text, max = 120) {
  return text.length > max ? text.slice(0, max).trimEnd() + "…" : text;
}

function makePinPopup(rating, reasons, text) {
  const labels = Object.fromEntries(CONFIG.reasons);   // Schlüssel -> angezeigter Text
  const box = document.createElement("div");

  const p1 = document.createElement("p");
  p1.textContent = `Bewertung: ${rating} von 5`;
  box.appendChild(p1);

  if (reasons.length) {
    const p2 = document.createElement("p");
    p2.textContent = "Gründe: " + reasons.map(k => labels[k] || k).join(", ");
    box.appendChild(p2);
  }
  if (text) {
    const p3 = document.createElement("p");
    p3.textContent = "Anmerkung: " + shorten(text);
    box.appendChild(p3);
  }
  return box;
}

const pinIcon = L.divIcon({
  className: "pin-icon",
  html: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="42" viewBox="0 0 32 42" aria-hidden="true">
    <path d="M16 1C7.7 1 1 7.7 1 16c0 11 15 25 15 25s15-14 15-25C31 7.7 24.3 1 16 1z"
      style="fill:var(--accent);stroke:#fff;stroke-width:2"/>
    <circle cx="16" cy="16" r="6" style="fill:var(--highlight)"/></svg>`,
  iconSize: [32, 42], iconAnchor: [16, 42], popupAnchor: [0, -38]
});

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
async function save(record) {
  try { await Storage.saveRecord({ participant_id: state.participantId, mobility: state.mobility,
        timestamp: new Date().toISOString(), ...record }); return true; }
  catch (e) { alert("Speichern hat nicht geklappt. Bitte versuche es erneut."); console.error(e); return false; }
}


// ---------- Einwilligung ----------
$("consent-check").addEventListener("change", e => $("btn-start").disabled = !e.target.checked);
$("btn-start").addEventListener("click", async () => {
  state.mobility = $("mobility").value;
  const data = await (await fetch(CONFIG.segmentsUrl)).json();
  state.segments = shuffle(data.features).slice(0, CONFIG.maxSegments);   // zufällige Reihenfolge
  show("step-rate");
  initRating();
  showSegment();
});

// ---------- Schritt 1: Straßen bewerten ----------
let rateMap, rateLayer;
function initRating() {
  rateMap = makeMap("rate-map");
  fillReasons(document.querySelector("#step-rate .reasons"));
}
document.querySelectorAll("input[name=known]").forEach(r =>
  r.addEventListener("change", () => {
    const known = document.querySelector("input[name=known]:checked");
    $("rate-details").hidden = !known || known.value === "no";
  })
);




function showSegment() {
  scrollToTop();
  const f = state.segments[state.index];
  $("progress").textContent = `Straße ${state.index + 1} von ${state.segments.length}`;
  $("seg-name").textContent = f.properties.name || "";
  if (rateLayer) rateLayer.remove();
  rateLayer = L.geoJSON(f, { style: { color: "#3E008A", weight: 6 } }).addTo(rateMap);
  rateMap.fitBounds(rateLayer.getBounds(), { maxZoom: 18, padding: [30, 30] });

  const img = f.properties.image;
  $("seg-figure").hidden = !img;
  if (img) { $("seg-image").src = img; $("seg-credit").textContent = f.properties.credit || ""; }

  document.querySelectorAll("input[name=rating]").forEach(r => r.checked = false);
  document.querySelectorAll("#step-rate .reasons input").forEach(c => c.checked = false);
  document.querySelectorAll("input[name=known]").forEach(r => r.checked = false);
  document.querySelector("#step-rate h2").textContent = `Teil 1: Straße ${state.index + 1} von ${state.segments.length} bewerten`;
  $("rate-details").hidden = true;
  $("rate-comment").value = "";
  $("btn-next").textContent = state.index === state.segments.length - 1 ? "Weiter zur Karte" : "Weiter";
  focusHeading("step-rate");
}
$("btn-next").addEventListener("click", async () => {
  const known = document.querySelector("input[name=known]:checked");
  if (!known) { alert("Bitte beantworte zuerst, ob du die Straße kennst."); return; }
  const f = state.segments[state.index];
  let record;

  if (known.value === "no") {
    record = { type: "segment_rating", segment_id: f.properties.id, known: false, order: state.index };
  } else {
    const rating = document.querySelector("input[name=rating]:checked");
    if (!rating) { alert("Bitte wähle eine Bewertung von 1 bis 5."); return; }
    record = {
      type: "segment_rating", segment_id: f.properties.id, known: true,
      rating: Number(rating.value),
      reasons: checkedValues(document.querySelector("#step-rate .reasons")),
      comment: $("rate-comment").value.trim(), order: state.index
    };
  }

  const ok = await save(record);
  if (!ok) return;
  state.index++;
  if (state.index < state.segments.length) showSegment();
  else { show("step-map"); initFreeMap(); }
});


// ---------- Schritt 2: freies Mapping ----------
let freeMap, tempMarker;
function initFreeMap() {
  $("progress").textContent = "";
  if (window.matchMedia("(max-width: 48rem)").matches) $("map-help").open = false;  freeMap = makeMap("free-map");
  fillReasons(document.querySelector("#pin-form .reasons"));
  freeMap.on("click", e => { clearSearchPreview(); openPinForm(e.latlng); });
}
function openPinForm(latlng) {
  state.pendingLatLng = latlng;
  if (tempMarker) tempMarker.remove();
  tempMarker = L.marker(latlng, { icon: pinIcon }).addTo(freeMap);
  $("pin-dialog").showModal();
}
$("btn-center-pin").addEventListener("click", () => openPinForm(freeMap.getCenter()));

// ---------- Adresssuche ----------
async function searchAddress(query) {
  const params = new URLSearchParams({
    q: query, format: "jsonv2", limit: 5, countrycodes: "at",
    viewbox: CONFIG.searchViewbox, bounded: 1, "accept-language": "de"
  });
  const res = await fetch("https://nominatim.openstreetmap.org/search?" + params);
  if (!res.ok) throw new Error("Suche fehlgeschlagen: " + res.status);
  return res.json();
}

let searchMarker = null, searchLatLng = null;

function clearSearchPreview() {
  if (searchMarker) { searchMarker.remove(); searchMarker = null; }
  searchLatLng = null;
  $("search-confirm").hidden = true;
}

$("search-yes").addEventListener("click", () => {
  const latlng = searchLatLng;
  clearSearchPreview();
  openPinForm(latlng);
});
$("search-no").addEventListener("click", clearSearchPreview);


$("search-form").addEventListener("submit", async e => {
  e.preventDefault();
  const query = $("search-input").value.trim();
  const list = $("search-results");
  if (!query) return;
  list.textContent = "Suche läuft …";
  try {
    const results = await searchAddress(query);
    list.textContent = "";
    if (results.length === 0) { list.textContent = "Keine Treffer. Versuche eine andere Schreibweise."; return; }
    results.forEach(r => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = r.display_name;       // textContent statt innerHTML: kein Einschleusen von Code
      btn.addEventListener("click", () => {
        clearSearchPreview();
        searchLatLng = L.latLng(Number(r.lat), Number(r.lon));
        list.textContent = "";
        freeMap.setView(searchLatLng, 18);
        searchMarker = L.marker(searchLatLng, { icon: pinIcon }).addTo(freeMap);
        $("search-confirm-text").textContent = `Möchtest du einen Pin an diese Adresse setzen? ${r.display_name}`;
        $("search-confirm").hidden = false;
        $("search-yes").focus();
      });
      li.appendChild(btn);
      list.appendChild(li);
    });
  } catch (err) {
    console.error(err);
    list.textContent = "Die Suche hat nicht geklappt. Du kannst den Punkt auch direkt auf der Karte setzen.";
  }
});


$("pin-cancel").addEventListener("click", () => $("pin-dialog").close());

// Wird bei Abbrechen, Escape und nach dem Speichern ausgelöst
$("pin-dialog").addEventListener("close", () => {
  if (tempMarker) { tempMarker.remove(); tempMarker = null; }
});

$("pin-form").addEventListener("submit", async e => {
  e.preventDefault();
  const pinRating = document.querySelector("input[name=pin-rating]:checked");
  if (!pinRating) { alert("Bitte wähle eine Bewertung von 1 bis 5."); return; }

  const reasons = checkedValues(document.querySelector("#pin-form .reasons"));
  const text = $("pin-text").value.trim();

  const ok = await save({
    type: "pin", lat: state.pendingLatLng.lat, lng: state.pendingLatLng.lng,
    rating: Number(pinRating.value), reasons, text
  });
  if (!ok) return;

  tempMarker.bindPopup(makePinPopup(pinRating.value, reasons, text), { maxWidth: 280 });
  tempMarker = null;                 // VOR close(), damit der Marker bleibt
  state.pins++;
  $("pin-count").textContent = `${state.pins} Punkt(e) gespeichert.`;
  $("pin-form").reset();
  $("pin-dialog").close();
});


$("btn-finish").addEventListener("click", startCompare);




// ---------- Schritt 3: Bildpaare vergleichen ----------
const pairState = { pairs: [], index: 0, shown: null, shownAt: 0 };

function setCompareEnabled(enabled) {
  document.querySelectorAll("input[name=compare-choice]").forEach(r => r.disabled = !enabled);
  $("btn-compare-next").disabled = !enabled;
}

function loadImg(el, src) {
  return new Promise(resolve => { el.onload = el.onerror = resolve; el.src = src; });
}

async function startCompare() {
  try {
    const data = await (await fetch(CONFIG.pairsUrl, { cache: "no-store" })).json();
    const base = shuffle(data.pairs);
    let pairs = base.slice();
    if (CONFIG.repeatPairsForTest && base.length > 0) {
      while (pairs.length < CONFIG.maxPairs) pairs = pairs.concat(base);   // Testmodus
    }
    pairState.pairs = pairs.slice(0, CONFIG.maxPairs);
  } catch (e) { console.error(e); alert("Die Bildpaare konnten nicht geladen werden."); return; }
  if (pairState.pairs.length === 0) { show("step-done"); return; }
  pairState.index = 0;
  show("step-compare");
  showPair();
}

async function showPair() {
  scrollToTop();
  const p = pairState.pairs[pairState.index];
  setCompareEnabled(false);                           // erst bedienbar, wenn beide Bilder geladen sind
  document.querySelectorAll("input[name=compare-choice]").forEach(r => r.checked = false);
  document.querySelector("#step-compare h2").textContent = `Teil 3: Bildpaar ${pairState.index + 1} von ${pairState.pairs.length} vergleichen`;
  $("btn-compare-next").textContent = pairState.index === pairState.pairs.length - 1 ? "Abschließen" : "Weiter";

  const swapped = Math.random() < 0.5;                // Seite zufällig tauschen
  const first = swapped ? p.right : p.left;
  const second = swapped ? p.left : p.right;
  pairState.shown = { first, second };
  $("credit-1").textContent = first.credit || "";
  $("credit-2").textContent = second.credit || "";

  await Promise.all([loadImg($("img-1"), first.image), loadImg($("img-2"), second.image)]);
  pairState.shownAt = performance.now();
  setCompareEnabled(true);
  focusHeading("step-compare");
}

$("btn-compare-next").addEventListener("click", async () => {
  const selected = document.querySelector("input[name=compare-choice]:checked");
  if (!selected) { alert("Bitte wähle Bild 1, Bild 2 oder „Gleich“."); return; }

  const choice = selected.value;                      // "first" | "second" | "equal"
  const { first, second } = pairState.shown;
  const p = pairState.pairs[pairState.index];
  setCompareEnabled(false);                           // verhindert Doppelklicks

  const ok = await save({
    type: "pair_comparison", pair_id: p.id, order: pairState.index,
    first_id: first.id, second_id: second.id,         // so wurde es angezeigt
    choice,
    winner_id: choice === "equal" ? null : (choice === "first" ? first.id : second.id),
    duration_ms: Math.round(performance.now() - pairState.shownAt)
  });
  if (!ok) { setCompareEnabled(true); return; }

  pairState.index++;
  if (pairState.index < pairState.pairs.length) showPair();
  else { $("progress").textContent = ""; show("step-done"); }
});