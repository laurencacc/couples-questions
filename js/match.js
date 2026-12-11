// A simple "how close is this guess?" scorer that runs in the browser.
// Used in demo mode, and as a backup when the AI check isn't set up.
// It isn't smart about meaning ("cat" vs "kitten"), which is why the
// real app asks the AI, and why the partner always gets the final say.

const STOP_WORDS = new Set(
  ("a an the and or but of to in on at for with my your his her their our " +
    "i im i'm me you it its is are was were be been being that this these those " +
    "just really very probably maybe like kind sort some any so too also " +
    "do does did would could should will can").split(" ")
);

function normalize(text) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Rough singular form, so "dogs" matches "dog".
function stem(word) {
  if (word.length > 4 && word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.length > 3 && word.endsWith("es")) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s")) return word.slice(0, -1);
  return word;
}

function keyWords(text) {
  return normalize(text)
    .split(" ")
    .filter((w) => w && !STOP_WORDS.has(w))
    .map(stem);
}

// Edit distance, for catching typos like "piza" vs "pizza".
function editDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return dp[a.length][b.length];
}

function wordsMatch(a, b) {
  if (a === b) return true;
  if (a.length >= 4 && b.length >= 4) {
    const allowed = Math.max(a.length, b.length) >= 7 ? 2 : 1;
    return editDistance(a, b) <= allowed;
  }
  return false;
}

export function localScore(trueAnswer, guess) {
  const whole = normalize(trueAnswer) === normalize(guess);
  if (whole) return { score: 100, reason: "Word for word the same." };

  const a = keyWords(trueAnswer);
  const b = keyWords(guess);
  if (!a.length || !b.length) return { score: 0, reason: "Not enough words to compare." };

  const shared = a.filter((w) => b.some((x) => wordsMatch(w, x)));
  const unique = [...new Set(shared)];
  // How much of the real answer did the guess cover?
  const coverage = unique.length / new Set(a).size;
  // How much of the guess was right? A short guess that nails the main
  // idea ("coffee" for "fresh coffee in the morning") counts as close.
  const guessHits = b.filter((w) => a.some((x) => wordsMatch(w, x))).length / b.length;
  const score = Math.round(Math.min(1, Math.max(coverage * 1.1, guessHits * 0.6)) * 100);

  if (!unique.length) return { score: 0, reason: "No words in common. The AI or your partner may still see a match." };
  return {
    score,
    reason: `Both mention ${unique.slice(0, 3).map((w) => `"${w}"`).join(", ")}.`,
  };
}
