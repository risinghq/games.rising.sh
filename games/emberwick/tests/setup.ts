// core/shared.ts reads matchMedia when it loads. Node has none, so answer "no touch".
Object.assign(globalThis, {
  matchMedia: () => ({ matches: false }),
});
