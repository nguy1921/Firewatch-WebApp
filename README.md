# Wildfire-Watch
A static web app (plain HTML, CSS, and JavaScript, no build step) that shows live US wildfire perimeters on an ArcGIS map

What's included
- index.html: loads the ArcGIS Maps SDK for JavaScript 5.2 from the Esri CDN as a single module script and lays out the page with an <arcgis-map> web component plus search and legend components.
- app.js: configures the API key, adds the wildfire FeatureLayer, and implements the interactive features below.
- style.css: two-column layout (sidebar + map) that stacks on more narrow screens

Features
- Live wildfire perimeters from Esri's USA Current Wildfires feature service (USA_Wildfires_v1, perimeter layer), drawn on a topographic basemap with a popup listing each fire's attributes.
- Sidebar listing the 20 largest fires by acreage, built by calling the ArcGIS REST API directly (query endpoint, JSON response) with fetch, independent of the SDK. Clicking an item queries that fire's geometry and zooms the map to it.
- Click-to-query: clicking the map runs a spatial query for fires within 50 miles of the clicked point and reports the count in a popup.
- Address and place search via the Esri geocoding component, and a legend.
- Error handling for REST failures so the sidebar shows the real error message instead of hanging on "Loading...".

Implementation notes
- The sidebar request is started before the map finishes loading so a basemap or key problem cannot block the data list.
- The basemap is assigned in JavaScript after the API key is set, since
  the map element would otherwise request its basemap before the key exists.
- No build step or dependencies: the site is plain HTML, CSS, and JavaScript modules and can be served from GitHub Pages as-is.

Security
- The ArcGIS API key is restricted by HTTP referrer to this project's local dev and GitHub Pages origins, and limited to the Basemaps and Geocoding privileges. Keys in client-side code are visible by design, so protected via restrictions.

Next steps
- Style perimeters by acreage, add size/date filters