# Terminus
Terminus was the ancient Roman god of boundaries, borders, and property markers. His name comes from the Latin word for "boundary stone" or "limit,"

Short term goal of this repo:

Derive an overlay map of the entire planet with "incoming datacenter" hotspots that can be zoomed into and then have texture maps of actual landscape/exisitng infrastructure layer displayed plus possibly a proposed/plan overlay using this tech. Ideally we will be able to peer down from a satellite in quite near-real-time to get updates.  Using NVIDIA GeoNeMo ecosystem supplemented with Planet Labs imagery.

Here are some notes (to be cleaned up later)

Yes—this is completely achievable, and Planet Labs is already integrated directly into the NVIDIA GeoNeMo ecosystem. In fact, Planet Labs announced they are adopting GeoNeMo on the ground for embedding generation and on-the-fly super-resolution, while running NVIDIA Jetson modules directly aboard their Pelican satellites for real-time orbital processing.
Connecting Planet Labs, GeoNeMo, and a Three.js planetary engine lets you build a "tip-and-cue" architecture: low-cost global scanning to find construction hotspots, paired with high-resolution zoomable 3D textures and CAD/GIS overlays for developers.

1. The Planetary 3D & Texture Stack (Three.js)

Standard Three.js struggles with planetary-scale floating-point precision and streaming terabytes of imagery on its own. To get smooth global-to-street-level zooming with draped textures, pair Three.js with an OGC 3D Tiles engine:
• Planetary Tile Engine (3DTilesRendererJS): Originally built by NASA JPL for Three.js, 3DTilesRendererJS handles ellipsoidal Earth math, level-of-detail (LOD) streaming, and alternate tile texture overlays. (Alternatively, CesiumJS or deck.gl Tile3DLayer offer native 3D Tiles and terrain-draping out of the box if you don't strictly need raw Three.js scene graphs).
• Base Terrain & Context Layer: Stream global 3D terrain and photorealistic buildings (via Google Photorealistic 3D Tiles or Cesium World Terrain) as your base mesh, then project custom imagery textures onto the terrain surface.
• Proposed / Plan Overlays: Export proposed site layouts, substation footprints, and housing zoning polygons from GeoNeMo (cuGeo) as GeoJSON or glTF/OpenUSD 3D models. You can toggle these as translucent 3D extrusions or draped ground textures over the live satellite feed.

2. The "Tip-and-Cue" Satellite Pipeline (Planet + GeoNeMo)

To keep costs manageable while achieving near-real-time updates, use a two-tier satellite workflow powered by Planet Labs APIs and GeoNeMo:
1. Global Daily Scan ("Tip"):
	• Data Feed: Use Planet's PlanetScope (SuperDove) daily 3-meter 8-band imagery via the Planet Subscriptions API (or free Sentinel-1 radar to see through clouds).
	• GeoNeMo Processing: Ingest daily strips into GeoNeMo (cuVS + Little Engine) to flag sudden ground-clearing anomalies, concrete pours, and substation builds. Push those coordinates as glowing 3D hotspot pins onto your Three.js globe.
2. High-Resolution Zoom & Texture Update ("Cue"):
	• Data Feed: When a user zooms into a hotspot—or when GeoNeMo flags a high-confidence data center build—trigger the Planet Tasking API to task a Pelican satellite (30–50 cm resolution, rapid revisit, onboard Jetson edge compute).
	• Texture Mapping: GeoNeMo's cuGeo ortho-rectifies the new Pelican capture and serves it as an XYZ/TMS raster tile layer (ortho_visual or ortho_pansharpened), immediately updating the ground texture map underneath your Three.js camera.

3. Understanding "Near-Real-Time" Reality

• True Live Video vs. Rapid Revisit: Commercial Earth-observation satellites are in low Earth orbit moving at ~7.5 km/s, so they don't hover like a live webcam. However, Planet's Pelican fleet is specifically engineered for low-latency tasking and rapid revisit—delivering fresh 30 cm imagery within hours of an orbital pass (and running onboard Jetson inference in orbit to alert you even faster).
• Leverage Your Connections: Since you know Steve Jurvetson (a longtime Planet board member and early investor), getting an introduction to Planet's developer relations or strategic partnerships team could help you secure sandbox/evaluation API credits for PlanetScope Basemaps and Pelican Tasking, bypassing standard enterprise minimums while you build your prototype.
To help you architect the first working slice of this app, let me know:
• Whether you want to build the Three.js + 3DTilesRendererJS globe frontend first or the GeoNeMo hotspot ingestion backend
• If you have a specific target region (e.g., Northern Virginia, Phoenix, Texas, or global) to test initial hotspot detection and overlay rendering
