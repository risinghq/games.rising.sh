// ============================================================================
//  CONVERSATIONS & CUTSCENES — conversations are async functions:
//    await say(who, 'line');  const i = await choose(['a', 'b']);
//  Waits run on game time (so the headless tests can fast-forward them).
// ============================================================================
interface RulesSpeaker { name: string; title: string; cls: string; }
type RulesDialogueActor = Omit<ActorEntity, 'lines'> & { lines: string[] | (() => string[]); talkT?: number; talkFn?: RulesConversation; };
type RulesDialogueSpeaker = RulesDialogueActor | string;
interface RulesDialogChoiceInput { t: string; sub?: string; if?: boolean; }
interface RulesDialogChoice extends RulesDialogChoiceInput { act?: () => void; dis?: boolean; }
interface RulesDialogChoiceState { list: RulesDialogChoice[]; res: (index: number) => void; }
interface RulesDialogState {
  active: boolean;
  c: RulesDialogueActor | null;
  res: (() => void) | null;
  choices: RulesDialogChoiceState | null;
  sel: number;
  auto: boolean;
  autoQ: number[];
  autoT?: number;
  log: string[];
}
interface RulesWait { t: number; r: () => void; }
interface RulesMover {
  c: RulesDialogueActor & CoreMover;
  x: number;
  z: number;
  sp: number;
  face?: number;
  t: number;
  lim: number;
  fin?: boolean;
  done: () => void;
}
interface RulesSceneState { active: boolean; name: string; movers: RulesMover[]; skip: boolean; }
interface RulesCameraPoint { x: number; y: number; z: number; raw?: boolean; }
interface RulesCameraOptions { yaw?: number; min?: number; max?: number; rate?: number; }
type RulesConversation = (character: RulesDialogueActor | null) => Promise<unknown> | unknown;

const DLG: RulesDialogState = { active: false, c: null, res: null, choices: null, sel: 0, auto: false, autoQ: [], log: [] };
const WAITS: RulesWait[] = [];
function wait(sec: number): Promise<void> { return new Promise<void>((r) => WAITS.push({ t: sec, r })); }
function updateWaits(dt: number): void {
  for (let i = WAITS.length - 1; i >= 0; i--) { const w = WAITS[i]; w.t -= dt; if (w.t <= 0) { WAITS.splice(i, 1); w.r(); } }
  if (DLG.auto && UI.typing()) UI.finishTyping();
  if (DLG.auto && DLG.res && !UI.typing()) { DLG.autoT = (DLG.autoT || 0) + dt; if (DLG.autoT > 0.05) { DLG.autoT = 0; dlgAdvance(); } }
  if (DLG.auto && DLG.choices) pickChoice(DLG.autoQ.length ? DLG.autoQ.shift() ?? 0 : 0);
}
const speakerOf = (who: RulesDialogueSpeaker): RulesSpeaker => who === 'you' ? { name: 'You', title: '', cls: 'you' } : who === 'nar' ? { name: '', title: '', cls: 'nar' }
  : typeof who === 'string' ? { name: who, title: '', cls: '' } : { name: who.name, title: who.title || '', cls: PARTY.includes(who as Character) ? 'party' : who.ghost ? 'ghost' : '' };
function say(who: RulesDialogueSpeaker, text: string, o: Record<string, unknown> = {}): Promise<void> {
  return new Promise<void>((res) => {
    DLG.res = res;
    DLG.log.push(`${speakerOf(who).name || '~'}: ${text}`);
    if (DLG.log.length > 400) DLG.log.shift();
    UI.dlgLine(who, text, o);
    const character = typeof who === 'string' ? null : who;
    if (SCENE.active && CAM.focus && character?.root) camKeep(character);
    if (character?.root && !PARTY.includes(character as Character)) { character.talking = true; character.talkT = 1.6; }
    AUDIO.blip?.(who === 'you' ? 0 : character?.id ? (character.id.charCodeAt(0) % 5) + 1 : 2);
  });
}
function choose(opts: Array<string | RulesDialogChoiceInput>): Promise<number> {
  return new Promise<number>((res) => {
    const list: RulesDialogChoice[] = opts.map((o) => typeof o === 'string' ? { t: o } : { ...o }).filter((o) => o.if === undefined || o.if);
    const map: number[] = []; opts.forEach((o, i) => { if (typeof o === 'string' || o.if === undefined || o.if) map.push(i); });
    DLG.choices = { list, res: (i: number) => res(map[i]) }; DLG.sel = 0;
    UI.dlgChoices(list);
  });
}
function dlgAdvance(): void {
  if (!DLG.active) return;
  if (DLG.choices) { pickChoice(DLG.sel); return; }
  if (UI.typing()) { UI.finishTyping(); return; }
  const r = DLG.res; DLG.res = null;
  if (r) r();
}
function pickChoice(i: number): void {
  const c = DLG.choices;
  if (!c || i < 0 || i >= c.list.length) return;
  DLG.choices = null; UI.dlgChoices(null);
  DLG.log.push(`> ${c.list[i].t}`);
  AUDIO.click?.();
  c.res(i);
}
async function converse(c: RulesDialogueActor | null, fn: RulesConversation): Promise<boolean> {
  if (DLG.active || !fn) return false;
  DLG.active = true; DLG.c = c;
  INPUT.target = null; INPUT.goal = null; PV.vx = PV.vz = 0;
  if (c && c.root) c.talking = true;
  CAM.talk = c && c.root ? c : null;
  try { await fn(c); }
  catch (e: unknown) { console.error('conversation', e); }
  finally {
    DLG.active = false;
    for (const ch of CHARS) if (ch.talking && !ch.fixedTalk) ch.talking = false;
    DLG.c = null; CAM.talk = null; DLG.res = null; DLG.choices = null;
    UI.hideDialog();
  }
  return true;
}
// one line at a time from an NPC's list, for folk with nothing more pressing to say
async function chatter(c: RulesDialogueActor): Promise<void> {
  const lines: string[] = typeof c.lines === 'function' ? c.lines() : c.lines;
  if (!lines || !lines.length) return;
  await say(c, lines[(c.lineIdx = (c.lineIdx || 0)) % lines.length]);
  c.lineIdx++;
}
// the old engine entry points, now routed through the conversation system
function startTalk(c: RulesDialogueActor): void {
  if (DLG.active || SCENE.active) return;
  if (!c) return;
  const storyTalk = TALK[c.id]?.(c as StoryCharacter);
  const fallback: RulesConversation = c.talkFn ? (character) => c.talkFn!(character) : () => chatter(c);
  const fn: RulesConversation = storyTalk ? () => storyTalk() : fallback; // Custom areas provide talkFn.
  converse(c, fn);
}
function advanceTalk(): void { dlgAdvance(); }
function endTalk(): void { /* Conversations resolve through their own awaits. */ }

// ---- cutscenes -----------------------------------------------------------------------------------------
const SCENE: RulesSceneState = { active: false, name: '', movers: [], skip: false };
async function cutscene(name: string, fn: () => Promise<unknown> | unknown, o: { noBars?: boolean } = {}): Promise<boolean> {
  if (SCENE.active) return false;
  SCENE.active = true; SCENE.name = name;
  const wasDlg = DLG.active; DLG.active = true;
  INPUT.target = null; INPUT.goal = null; PV.vx = PV.vz = 0;
  if (!o.noBars) UI.letterbox(true);
  try { await fn(); }
  catch (e: unknown) { console.error('cutscene', name, e); }
  finally {
    SCENE.active = false; SCENE.name = ''; CAM.focus = null; UI.letterbox(false);
    for (const m of SCENE.movers) m.done(); SCENE.movers.length = 0;
    DLG.active = wasDlg; DLG.res = null; DLG.choices = null; UI.hideDialog();
    if (!wasDlg) { CAM.talk = null; for (const ch of CHARS) if (ch.talking && !ch.fixedTalk) ch.talking = false; }
  }
  return true;
}
// walk a character to a point (game time); resolves on arrival
function walkTo(c: RulesDialogueActor & CoreMover, x: number, z: number, o: { speed?: number; face?: number } = {}): Promise<void> {
  return new Promise<void>((res) => {
    SCENE.movers = SCENE.movers.filter((m) => m.c !== c);
    const m: RulesMover = { c, x, z, sp: o.speed ?? 1.6, face: o.face, t: 0, lim: Math.hypot(x - c.x, z - c.z) / (o.speed ?? 1.6) * 1.8 + 1.5, done: () => { if (!m.fin) { m.fin = true; res(); } } };
    SCENE.movers.push(m);
  });
}
function updateMovers(dt: number): void {
  for (let i = SCENE.movers.length - 1; i >= 0; i--) {
    const m = SCENE.movers[i], c = m.c, dx = m.x - c.x, dz = m.z - c.z, d = Math.hypot(dx, dz);
    m.t += dt;
    if (m.t > m.lim && d >= 0.12) { c.x = m.x; c.z = m.z; c.y = groundAt(c.x, c.z, c.y + 1).h; c.smoothY = c.y; }
    if (d < 0.12 || m.t > m.lim) {
      c.speed = dampf(c.speed, 0, 10, dt);
      if (m.face !== undefined) c.face = dampA(c.face, m.face, 6, dt);
      SCENE.movers.splice(i, 1); m.done(); continue;
    }
    const st = Math.min(d, m.sp * dt);
    if (c === player || PARTY.includes(c as Character)) moveChar(c, dx / d * st, dz / d * st, dt);
    else { c.x += dx / d * st; c.z += dz / d * st; c.y = groundAt(c.x, c.z, c.y + 0.4).h; }
    c.speed = dampf(c.speed, m.sp, 8, dt);
    c.face = dampA(c.face, Math.atan2(dx, dz), 8, dt);
    if (c === player) trailPush(player.x, player.y, player.z);
  }
}
function isMoving(c: ActorEntity): boolean { return SCENE.movers.some((m) => m.c === c); }
function camFocus(x: number, y: number, z: number, dist: number): void { CAM.focus = { x, y, z, dist, pts: [{ x, y, z, raw: true }] }; }
// frame several things at once: centre on them and stand back just far enough that they all fit above the dialogue box
function camFrame(list: Array<RulesCameraPoint | ActorEntity>, o: RulesCameraOptions = {}): void {
  const P: RulesCameraPoint[] = list.filter(Boolean).map((p) => ({ x: p.x, z: p.z, raw: true, y: 'raw' in p && p.raw ? p.y : 'root' in p ? (p.smoothY ?? p.y) + 1.2 : (p.y ?? terrainH(p.x, p.z)) + 0.4 }));
  if (!P.length) return;
  if (o.yaw !== undefined) CAM.yawT = o.yaw;
  const yaw: number = CAM.yawT, pt: number = CAM.pitch, rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
  let cx = 0, cy = 0, cz = 0; for (const q of P) { cx += q.x; cy += q.y ?? 0; cz += q.z; } cx /= P.length; cy /= P.length; cz /= P.length;
  let w = 0, h = 0;
  for (const q of P) { const dx = q.x - cx, dz = q.z - cz; w = Math.max(w, Math.abs(dx * rx + dz * rz)); h = Math.max(h, Math.abs((dx * fx + dz * fz) * Math.sin(pt) - ((q.y ?? 0) - cy) * Math.cos(pt))); }
  const tv = Math.tan(camera.fov * Math.PI / 360), th = tv * camera.aspect;
  const dist = clamp(Math.max(w / (th * 0.7), h / (tv * 0.5)) + 4, o.min ?? 11, o.max ?? 34);
  CAM.focus = { x: cx, y: cy, z: cz, dist, rate: o.rate, pts: P };
}
// in a cutscene, whoever speaks from outside the shot is brought into it, along with what the shot was already on
const _ckv = new V3();
function camKeep(c: RulesDialogueActor): void {
  const F = CAM.focus; if (!F || !c || !c.root || !c.root.visible) return;
  _ckv.set(c.x, (c.smoothY ?? c.y) + 1.6, c.z).project(camera);
  const inShot = (p: THREE.Vector3): boolean => p.z < 1 && Math.abs(p.x) < 0.82 && p.y > -0.2 && p.y < 0.84;
  if (inShot(_ckv)) { _ckv.set(F.x, F.y, F.z).project(camera); if (inShot(_ckv)) return; }   // (the camera may still be on its way)
  if (Math.hypot(c.x - F.x, c.z - F.z) > 32) return;   // too far away to share a shot
  camFrame([...(F.pts || [{ x: F.x, y: F.y, z: F.z }]), c], { min: F.dist || 11, max: Math.max(F.dist || 0, 30) });
}
function camRelease(): void { CAM.focus = null; }
async function fadeOut(sec = 0.6): Promise<void> { UI.fade(1, sec); await wait(sec); }
async function fadeIn(sec = 0.6): Promise<void> { UI.fade(0, sec); await wait(sec); }
