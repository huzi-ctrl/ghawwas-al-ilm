// Questions that nearly ask the same thing: "Name a food mentioned in the Qur'an" and "Name a
// plant, food or drink mentioned in the Qur'an". Getting one soon after the other feels like a
// repeat, so the daily schedule and practice keep them apart. Told by their answers, so new
// questions need no marking. Free of imports: scripts/daily-schedule.mjs runs it too.

interface Listed {
  id: string;
  answers: readonly { text: string; archive?: unknown }[];
}

/** Two questions are alike when this share of the shorter list's answers is also in the other list. */
export const LOOKALIKE_SHARE = 0.6;

/** A test for lookalikes that remembers what it has worked out. */
export function createLookalikes(): (a: Listed, b: Listed) => boolean {
  const names = new Map<string, Set<string>>();
  const known = new Map<string, boolean>();
  const namesOf = (q: Listed) => {
    let set = names.get(q.id);
    if (!set) names.set(q.id, (set = new Set(q.answers.filter((a) => !a.archive).map((a) => a.text.toLowerCase()))));
    return set;
  };
  return (a, b) => {
    if (a.id === b.id) return true;
    const key = a.id < b.id ? `${a.id} ${b.id}` : `${b.id} ${a.id}`;
    let alike = known.get(key);
    if (alike === undefined) {
      const [x, y] = [namesOf(a), namesOf(b)];
      const [small, large] = x.size <= y.size ? [x, y] : [y, x];
      let shared = 0;
      for (const name of small) if (large.has(name)) shared++;
      alike = small.size > 0 && shared / small.size >= LOOKALIKE_SHARE;
      known.set(key, alike);
    }
    return alike;
  };
}
