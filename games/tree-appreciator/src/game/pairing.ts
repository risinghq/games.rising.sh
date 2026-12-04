import { hideCard } from "./card.js";
import { startLevel } from "./levels.js";
import { startQuiz } from "./quiz/index.js";
import { Game, QUIZ_EVERY, persist } from "./state.js";
import { transitionTo } from "./transition.js";

/** Leave the pair on screen: a connoisseur's round after every QUIZ_EVERY levels, else the next level. */
export function nextPair(): void {
  hideCard();
  const L = Game.level;
  if (L && L.no % QUIZ_EVERY === 0 && !Game.save.quizzes[L.no]) {
    Game.save.quizzes[L.no] = 1;
    persist();
    transitionTo(() => startQuiz());
  } else transitionTo(() => startLevel(Game.save.level));
}
