
const OUT: Chunked = new Chunked(26);      // outdoor static scenery
const VEG: Chunked = new Chunked(30);      // trees, bushes, rocks
const CANOPIES: GeomCanopy[] = [];              // {x, y, z, c} for falling leaves
const PATHS: GeomPath[] = [];                 // {w, pts:[[x,z]...]}
const PLAZA: GeomCircle = { x: 0, z: 0, r: 9.5 };
const NO_GRASS: GeomCircle[] = [];              // {x, z, r} circles kept clear of grass / trees

const renderer= new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene= new THREE.Scene();
const SCENE_FOG: THREE.Fog = new THREE.Fog(0xcfd9e3, 55, 150);
scene.fog = SCENE_FOG;
const camera= new THREE.PerspectiveCamera(36, 1, 0.5, 600);
