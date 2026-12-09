// ---------- 1. Configuration ----------
const FIRE_URL = "https://services9.arcgis.com/RHVPKKiFTONKtxq3/ArcGIS/rest/services/USA_Wildfires_v1/FeatureServer/1";
const NAME_FIELD = "IncidentName";
const ACRES_FIELD = "GISAcres";
const API_KEY = "AAPTaifnmlyR3PiN9KxFnLAsc1g..iE2nhKCO6ndeyM4X_qCiMx5N9GMsLrVmBV_lb_W_7mzBaJ4PRATcMPxAFbxMyuK0n6rQMTj5L3wYwhlQW2XNcAXLUAsZ9H-vYAwoDxzyfobix5ZeoGndexY6-apXob3zBgzIskrIuv2AXW1yPEEY3IfLRzJRv5w0ymz4n3Z88u0IfSNavceO9PLaFno3FsRWl5EaBoENLyP4AwXGZfSWdWHKsRGHE8ErOoSgyxp3UNAyJtdGr-nER8k.AT1_DUubYqbr";
const HIGHLIGHT_WEIGHTS = [0.30, 0.22, 0.16, 0.11, 0.07]; // rank 1..5
const MIN_HIGHLIGHT_ACRES = 100;                          // below this, no highlight
const GACC_NAMES = {
  AICC: "Alaska", EACC: "Eastern", GBCC: "Great Basin", NRCC: "Northern Rockies",
  NWCC: "Northwest", ONCC: "Northern California", OSCC: "Southern California",
  RMCC: "Rocky Mountain", SACC: "Southern", SWCC: "Southwest",
};
const dateFmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
const INCIDENT_URL = "https://services9.arcgis.com/RHVPKKiFTONKtxq3/ArcGIS/rest/services/USA_Wildfires_v1/FeatureServer/0";
const STATE_NAMES = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California",
  CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia",
  FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
  IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana",
  ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada",
  NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon",
  PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota",
  TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia",
  WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming", PR: "Puerto Rico",
};

// ---------- 2. Load SDK modules ----------
const [esriConfig, FeatureLayer] = await $arcgis.import([
  "@arcgis/core/config.js",
  "@arcgis/core/layers/FeatureLayer.js",]);

esriConfig.apiKey = API_KEY;
esriConfig.request.useIdentity = false;     // never show a sign-in prompt
loadTopFires();                             // starts immediately, independent of the map

// ---------- 3. Set up the map ----------
const mapEl = document.querySelector("arcgis-map");
mapEl.basemap = "arcgis/topographic";       // set only after the key exists
await mapEl.viewOnReady();
const view = mapEl.view;

// ---------- 4. Add the wildfire layer ----------
const fires = new FeatureLayer({
  url: FIRE_URL,
  title: "Wildfire perimeters",
  outFields: ["*"],
  popupTemplate: { title: "{" + NAME_FIELD + "}", content: [{ type: "fields" }] },
    // colour the fires by size (acres)
    renderer: {
    type: "class-breaks",
    field: ACRES_FIELD,
    legendOptions: { title: "Fire size (acres)" },
    defaultLabel: "Size not reported",
    defaultSymbol: { type: "simple-fill", color: [150, 150, 150, 0.35],
                     outline: { color: [110, 110, 110], width: 1 } },
    classBreakInfos: [
      { minValue: 0, maxValue: 999.99, label: "Under 1,000",
        symbol: { type: "simple-fill", color: [245, 190, 50, 0.45], outline: { color: [245, 190, 50], width: 1 } } },
      { minValue: 1000, maxValue: 9999.99, label: "1,000 to 9,999",
        symbol: { type: "simple-fill", color: [245, 135, 40, 0.45], outline: { color: [245, 135, 40], width: 1 } } },
      { minValue: 10000, maxValue: 99999.99, label: "10,000 to 99,999",
        symbol: { type: "simple-fill", color: [225, 70, 40, 0.45], outline: { color: [225, 70, 40], width: 1 } } },
      { minValue: 100000, maxValue: 1e12, label: "100,000 or more",
        symbol: { type: "simple-fill", color: [160, 25, 35, 0.45], outline: { color: [160, 25, 35], width: 1 } } },
    ],
  },
});
mapEl.map.add(fires);

// ---------- 5. Sidebar (via REST API call without SDK) the REST API ---------- 
function highlightAlpha(rank, acres) {
  if (rank >= HIGHLIGHT_WEIGHTS.length || !acres || acres < MIN_HIGHLIGHT_ACRES) return 0;
  const sizeFactor = Math.min(1, Math.log10(acres) / 5);    // ~0.4 at 100 acres, 1 at 100k+
  return HIGHLIGHT_WEIGHTS[rank] * sizeFactor;
}

async function loadTopFires() {
  const status = document.getElementById("status");
  try {
    const params = new URLSearchParams({
      //where: "1=1", outFields: `${NAME_FIELD},${ACRES_FIELD},DateCurrent,GACC,IRWINID`,
      where: "1=1", outFields: "*" ,
      orderByFields: `${ACRES_FIELD} DESC`, resultRecordCount: "20",
      returnGeometry: "false", f: "json",
    });
    const res = await fetch(`${FIRE_URL}/query?${params}`);
    const data = await res.json();
    if (data.error) throw new Error(`${data.error.code}: ${data.error.message}`);
    console.log("Sample fire attributes:", data.features[0]?.attributes);

    const list = document.getElementById("fire-list");
    const detailTargets = [];
    list.innerHTML = "";
    
    data.features.forEach(({ attributes: a }, index) => {
      const acres = Number(a[ACRES_FIELD]) || 0;

      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "fire-item";

      const alpha = highlightAlpha(index, acres);
      if (alpha > 0) {
        btn.classList.add("hl");
        btn.style.setProperty("--hl", alpha.toFixed(3));
      }

      const rank = document.createElement("span");
      rank.className = "rank";
      rank.textContent = `#${index + 1}`;

      const body = document.createElement("span");
      body.className = "fire-body";
      const name = document.createElement("span");
      name.className = "fire-name";
      name.textContent = a[NAME_FIELD] || "Unnamed fire";
      const size = document.createElement("span");
      size.className = "fire-acres";
      size.textContent = `${Math.round(acres).toLocaleString()} acres`;
      body.append(name, size);
      // placeholders that get filled in from the incident-points layer
      const place = document.createElement("span");
      place.className = "fire-place";
      place.hidden = true;
      const incidentInfo = document.createElement("span");
      incidentInfo.className = "fire-meta";
      incidentInfo.hidden = true;
      body.append(place, incidentInfo);
      const id = normId(a.IRWINID);
      if (id) detailTargets.push({ id, place, incidentInfo });
      // each fire should show the last update date (if available) and how long ago that was
      if (a.DateCurrent) {
        const days = Math.max(0, Math.floor((Date.now() - a.DateCurrent) / 86400000));
        const ago = days === 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`;
        const updated = document.createElement("span");
        updated.className = "fire-meta";
        updated.textContent = `Updated ${dateFmt.format(new Date(a.DateCurrent))} (${ago})`;
        body.append(updated);
      }
      if (a.GACC) {
        const region = document.createElement("span");
        region.className = "fire-place";
        region.textContent = `${GACC_NAMES[a.GACC] || a.GACC} region`;
        body.append(region);
      }

      btn.append(rank, body);
      btn.addEventListener("click", async () => {
        const q = fires.createQuery();
        q.where = `${NAME_FIELD} = '${String(a[NAME_FIELD]).replace(/'/g, "''")}'`;
        q.returnGeometry = true;
        const { features } = await fires.queryFeatures(q);
        if (features.length) view.goTo(features[0].geometry.extent.expand(1.5));
      });

      li.appendChild(btn);
      list.appendChild(li);
    });

    enrichWithIncidentDetails(detailTargets);       // not awaited, so the list shows immediately
    status.textContent = `Top ${data.features.length} by acres burned`;
    document.getElementById("updated").textContent =
      "Loaded " + new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date());
  } catch (err) {
    status.textContent = `Error: ${err.message}`;
    console.error(err);
  }
}

// ---------- 6. Spatial query => click the map to find fires within 50miles ----------
view.on("click", async (event) => {
  const q = fires.createQuery();
  q.geometry = event.mapPoint;
  q.distance = 50;
  q.units = "miles";
  q.spatialRelationship = "intersects";
  const { features } = await fires.queryFeatures(q);
  view.openPopup({ title: `${features.length} fire(s) within 50 mi`, location: event.mapPoint });
});


// ---------- 7. Helper Functions ----------
function normId(v) {
  return String(v || "").replace(/[{}]/g, "").toUpperCase();
}

function formatLocation(county, poostate) {
  const code = String(poostate || "").replace(/^US-/, "");
  const state = STATE_NAMES[code] || code;
  const parts = [];
  if (county) {
    const hasWord = /county|parish|borough/i.test(county);
    const word = hasWord ? "" : code === "LA" ? "Parish" : code === "AK" ? "" : "County";
    parts.push(`${county} ${word}`.trim());
  }
  if (state) parts.push(state);
  return parts.join(", ");
}

async function enrichWithIncidentDetails(targets) {
  try {
    const ids = [...new Set(targets.map((t) => t.id))].filter((id) => /^[0-9A-F-]+$/.test(id));
    if (!ids.length) return;
    const params = new URLSearchParams({
      where: `UPPER(IrwinID) IN (${ids.map((id) => `'${id}'`).join(",")})`,
      outFields: "IrwinID,POOCounty,POOState,PercentContained,FireDiscoveryDateTime",
      returnGeometry: "false", f: "json",
    });
    const data = await (await fetch(`${INCIDENT_URL}/query?${params}`)).json();
    if (data.error) throw new Error(`${data.error.code}: ${data.error.message}`);

    const byId = new Map(data.features.map(({ attributes: a }) => [normId(a.IrwinID), a]));
    console.log(`Matched ${byId.size} of ${ids.length} fires to incident details`);

    targets.forEach(({ id, place, incidentInfo }) => {
      const info = byId.get(id);
      if (!info) {
        place.textContent = "Details unavailable";
        place.hidden = false;
        return;
      }
      const loc = formatLocation(info.POOCounty, info.POOState);
      if (loc) { place.textContent = loc; place.hidden = false; }
      const bits = [];
      if (info.PercentContained !== null && info.PercentContained !== undefined) {
        bits.push(`${Math.round(info.PercentContained)}% contained`);
      }
      if (info.FireDiscoveryDateTime) {
        bits.push(`Discovered ${dateFmt.format(new Date(info.FireDiscoveryDateTime))}`);
      }
      if (bits.length) { incidentInfo.textContent = bits.join(" · "); incidentInfo.hidden = false; }
    });
  } catch (err) {
    console.warn("Could not load incident details:", err);
  }
}