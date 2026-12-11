import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';

const RADIUS = 100;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const examples = [
  { name: 'Northern Virginia', coordinates: [-77.49, 39.04], description: 'Illustrative location · not a verified project' },
  { name: 'Phoenix, Arizona', coordinates: [-112.07, 33.45], description: 'Illustrative location · not a verified project' },
  { name: 'Central Texas', coordinates: [-97.74, 30.27], description: 'Illustrative location · not a verified project' },
];

const container = document.querySelector('#globe');
const list = document.querySelector('#hotspot-list');
const fileInput = document.querySelector('#file-input');
const fileStatus = document.querySelector('#file-status');
const clearButton = document.querySelector('#clear-overlay');
const viewStatus = document.querySelector('#view-status');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.001, 2000);
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enablePan = false;
controls.enableDamping = true;
controls.minDistance = RADIUS + 0.02;
controls.maxDistance = 400;
camera.position.set(-180, 130, -220);
controls.update();

scene.add(new THREE.Mesh(
  new THREE.SphereGeometry(RADIUS - 0.5, 64, 32),
  new THREE.MeshBasicMaterial({ color: 0x254751 }),
));

const baseTiles = new THREE.Group();
const detailTiles = new THREE.Group();
const markers = new THREE.Group();
const plans = new THREE.Group();
scene.add(baseTiles, detailTiles, markers, plans);
const textureLoader = new THREE.TextureLoader();
textureLoader.setCrossOrigin('anonymous');
let detailKey = '';
let generation = 0;
let imported = [];
let planFeatures = [];
let tileTimer;

function position(lon, lat, radius = RADIUS) {
  const phi = THREE.MathUtils.degToRad(lat);
  const theta = THREE.MathUtils.degToRad(lon);
  return new THREE.Vector3(
    radius * Math.cos(phi) * Math.sin(theta),
    radius * Math.sin(phi),
    radius * Math.cos(phi) * Math.cos(theta),
  );
}

function tileLatitude(y, n) {
  return THREE.MathUtils.radToDeg(Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))));
}

function tileGeometry(x, y, z, radius) {
  const n = 2 ** z;
  const segments = 16;
  const vertices = [];
  const uvs = [];
  const indices = [];
  for (let row = 0; row <= segments; row++) {
    for (let col = 0; col <= segments; col++) {
      const lon = ((x + col / segments) / n) * 360 - 180;
      const lat = tileLatitude(y + row / segments, n);
      vertices.push(...position(lon, lat, radius).toArray());
      uvs.push(col / segments, 1 - row / segments);
      if (row < segments && col < segments) {
        const a = row * (segments + 1) + col;
        const b = a + 1;
        const c = a + segments + 1;
        indices.push(a, c, b, b, c, c + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function disposeGroup(group) {
  while (group.children.length) {
    const child = group.children[0];
    group.remove(child);
    child.geometry?.dispose();
    child.material?.map?.dispose();
    child.material?.dispose();
  }
}

function addTile(group, x, y, z, currentGeneration = null) {
  const url = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
  textureLoader.load(url, (texture) => {
    if (currentGeneration !== null && currentGeneration !== generation) {
      texture.dispose();
      return;
    }
    texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(tileGeometry(x, y, z, RADIUS + (z === 2 ? 0 : 0.00005)), new THREE.MeshBasicMaterial({ map: texture }));
    group.add(mesh);
    viewStatus.textContent = 'Esri World Imagery · acquisition dates vary';
  }, undefined, () => {
    viewStatus.textContent = 'Imagery unavailable · check network access';
  });
}

for (let y = 0; y < 4; y++) {
  for (let x = 0; x < 4; x++) addTile(baseTiles, x, y, 2);
}

const raycaster = new THREE.Raycaster();
const sphere = new THREE.Sphere(new THREE.Vector3(), RADIUS);
function updateDetailTiles() {
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  const point = raycaster.ray.intersectSphere(sphere, new THREE.Vector3());
  if (!point) return;
  const altitude = Math.max(camera.position.length() - RADIUS, 0.02);
  const z = THREE.MathUtils.clamp(Math.floor(Math.log2(2 * Math.PI * RADIUS / altitude)) + 1, 2, 15);
  const lon = Math.atan2(point.x, point.z);
  const lat = Math.asin(point.y / RADIUS);
  const n = 2 ** z;
  const x = Math.floor(((lon / Math.PI + 1) / 2) * n);
  const mercatorLat = THREE.MathUtils.clamp(lat, -1.4844222297, 1.4844222297);
  const y = Math.floor((1 - Math.asinh(Math.tan(mercatorLat)) / Math.PI) / 2 * n);
  const key = `${z}/${x}/${y}`;
  if (key === detailKey) return;
  detailKey = key;
  generation++;
  disposeGroup(detailTiles);
  if (z === 2) return;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const ty = y + dy;
      if (ty >= 0 && ty < n) addTile(detailTiles, (x + dx + n) % n, ty, z, generation);
    }
  }
}

function focus(coordinates) {
  camera.position.copy(position(coordinates[0], coordinates[1], RADIUS + 3));
  controls.update();
  updateDetailTiles();
}

function renderHotspots() {
  disposeGroup(markers);
  list.replaceChildren();
  const hotspots = [...examples, ...imported];
  document.querySelector('#hotspot-count').textContent = `${hotspots.length} locations`;
  for (const hotspot of hotspots) {
    const marker = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0x7fffd4 }));
    marker.position.copy(position(...hotspot.coordinates, RADIUS + 0.0002));
    markers.add(marker);
    const button = document.createElement('button');
    button.className = 'hotspot';
    button.type = 'button';
    const name = document.createElement('strong');
    name.textContent = hotspot.name;
    const description = document.createElement('small');
    description.textContent = hotspot.description;
    button.append(name, description);
    button.addEventListener('click', () => focus(hotspot.coordinates));
    list.append(button);
  }
}

function validCoordinate(coordinate) {
  return Array.isArray(coordinate) && coordinate.length >= 2 &&
    Number.isFinite(coordinate[0]) && Number.isFinite(coordinate[1]) &&
    coordinate[0] >= -180 && coordinate[0] <= 180 && coordinate[1] >= -90 && coordinate[1] <= 90;
}

function parseGeoJSON(data) {
  const features = data?.type === 'FeatureCollection' ? data.features : data?.type === 'Feature' ? [data] : null;
  if (!Array.isArray(features) || features.length > 10000) throw new Error('Expected a GeoJSON Feature or FeatureCollection with at most 10,000 features.');
  const points = [];
  const lines = [];
  let coordinateCount = 0;
  let projectedCount = 0;
  function addLine(line) {
    if (!Array.isArray(line) || line.length < 2 || !line.every(validCoordinate)) throw new Error('Invalid plan coordinates.');
    coordinateCount += line.length;
    if (coordinateCount > 50000) throw new Error('Overlay exceeds 50,000 coordinates.');
    const projected = [];
    for (let i = 0; i < line.length - 1; i++) {
      const start = position(line[i][0], line[i][1], 1);
      const end = position(line[i + 1][0], line[i + 1][1], 1);
      const steps = Math.max(1, Math.ceil(THREE.MathUtils.radToDeg(start.angleTo(end)) / 0.1));
      projectedCount += steps;
      if (projectedCount > 100000) throw new Error('Plan outlines are too large to display.');
      const rotation = new THREE.Quaternion().setFromUnitVectors(start, end);
      for (let step = 0; step < steps; step++) {
        const partial = new THREE.Quaternion().slerp(rotation, step / steps);
        projected.push(start.clone().applyQuaternion(partial).multiplyScalar(RADIUS + 0.0001));
      }
    }
    projectedCount++;
    if (projectedCount > 100000) throw new Error('Plan outlines are too large to display.');
    projected.push(position(line.at(-1)[0], line.at(-1)[1], RADIUS + 0.0001));
    lines.push(projected);
  }
  for (const feature of features) {
    const geometry = feature?.geometry;
    const coordinates = geometry?.coordinates;
    if (geometry?.type === 'Point') {
      if (!validCoordinate(coordinates)) throw new Error('Invalid hotspot coordinates.');
      const properties = feature.properties || {};
      points.push({
        name: typeof properties.name === 'string' ? properties.name.slice(0, 120) : 'Imported hotspot',
        coordinates: coordinates.slice(0, 2),
        description: typeof properties.description === 'string' ? properties.description.slice(0, 200) : 'Imported location · not verified',
      });
    } else if (geometry?.type === 'LineString') addLine(coordinates);
    else if (geometry?.type === 'MultiLineString' || geometry?.type === 'Polygon') {
      if (!Array.isArray(coordinates)) throw new Error('Invalid plan coordinates.');
      coordinates.forEach(addLine);
    } else if (geometry?.type === 'MultiPolygon') {
      if (!Array.isArray(coordinates)) throw new Error('Invalid plan coordinates.');
      coordinates.forEach((polygon) => {
        if (!Array.isArray(polygon)) throw new Error('Invalid plan coordinates.');
        polygon.forEach(addLine);
      });
    } else throw new Error('Unsupported or missing geometry.');
  }
  return { points, lines };
}

function renderPlans() {
  disposeGroup(plans);
  for (const line of planFeatures) {
    const geometry = new THREE.BufferGeometry().setFromPoints(line);
    plans.add(new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: 0xffca72, depthTest: true })));
  }
}

fileInput.addEventListener('change', async () => {
  const file = fileInput.files[0];
  if (!file) return;
  try {
    if (file.size > MAX_FILE_SIZE) throw new Error('File exceeds the 5 MB limit.');
    const result = parseGeoJSON(JSON.parse(await file.text()));
    imported = result.points;
    planFeatures = result.lines;
    renderHotspots();
    renderPlans();
    clearButton.disabled = false;
    fileStatus.textContent = `Loaded ${imported.length} hotspots and ${planFeatures.length} plan outlines.`;
  } catch (error) {
    fileStatus.textContent = `Could not load overlay: ${error.message}`;
  }
  fileInput.value = '';
});
clearButton.addEventListener('click', () => {
  imported = [];
  planFeatures = [];
  renderHotspots();
  renderPlans();
  clearButton.disabled = true;
  fileStatus.textContent = 'No overlay loaded.';
});
document.querySelector('#show-plans').addEventListener('change', (event) => {
  plans.visible = event.target.checked;
});

controls.addEventListener('change', () => {
  clearTimeout(tileTimer);
  tileTimer = setTimeout(updateDetailTiles, 150);
});
function resize() {
  const { clientWidth, clientHeight } = container;
  camera.aspect = clientWidth / clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(clientWidth, clientHeight);
}
window.addEventListener('resize', resize);
resize();
renderHotspots();
updateDetailTiles();
renderer.setAnimationLoop(() => {
  controls.update();
  const scale = THREE.MathUtils.clamp((camera.position.length() - RADIUS) * 0.015, 0.0003, 1.2);
  markers.children.forEach((marker) => marker.scale.setScalar(scale));
  renderer.render(scene, camera);
});
