// ---- reading the text: "did you mean" suggestions ---------------------------------------------------

const EDIT_DISTANCE_LENGTH_GAP = 3;
const EDIT_DISTANCE_TOO_FAR = 9;
const SHORT_WORD_LENGTH = 4;
const SHORT_WORD_MAX_DISTANCE = 1;
const LONG_WORD_MAX_DISTANCE = 2;
const PREFIX_MATCH_MIN_LENGTH = 3;
const PREFIX_MATCH_DISTANCE = 0.5;

// Levenshtein distance; words whose lengths differ too much are simply "far".
function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > EDIT_DISTANCE_LENGTH_GAP)
    return EDIT_DISTANCE_TOO_FAR;
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const substitution = previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1);
      row[j] = Math.min(previous[j]! + 1, row[j - 1]! + 1, substitution);
    }
    previous = row;
  }
  return previous[b.length]!;
}

function closeness(word: string, candidate: string): number {
  const isPrefix =
    word.length >= PREFIX_MATCH_MIN_LENGTH && candidate.startsWith(word);
  return isPrefix ? PREFIX_MATCH_DISTANCE : editDistance(word, candidate);
}

// The sentence to append to an error, or "" when nothing is close enough. A later candidate wins a tie.
export function didYouMean(
  word: string,
  candidates: readonly string[],
): string {
  let best: string | null = null;
  let bestDistance =
    word.length < SHORT_WORD_LENGTH
      ? SHORT_WORD_MAX_DISTANCE
      : LONG_WORD_MAX_DISTANCE;
  for (const candidate of candidates) {
    const distance = closeness(word, candidate);
    if (distance <= bestDistance) {
      bestDistance = distance;
      best = candidate;
    }
  }
  return best ? ` Did you mean “${best}”?` : "";
}
