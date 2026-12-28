/**
 * 🧠 Swing Lab Mind Coach — Plain-English Tour Psychology Guide,
 * Personal 3-Box Pre-Shot Routine Builder (VISION54 + Rotella + Morris),
 * and 18-Hole Routine Adherence vs. Score Proof Tracker (100% Offline).
 */

const MIND_STORAGE_KEY = "swinglab_mind_coach_v1";

export const MIND_COACH_BENEFITS = [
  {
    title: "1. Stops 'Swing-Juggling' Over the Ball",
    detail: "Your logical brain is great at picking a club, but terrible at swinging it. Separating planning (behind the ball) from trusting (over the ball) lets your athletic autopilot fire smoothly.",
  },
  {
    title: "2. Kills Blow-Up Chains (Saves 4–8 Strokes)",
    detail: "Most high scores come from letting one bad shot on Hole 3 ruin Holes 4, 5, and 6. A 10-second post-shot reset wipes the slate clean before you reach the next tee.",
  },
  {
    title: "3. Calms First-Tee & Closing-Hole Nerves",
    detail: "Tour pros don't try to kill nerves — they accept butterflies and anchor into the exact same 15-second rhythm they use on every single shot.",
  },
  {
    title: "4. Brings Your Range Swing to the Course",
    detail: "Even 1% doubt over the ball tightens your forearms and ruins tempo. Full commitment to one club and one small target frees up your real swing.",
  },
];

export const ROUTINE_BOXES = [
  {
    box: "Step 1 · 🧠 THINK BOX (Behind the Ball)",
    when: "Planning Zone — Logic ON",
    steps: "Check wind, lie, and safe miss. Pick your club and the SMALLEST target you can see (a tree branch, not just 'the fairway'). Take 1 smooth rehearsal swing. Once you step past the ball, decision time is OVER.",
  },
  {
    box: "Step 2 · 🎯 PLAY BOX (Over the Ball)",
    when: "Execution Zone — Logic OFF, Athlete ON",
    steps: "Walk in with zero doubt. One calm look at your target, lock your eyes on your spot (like 1 inch in front of the ball on irons), hold JUST ONE simple feel cue, exhale softly, and swing!",
  },
  {
    box: "Step 3 · 🧹 MEMORY BOX (After the Shot)",
    when: "10-Second Reset Switch",
    steps: "Watch the ball finish. Take 1 objective note (no anger or self-roasting!), then trigger your physical reset — when the club clicks back in the bag (or glove comes off), that shot is officially history.",
  },
];

export const ROUTINE_OPTIONS = {
  think: [
    "Pick smallest target + 1 smooth practice swing",
    "1 slow 4-4-4-4 Box Breath behind the ball + pick target",
    "Check wind & safe miss + commit 100% to club",
    "Picture the exact ball flight curve behind the ball",
    "Deep breath behind ball + choose smart conservative play",
  ],
  play: [
    "Eyes 1 inch in front of ball (irons) + smooth 1-2 tempo",
    "Wide trail elbow at top → drop into front pocket",
    "Target focus only — zero swing mechanics over the ball",
    "Light grip (4/10) + hold a tall balanced finish",
    "Soft exhale at address + trust the swing",
  ],
  memory: [
    "Club clicks in bag = shot is erased (10-second rule)",
    "1 slow Box Breath + club in bag = fresh slate",
    "Unvelcro glove + 1 slow exhale to reset",
    "Accept the result calmly + smile before walking on",
    "Rate my commitment (not the score) & move on",
  ],
};

export function defaultMindData() {
  return {
    routine: {
      thinkCue: ROUTINE_OPTIONS.think[0],
      playCue: ROUTINE_OPTIONS.play[0],
      memoryCue: ROUTINE_OPTIONS.memory[0],
      customCue: "",
    },
    currentRound: [],
    historyHoles: [],
    savedRoundsCount: 0,
  };
}

export function loadMindData() {
  try {
    const raw = localStorage.getItem(MIND_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...defaultMindData(),
        ...parsed,
        routine: { ...defaultMindData().routine, ...(parsed.routine || {}) },
        currentRound: Array.isArray(parsed.currentRound) ? parsed.currentRound : [],
        historyHoles: Array.isArray(parsed.historyHoles) ? parsed.historyHoles : [],
      };
    }
  } catch (_) {}
  return defaultMindData();
}

export function saveMindData(data) {
  try {
    localStorage.setItem(MIND_STORAGE_KEY, JSON.stringify(data));
  } catch (_) {}
}

/**
 * Pure side-by-side Mental Proof stats: Routine Used vs. Skipped / Rushed holes.
 * Each hole entry: { hole: 1..18, usedRoutine: boolean, relPar: number (-2..+4) }
 */
export function computeRoutineProofStats(holes = []) {
  const used = holes.filter((h) => h && h.usedRoutine === true && Number.isFinite(h.relPar));
  const skipped = holes.filter((h) => h && h.usedRoutine === false && Number.isFinite(h.relPar));

  const avg = (arr) => (arr.length ? Math.round((arr.reduce((s, h) => s + h.relPar, 0) / arr.length) * 100) / 100 : null);
  const pct = (arr, fn) => (arr.length ? Math.round((arr.filter(fn).length / arr.length) * 100) : null);

  const usedAvg = avg(used);
  const skippedAvg = avg(skipped);
  const total = used.length + skipped.length;
  const adherencePct = total ? Math.round((used.length / total) * 100) : null;
  const strokesSavedPer18 =
    usedAvg !== null && skippedAvg !== null
      ? Math.round((skippedAvg - usedAvg) * 18 * 10) / 10
      : null;

  return {
    totalHoles: total,
    usedCount: used.length,
    skippedCount: skipped.length,
    adherencePct,
    usedAvgRelPar: usedAvg,
    skippedAvgRelPar: skippedAvg,
    usedParOrBetterPct: pct(used, (h) => h.relPar <= 0),
    skippedParOrBetterPct: pct(skipped, (h) => h.relPar <= 0),
    usedBlowUpPct: pct(used, (h) => h.relPar >= 2),
    skippedBlowUpPct: pct(skipped, (h) => h.relPar >= 2),
    strokesSavedPer18,
  };
}

export function formatRelPar(relPar) {
  if (relPar === null || relPar === undefined) return "--";
  if (relPar === 0) return "E";
  return relPar > 0 ? `+${relPar}` : String(relPar);
}
