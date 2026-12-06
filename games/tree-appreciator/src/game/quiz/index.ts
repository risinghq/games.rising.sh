import "./quiz.css";
import { SPECIES } from "../../data/index.js";
import { DIFF } from "../../differences/kinds/index.js";
import { sideWord } from "../../differences/placement.js";
import type { Decor, DiffCtx, Side } from "../../differences/types.js";
import { Env } from "../../environment/index.js";
import { TU } from "../../geometry/uniforms.js";
import { cloneTree, generateTree } from "../../skeleton/index.js";
import { Sound } from "../../sound/index.js";
import type { Tree } from "../../types.js";
import { RNG, clamp, fmtInt, hashStr } from "../../util.js";
import { resetView } from "../camera.js";
import { el } from "../dom.js";
import { addScore, renderHints, toastPlain } from "../hud.js";
import { startLevel } from "../levels.js";
import { transitionTo } from "../transition.js";
import { Game, persist } from "../state.js";
import { installTrees, setGrowTween } from "../trees.js";
import { QUIZ_KINDS, type QuizMake, type QuizRound } from "./questions.js";

/* ---------------- connoisseur's round ---------------- */
const QUESTIONS_PER_ROUND = 3;
const SECONDS_PER_QUESTION = 10;

export function startQuiz(): void {
  const L = Game.level;
  const season = L ? L.season : "summer";
  const r = new RNG(hashStr("quiz" + Game.save.runSeed + ":" + (L ? L.no : 0)));
  const kinds = r.shuffle(
    QUIZ_KINDS.filter(
      (k) =>
        k.species.some((s) => SPECIES[s]!.seasons.includes(season)) &&
        !(k.leafy && season === "winter"),
    ),
  );
  Game.quiz = {
    season,
    mood: L ? L.mood : "golden",
    r,
    kinds: kinds.slice(0, QUESTIONS_PER_ROUND),
    i: 0,
    right: 0,
    pts: 0,
    answer: null,
    fact: null,
    T: null,
    t0: 0,
    limit: SECONDS_PER_QUESTION,
  };
  el.quizbar.hidden = false;
  el.app.classList.add("quizmode");
  quizQuestion();
}

/** Perches the asked number of birds on each twin; the counts that fit may be lower. */
function perchBirds(
  A: Tree,
  B: Tree,
  counts: readonly [number, number],
  Q: QuizRound,
): [Decor[], Decor[]] {
  const decor: [Decor[], Decor[]] = [[], []];
  const ctx: DiffCtx = {
    A,
    B,
    T0: { leafy: A.leafy, bloom: A.bloom, fruits: [], H: A.H },
    spec: A.spec,
    season: Q.season as DiffCtx["season"],
    mood: Q.mood,
    rng: Q.r,
    H: A.H,
    crownR: A.crownR,
    cx: A.cx,
    cz: A.cz,
    used: [],
    touched: new Set(),
    decoA: decor[0],
    decoB: decor[1],
    front: true,
    easy: false,
    S: clamp(A.H / 9, 0.75, 1.25) * 1.15,
    visTrunk: 0,
  };
  const sides: Side[] = ["A", "B"];
  sides.forEach((side, s) => {
    ctx.used = [];
    ctx.touched = new Set();
    for (let k = 0; k < counts[s]!; k++) {
      ctx.front = Q.r.chance(0.8);
      const res = DIFF.bird!.apply(ctx, side);
      if (res)
        ctx.used.push({ p: res.anchor, r: res.radius, front: ctx.front });
    }
  });
  return decor;
}

interface Pair {
  trees: [Tree, Tree];
  decor: [Decor[], Decor[]];
  made: QuizMake;
}

function makePair(
  Q: QuizRound,
  sp: string,
  seed: number,
  made: QuizMake,
): Pair {
  const T0 = generateTree(sp, Q.season as DiffCtx["season"], seed, {
    ...made.opts[0],
  });
  let T1 = generateTree(sp, Q.season as DiffCtx["season"], seed, {
    ...made.opts[1],
  });
  if (!made.birds) return { trees: [T0, T1], decor: [[], []], made };
  T1 = cloneTree(T0);
  const decor = perchBirds(T0, T1, made.birds, Q);
  const counts: [number, number] = [decor[0].length, decor[1].length];
  const ans = counts[0] === counts[1] ? -1 : counts[1] > counts[0] ? 1 : 0;
  return { trees: [T0, T1], decor, made: { ...made, birds: counts, ans } };
}

function quizQuestion(): void {
  const Q = Game.quiz!,
    K = Q.kinds[Q.i]!,
    r = Q.r;
  const sp = r.pick(
    K.species.filter((s) => SPECIES[s]!.seasons.includes(Q.season as never)),
  );
  const made = K.make(r);
  const swap = r.chance(0.5);
  const seed = r.seed();
  const pair = makePair(Q, sp, seed, made);
  const first = swap ? 1 : 0,
    second = swap ? 0 : 1;
  const TA = pair.trees[first],
    TB = pair.trees[second];
  Q.answer =
    pair.made.ans < 0 ? null : (pair.made.ans === 1) !== swap ? "B" : "A";
  Q.fact = pair.made.fact;
  Q.T = [TA, TB];
  Game.frame = {
    H: Math.max(TA.H, TB.H),
    halfW:
      Math.max(TA.halfW, TB.halfW) +
      Math.max(Math.hypot(TA.cx, TA.cz), Math.hypot(TB.cx, TB.cz)),
    cx: 0,
    cz: 0,
  };
  installTrees(TA, TB, pair.decor[first], pair.decor[second]);
  TU.uTreeH.value = Math.max(TA.H, TB.H);
  Env.fitToTree(TA, seed, [], Q.mood);
  showQuestion(Q, K.q, sp);
  TU.uGrow.value = 0;
  Game.mode = "quiz-grow";
  resetView();
  Sound.grow();
  setGrowTween(1, 1.9, () => {
    Game.mode = "quiz-ask";
    Q.t0 = Game.time;
    Q.limit = SECONDS_PER_QUESTION;
    el.qHint.textContent = "Tap the tree you choose.";
  });
}

function clearPicks(): void {
  el.pA.classList.remove("pick-ok", "pick-no");
  el.pB.classList.remove("pick-ok", "pick-no");
}

function showQuestion(Q: QuizRound, question: string, sp: string): void {
  el.qEyebrow.textContent = `Connoisseur's round · ${Q.i + 1} of ${Q.kinds.length}`;
  el.qText.textContent = question;
  el.qHint.textContent = "Watch them grow, then tap the tree you choose.";
  el.qHint.className = "q-hint";
  el.qFill.style.transform = "scaleX(1)";
  el.specName.innerHTML = `<i>${SPECIES[sp]!.genus}</i> × 2`;
  el.specNo.textContent = "Interlude";
  el.specCommon.textContent = "A connoisseur's comparison";
  clearPicks();
}

/** `side` is null when time ran out. */
export function quizAnswer(side: Side | null): void {
  const Q = Game.quiz;
  if (!Q || !Q.fact || Game.mode !== "quiz-ask") return;
  Game.mode = "quiz-reveal";
  const remaining = Math.max(0, Q.limit - (Game.time - Q.t0));
  el.qFill.style.transform = `scaleX(${(remaining / Q.limit).toFixed(3)})`;
  const ok = side !== null && (Q.answer === null || side === Q.answer);
  const ans: Side = Q.answer ?? side ?? "A";
  const fact = Q.fact(sideWord(ans, Game.layout));
  if (ok) {
    const pts = 150 + Math.round(remaining * 15);
    Q.right++;
    Q.pts += pts;
    addScore(pts);
    Sound.quizRight();
    el.qHint.innerHTML = `<b class="q-res-ok">Yes.</b> ${fact} <b>+${pts}</b>`;
  } else {
    Sound.quizWrong();
    el.qHint.innerHTML = `<b class="q-res-no">${side ? "Not quite." : "Time's up."}</b> ${fact}`;
  }
  (ans === "A" ? el.pA : el.pB).classList.add("pick-ok");
  if (side && side !== ans)
    (side === "A" ? el.pA : el.pB).classList.add("pick-no");
  setTimeout(() => nextQuestion(Q), 2300);
}

function nextQuestion(Q: QuizRound): void {
  clearPicks();
  if (Game.quiz !== Q) return;
  Q.i++;
  if (Q.i >= Q.kinds.length) return finishQuiz(Q);
  Game.mode = "quiz-out";
  setGrowTween(
    0,
    0.7,
    () => quizQuestion(),
    (k) => k * k,
  );
}

function finishQuiz(Q: QuizRound): void {
  el.quizbar.hidden = true;
  el.app.classList.remove("quizmode");
  let extra = "";
  if (Q.right === Q.kinds.length) {
    Game.save.hints = Math.min(5, Game.save.hints + 1);
    extra = " A perfect eye earns an extra hint.";
    renderHints();
  }
  toastPlain(
    `Connoisseur's round: ${Q.right} of ${Q.kinds.length} right, +${fmtInt(Q.pts)}.${extra}`,
    4200,
  );
  persist();
  const T = Q.T?.[0];
  Game.level = null;
  Game.quiz = null;
  transitionTo(() => startLevel(Game.save.level), T);
}
