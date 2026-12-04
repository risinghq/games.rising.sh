import { SPECIES } from "../data.js";
import { DIFF } from "../differences/kinds.js";
import { sideWord } from "../differences/placement.js";
import { Env } from "../environment/index.js";
import { resetView } from "./camera.js";
import { addScore, renderHints, toastPlain } from "./hud.js";
import { startLevel, transitionTo } from "./levels.js";
import { Game, el, persist } from "./state.js";
import { installTrees, setGrowTween } from "./trees.js";
import { TU } from "../geometry/uniforms.js";
import { cloneTree, generateTree } from "../skeleton.js";
import { Sound } from "../sound/index.js";
import { DEG, RNG, clamp, fmtInt, hashStr } from "../util.js";

/* ---------------- connoisseur's round ---------------- */
const QUIZ_KINDS = [
  {
    id: "taller",
    q: "Which tree is taller?",
    species: [
      "oak",
      "maple",
      "birch",
      "fir",
      "ginkgo",
      "cherry",
      "acacia",
      "baobab",
      "juniper",
      "jacaranda",
    ],
    make: (r) => {
      const k = r.range(1.1, 1.15);
      return {
        opts: [{ heightScale: 1 }, { heightScale: k }],
        ans: 1,
        fact: (s) =>
          `The ${s} tree is about ${Math.round((k - 1) * 100)} percent taller.`,
      };
    },
  },
  {
    id: "wider",
    q: "Which crown is wider?",
    species: [
      "oak",
      "cherry",
      "acacia",
      "apple",
      "willow",
      "jacaranda",
      "maple",
    ],
    make: (r) => {
      const k = r.range(1.2, 1.28);
      return {
        opts: [{ spreadScale: 1 }, { spreadScale: k }],
        ans: 1,
        fact: (s) =>
          `The ${s} tree's boughs reach about ${Math.round((k - 1) * 100)} percent further.`,
      };
    },
  },
  {
    id: "lean",
    q: "Which tree leans further?",
    species: ["juniper", "birch", "fir", "oak", "acacia", "ginkgo"],
    make: (r) => {
      const k = r.range(0.14, 0.19),
        az = (r.sign() * Math.PI) / 2 + r.range(-0.25, 0.25);
      return {
        opts: [
          { leanExtra: 0, leanAz: az },
          { leanExtra: k, leanAz: az },
        ],
        ans: 1,
        fact: (s) =>
          `The ${s} tree leans about ${Math.round(k / DEG)} degrees more.`,
      };
    },
  },
  {
    id: "fuller",
    q: "Which tree is in fuller leaf?",
    species: ["oak", "maple", "birch", "ginkgo", "cherry", "apple", "willow"],
    leafy: true,
    make: (r) => {
      const k = r.range(0.5, 0.6);
      return {
        opts: [{ leafDensity: 1 }, { leafDensity: k }],
        ans: 0,
        fact: (s) => `The ${s} tree carries nearly twice the leaves.`,
      };
    },
  },
  {
    id: "forked",
    q: "Which trunk divides in two?",
    species: [
      "oak",
      "maple",
      "birch",
      "ginkgo",
      "willow",
      "cherry",
      "acacia",
      "jacaranda",
    ],
    make: (r) => ({
      opts: [{ noFork: true }, { forceFork: true }],
      ans: 1,
      fact: (s) =>
        `The ${s} tree's trunk splits into leaders; the other keeps a single stem.`,
    }),
  },
  {
    id: "birds",
    q: "Which tree has more birds?",
    species: [
      "oak",
      "maple",
      "apple",
      "cherry",
      "acacia",
      "fir",
      "birch",
      "jacaranda",
    ],
    birds: true,
    make: (r) => {
      const a = r.int(2, 3);
      return {
        opts: [{}, {}],
        birds: [a, a + 1],
        ans: 1,
        fact: (s) => `The ${s} tree has ${a + 1} birds to the other's ${a}.`,
      };
    },
  },
];
export function startQuiz() {
  const season = Game.level ? Game.level.season : "summer";
  const r = new RNG(
    hashStr(
      "quiz" + Game.save.runSeed + ":" + (Game.level ? Game.level.no : 0),
    ),
  );
  const kinds = r.shuffle(
    QUIZ_KINDS.filter(
      (k) =>
        k.species.some((s) => SPECIES[s].seasons.includes(season)) &&
        !(k.leafy && season === "winter"),
    ),
  );
  Game.quiz = {
    season,
    mood: Game.level ? Game.level.mood : "golden",
    r,
    kinds: kinds.slice(0, 3),
    i: 0,
    right: 0,
    pts: 0,
  };
  el.quizbar.hidden = false;
  el.app.classList.add("quizmode");
  quizQuestion();
}
function quizQuestion() {
  const Q = Game.quiz,
    K = Q.kinds[Q.i],
    r = Q.r;
  const sp = r.pick(
    K.species.filter((s) => SPECIES[s].seasons.includes(Q.season)),
  );
  const made = K.make(r);
  const swap = r.chance(0.5);
  const seed = r.seed();
  const opt = (i) => Object.assign({}, made.opts[i]);
  let T0 = generateTree(sp, Q.season, seed, opt(0));
  let T1 = generateTree(sp, Q.season, seed, opt(1));
  const decos = [[], []];
  if (made.birds) {
    T1 = cloneTree(T0);
    const ctx = {
      A: T0,
      B: T1,
      T0: { leafy: T0.leafy, bloom: T0.bloom, fruits: [], H: T0.H },
      spec: T0.spec,
      season: Q.season,
      mood: Q.mood,
      rng: r,
      H: T0.H,
      crownR: T0.crownR,
      cx: T0.cx,
      cz: T0.cz,
      used: [],
      touched: new Set(),
      decoA: decos[0],
      decoB: decos[1],
      front: true,
      S: clamp(T0.H / 9, 0.75, 1.25) * 1.15,
    };
    for (let s = 0; s < 2; s++) {
      ctx.used = [];
      ctx.touched = new Set();
      for (let k = 0; k < made.birds[s]; k++) {
        ctx.front = r.chance(0.8);
        const res = DIFF.bird.apply(ctx, s === 0 ? "A" : "B");
        if (res)
          ctx.used.push({ p: res.anchor, r: res.radius, front: ctx.front });
      }
    }
    made.birds = [decos[0].length, decos[1].length];
    if (made.birds[0] === made.birds[1]) made.ans = -1;
    else made.ans = made.birds[1] > made.birds[0] ? 1 : 0;
  }
  const TA = swap ? T1 : T0,
    TB = swap ? T0 : T1,
    dA = swap ? decos[1] : decos[0],
    dB = swap ? decos[0] : decos[1];
  Q.answer = made.ans < 0 ? null : (made.ans === 1) !== swap ? "B" : "A";
  Q.fact = made.fact;
  Q.T = [TA, TB];
  Game.frame = {
    H: Math.max(TA.H, TB.H),
    halfW:
      Math.max(TA.halfW, TB.halfW) +
      Math.max(Math.hypot(TA.cx, TA.cz), Math.hypot(TB.cx, TB.cz)),
    cx: 0,
    cz: 0,
  };
  installTrees(TA, TB, dA, dB);
  TU.uTreeH.value = Math.max(TA.H, TB.H);
  Env.fitToTree(TA, seed, [], Q.mood);
  el.qEyebrow.textContent = `Connoisseur's round · ${Q.i + 1} of ${Q.kinds.length}`;
  el.qText.textContent = K.q;
  el.qHint.textContent = "Watch them grow, then tap the tree you choose.";
  el.qHint.className = "q-hint";
  el.qFill.style.transform = "scaleX(1)";
  el.specName.innerHTML = `<i>${SPECIES[sp].genus}</i> × 2`;
  el.specNo.textContent = "Interlude";
  el.specCommon.textContent = "A connoisseur's comparison";
  el.pA.classList.remove("pick-ok", "pick-no");
  el.pB.classList.remove("pick-ok", "pick-no");
  TU.uGrow.value = 0;
  Game.mode = "quiz-grow";
  resetView();
  Sound.grow();
  setGrowTween(1, 1.9, () => {
    Game.mode = "quiz-ask";
    Q.t0 = Game.time;
    Q.limit = 10;
    el.qHint.textContent = "Tap the tree you choose.";
  });
}
export function quizAnswer(side) {
  const Q = Game.quiz;
  if (!Q || Game.mode !== "quiz-ask") return;
  Game.mode = "quiz-reveal";
  const remaining = Math.max(0, Q.limit - (Game.time - Q.t0));
  el.qFill.style.transform = `scaleX(${(remaining / Q.limit).toFixed(3)})`;
  const ok = side && (Q.answer === null || side === Q.answer);
  const ans = Q.answer || side || "A";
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
  setTimeout(() => {
    el.pA.classList.remove("pick-ok", "pick-no");
    el.pB.classList.remove("pick-ok", "pick-no");
    if (Game.quiz !== Q) return;
    Q.i++;
    if (Q.i < Q.kinds.length) {
      Game.mode = "quiz-out";
      setGrowTween(
        0,
        0.7,
        () => quizQuestion(),
        (k) => k * k,
      );
    } else finishQuiz();
  }, 2300);
}
function finishQuiz() {
  const Q = Game.quiz;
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
  const T = Q.T && Q.T[0];
  Game.level = null;
  Game.quiz = null;
  transitionTo(() => startLevel(Game.save.level), T);
}
