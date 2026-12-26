/**
 * Practice vs. Non-Practice Score Tracker (Offline localStorage):
 * Proves side-by-side how practicing drops your scores toward single figures!
 */

const STORAGE_KEY = "swinglab_practice_rounds_v1";

export function loadTrackerData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.rounds) && Array.isArray(parsed.sessions)) {
        return parsed;
      }
    }
  } catch (_) {}
  return {
    sessions: [
      { id: "demo_p1", date: "Sample Week", area: "Short Game + 1 Cue", minutes: 45 },
    ],
    rounds: [
      { id: "demo_r1", date: "Sample Cold Round", score: 93, holes: 18, practiced: false, practiceMin: 0, note: "Zero range time that week" },
      { id: "demo_r2", date: "Sample Practiced Round", score: 83, holes: 18, practiced: true, practiceMin: 60, note: "2 × 30m practice sessions that week" },
    ],
  };
}

export function saveTrackerData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (_) {}
}

export function computePracticeVsColdStats(rounds) {
  const normalized = (rounds || []).map((r) => ({
    ...r,
    // Normalize 9-hole rounds to 18-hole equivalent for fair comparison
    eq18: Number(r.holes) === 9 ? Number(r.score) * 2 : Number(r.score),
  }));

  const practiced = normalized.filter((r) => r.practiced);
  const cold = normalized.filter((r) => !r.practiced);

  const avgPracticed = practiced.length
    ? practiced.reduce((acc, r) => acc + r.eq18, 0) / practiced.length
    : null;
  const avgCold = cold.length
    ? cold.reduce((acc, r) => acc + r.eq18, 0) / cold.length
    : null;

  const strokesSaved =
    avgPracticed !== null && avgCold !== null ? +(avgCold - avgPracticed).toFixed(1) : null;

  return {
    practicedCount: practiced.length,
    coldCount: cold.length,
    avgPracticed: avgPracticed !== null ? +avgPracticed.toFixed(1) : null,
    avgCold: avgCold !== null ? +avgCold.toFixed(1) : null,
    strokesSaved,
  };
}
