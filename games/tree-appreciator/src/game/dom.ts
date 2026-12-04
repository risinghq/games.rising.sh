/* The page's elements, looked up once. A missing id is a mistake in
   index.html, so it throws at load rather than failing on first use. */
function byId<T extends Element = HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`#${id} is missing from index.html`);
  return found as unknown as T;
}

function bySelector<T extends Element>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`${selector} is missing from index.html`);
  return found;
}

export const el = {
  gl: byId<HTMLCanvasElement>("gl"),
  app: byId("app"),
  stage: byId("stage"),
  pA: byId("pA"),
  pB: byId("pB"),
  mA: byId<SVGSVGElement>("mA"),
  mB: byId<SVGSVGElement>("mB"),
  toasts: byId("toasts"),
  breathe: byId("breathe"),
  fallback: byId("fallback"),
  title: byId("title"),
  titleBest: byId("title-best"),
  begin: byId<HTMLButtonElement>("b-begin"),
  newWalk: byId<HTMLButtonElement>("b-newwalk"),

  specNo: byId("sp-no"),
  specName: byId("sp-name"),
  specCommon: byId("sp-common"),
  leafmarks: byId("leafmarks"),
  progText: byId("prog-text"),
  score: byId("score"),
  seeds: byId("seeds"),
  hint: byId<HTMLButtonElement>("b-hint"),
  hintLbl: bySelector<HTMLElement>("#b-hint .hint-lbl"),
  recenter: byId<HTMLButtonElement>("b-recenter"),
  sound: byId<HTMLButtonElement>("b-sound"),
  openGuide: byId<HTMLButtonElement>("b-guide"),
  openHelp: byId<HTMLButtonElement>("b-help"),

  coach: byId("coach"),
  coachText: byId("coach-text"),
  coachBtn: byId<HTMLButtonElement>("b-coach"),

  quizbar: byId("quizbar"),
  qEyebrow: byId("q-eyebrow"),
  qText: byId("q-text"),
  qFill: byId("q-fill"),
  qHint: byId("q-hint"),

  card: byId("card"),
  cardNo: byId("card-no"),
  cardName: byId("card-name"),
  cardCommon: byId("card-common"),
  cardLoc: byId("card-loc"),
  cardFound: byId("card-found"),
  cardTime: byId("card-time"),
  cardMiss: byId("card-miss"),
  cardNotes: byId("card-notes"),
  cardRating: byId("card-rating"),
  cardStamp: byId("card-stamp"),
  cardPts: byId("card-pts"),
  cardDate: byId("card-date"),
  next: byId<HTMLButtonElement>("b-next"),
  lingerBtn: byId<HTMLButtonElement>("b-linger"),

  guide: byId("guide"),
  guideCount: byId("guide-count"),
  guideKinds: byId("guide-kinds"),
  guideHerb: byId("guide-herb"),
  guideClose: byId<HTMLButtonElement>("b-guide-close"),

  help: byId("help"),
  helpClose: byId<HTMLButtonElement>("b-help-close"),
  helpWalk: byId("help-walk"),
  resetBtn: byId<HTMLButtonElement>("b-reset"),
  resetConfirm: byId("reset-confirm"),
  resetYes: byId<HTMLButtonElement>("b-reset-yes"),
  resetNo: byId<HTMLButtonElement>("b-reset-no"),
};
