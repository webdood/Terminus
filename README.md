# Terminus
Terminus was the ancient Roman god of boundaries, borders, and property markers. His name comes from the Latin word for "boundary stone" or "limit,"

## Planetary site explorer

This prototype uses Three.js to display a globe with zoomable Esri World Imagery tiles, illustrative site markers, and locally imported GeoJSON overlays. Drag to rotate, scroll to zoom, or select a hotspot to focus on it. The initial markers are examples, **not verified or detected projects**.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Run `npm run build` for a production build. A WebGL-capable browser and network access to Esri are required; check [Esri's terms](https://www.esri.com/en-us/legal/terms/full-master-agreement) for your use.

Use **Choose GeoJSON** to import a Feature or FeatureCollection in WGS84 longitude/latitude coordinates. Point features become hotspots; their optional `name` and `description` properties are shown in the list. Polygon and MultiPolygon rings, and LineString and MultiLineString features, appear as plan outlines. The file stays in the browser, replaces the previous import, and is limited to 5 MB, 50,000 plan coordinates and 100,000 projected outline points. Use the checkbox to hide plan outlines or clear the import to remove it.

### Limitations and future integration

The imagery is a third-party basemap with varying acquisition dates, not a live satellite feed. This is a spherical visualization, not elevation terrain, photorealistic 3D buildings, or a 3D Tiles renderer. It does not connect to Planet, task satellites, detect construction, or run GeoNeMo. Those capabilities require suitable provider agreements, credentials, ingestion/processing infrastructure, and a separately designed secure backend; do not put provider credentials in this browser app. Availability and freshness depend on the imagery provider and location.
