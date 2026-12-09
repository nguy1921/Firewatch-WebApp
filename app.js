// ---------- 1. Configuration ----------
const FIRE_URL = "https://services9.arcgis.com/RHVPKKiFTONKtxq3/ArcGIS/rest/services/USA_Wildfires_v1/FeatureServer/1";
const NAME_FIELD = "IncidentName";
const ACRES_FIELD = "GISAcres";
const API_KEY = "AAPTaifnmlyR3PiN9KxFnLAsc1g..iE2nhKCO6ndeyM4X_qCiMx5N9GMsLrVmBV_lb_W_7mzBaJ4PRATcMPxAFbxMyuK0n6rQMTj5L3wYwhlQW2XNcAXLUAsZ9H-vYAwoDxzyfobix5ZeoGndexY6-apXob3zBgzIskrIuv2AXW1yPEEY3IfLRzJRv5w0ymz4n3Z88u0IfSNavceO9PLaFno3FsRWl5EaBoENLyP4AwXGZfSWdWHKsRGHE8ErOoSgyxp3UNAyJtdGr-nER8k.AT1_DUubYqbr";

// ---------- 2. Load SDK modules ----------
const [esriConfig, FeatureLayer] = await $arcgis.import([
  "@arcgis/core/config.js",
  "@arcgis/core/layers/FeatureLayer.js",]);

esriConfig.apiKey = API_KEY;
loadTopFires();   // starts immediately, independent of the map

// ---------- 3. Set up the map ----------
const mapEl = document.querySelector("arcgis-map");
mapEl.basemap = "arcgis/topographic";   // set only after the key exists
await mapEl.viewOnReady();
const view = mapEl.view;

// ---------- 4. Add the wildfire layer ----------
const fires = new FeatureLayer({
  url: FIRE_URL,
  outFields: ["*"],
  popupTemplate: { title: "{" + NAME_FIELD + "}", content: [{ type: "fields" }] },
  renderer: {
    type: "simple",
    symbol: { type: "simple-fill", color: [255, 80, 0, 0.45],
              outline: { color: [200, 40, 0], width: 1 } },
  },
});
mapEl.map.add(fires);

// ---------- 5. Sidebar (via REST API call without SDK) the REST API ---------- 
async function loadTopFires() {
  const status = document.getElementById("status");
  try {
    const params = new URLSearchParams({
      where: "1=1", outFields: `${NAME_FIELD},${ACRES_FIELD}`,
      orderByFields: `${ACRES_FIELD} DESC`, resultRecordCount: "20",
      returnGeometry: "false", f: "json",
    });
    const res = await fetch(`${FIRE_URL}/query?${params}`);
    const data = await res.json();
    if (data.error) throw new Error(`${data.error.code}: ${data.error.message}`);

    const list = document.getElementById("fire-list");
    list.innerHTML = "";
    data.features.forEach(({ attributes: a }) => {
      const li = document.createElement("li");
      li.textContent = `${a[NAME_FIELD]}: ${Math.round(a[ACRES_FIELD]).toLocaleString()} acres`;
      li.addEventListener("click", async () => {
        const q = fires.createQuery();
        q.where = `${NAME_FIELD} = '${String(a[NAME_FIELD]).replace(/'/g, "''")}'`;
        q.returnGeometry = true;
        const { features } = await fires.queryFeatures(q);
        if (features.length) view.goTo(features[0].geometry.extent.expand(1.5));
      });
      list.appendChild(li);
    });
    status.textContent = `${data.features.length} largest fires`;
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