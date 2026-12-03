// ============================================================================
//  THE AREA EDITOR — inside the game. Pick a thing from the palette and click
//  the ground to place it; drag to move; R to turn; Delete to remove. The text
//  beside it is the same area, written out: edit either and the other follows.
//  Everything is kept in this browser (localStorage), with export and import.
// ============================================================================
namespace EmberwickEditor {
type EditorPoint = EmberwickAreas.EditorPoint;
type EditorArea = EmberwickAreas.EditorArea;
type EditorHandle = EmberwickAreas.EditorHandle;
type EditorKind = EmberwickAreas.EditorKind;
type EditorPropSpec = EmberwickAreas.EditorPropSpec;
type EditorHeader = EmberwickAreas.EditorHeader;
type EditorObject = EmberwickAreas.EditorObject;
type EditorProps = EmberwickAreas.EditorProps;
type EditorError = EmberwickAreas.EditorError;
type EditorToken = EmberwickAreas.EditorToken;
const {
  areas: AREAS,
  kinds: AK,
  aliases: AKA,
  categories: ACATS,
  parse: aparse,
  serialize: aserialize,
  header: aheader,
  props: aprops,
  example: AREA_EXAMPLE,
  template: areaTemplate,
  release,
  disposeGroup,
  tokenize: atokenize,
  formatNumber: fnum,
  colors: AC_NAMES,
  quote: fq,
} = EmberwickAreas.API;

// Editor state and helpers stay private; 99_api.ts exports the game-facing API.
interface EditorCam {
  tx: number; ty: number; tz: number; yaw: number; yawT: number; pitch: number; pitchT: number;
  dist: number; distT: number; goal?: { x: number; z: number } | null;
}
interface EditorTool {
  kind: string; variant: string | null; pts: EditorPoint[]; cur?: { x: number; z: number } | null;
  rot: number; autoRot?: number; shape?: number; multi?: boolean;
}
interface EditorGhost { group: THREE.Group; x: number; z: number; y: number; rot: number; shape?: number; kind: string; variant: string | null }
interface EditorPick { pin?: EditorArea; h?: EditorHandle; point?: number }
interface EditorDrag {
  id: number; btn: number; x0: number; y0: number; x: number; y: number; moved: number;
  mode: string | null; touch: boolean; pick?: EditorPick | null;
  g?: { x: number; z: number; y: number } | null; g0?: { x: number; z: number; y: number } | null;
  h?: EditorHandle; a?: EditorArea; i?: number; dx?: number; dz?: number; sx?: number; sz?: number;
  np?: EditorPoint; preview?: THREE.Mesh;
  d0?: number; a0?: number; dist0?: number; yaw0?: number;
}
interface EditorHist { stack: string[]; i: number }
interface EditorOpts {
  fromTitle?: boolean; walkHere?: boolean; fly?: boolean; reveal?: boolean; noHist?: boolean;
  sel?: number; keepText?: boolean; quiet?: boolean; select?: boolean; placeholder?: string;
  step?: number; lift?: number; dash?: number; round?: boolean; order?: number;
}
interface EditorMats { [k: string]: THREE.Material; ghost: THREE.Material }
interface EditorUi {
  bar: HTMLElement; pal: HTMLElement; insp: HTMLElement; ta: HTMLTextAreaElement; hl: HTMLElement;
  gut: HTMLElement; errs: HTMLElement; hint: HTMLElement; areaSel: HTMLSelectElement; tip: HTMLElement;
  coord: HTMLElement; keys: HTMLElement; fab: HTMLElement;
}
interface EditorRuntime { ov: THREE.Group; mats: EditorMats; ui: EditorUi; }
interface EditorState {
  on: boolean; fromTitle: boolean; area: EditorArea | null; sel: number; hover: EditorHandle | null;
  tool: EditorTool | null; ghost: EditorGhost | null; drag: EditorDrag | null;
  cam: EditorCam; keys: Set<string>; touches: Map<number, { x: number; y: number }>;
  snap: number; hist: Map<string, EditorHist>; mx: number; my: number; mT: number; pickT: number;
  ver: number; ov: THREE.Group | null; mats: EditorMats | null; ui: EditorUi | null;
  textT: ReturnType<typeof setTimeout> | null; savedTime: number; typing: boolean;
  view: 'angled' | 'top'; bound: boolean;
  modal?: boolean; lastVar?: Record<string, string>; selMesh?: THREE.Mesh; pinGem?: THREE.Mesh;
  dotGeo?: THREE.BufferGeometry; markGeo?: THREE.BufferGeometry; inspT?: ReturnType<typeof setTimeout>;
  rsT?: ReturnType<typeof setTimeout>; coordS?: string; lastAdded?: number; fabHtml?: string; saveWarned?: boolean;
  keyHtml?: string; dlP?: Promise<EditorDownloads | null | undefined>;
}
interface EditorDownloads { save(o: { filename: string; data: string }): Promise<unknown> }
const EDIT: EditorState = {
  on: false, fromTitle: false, area: null, sel: -1, hover: null, tool: null, ghost: null, drag: null,
  cam: { tx: 0, ty: 0, tz: 0, yaw: PI / 4, yawT: PI / 4, pitch: 0.95, pitchT: 0.95, dist: 34, distT: 34 },
  keys: new Set(), touches: new Map(), snap: 0.5, hist: new Map(), mx: -1, my: -1, mT: 0, pickT: 0, ver: -1, ov: null, mats: null, ui: null,
  textT: null, savedTime: 17.3, typing: false, view: 'angled', bound: false,
};
function editorRuntime(): EditorRuntime | null {
  const { ov, mats, ui } = EDIT;
  return ov && mats && ui ? { ov, mats, ui } : null;
}
