/**
 * 🧠 Swing Lab Mind Coach — Plain-English Tour Psychology Guide,
 * Personal 3-Step Pre-Shot Routine Builder (Plan → Swing → Reset),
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
    title: "4. One 3-Word Anchor Keeps Golf Fun",
    detail: "Everyone has to build their own simple cue from training (like 'Coil → Finish → Hold'). Even one simple rhythm keeps everything from going out the window under pressure so the fun never stops.",
  },
];

export const ROUTINE_BOXES = [
  {
    box: "Step 1 · 🧠 PLAN ZONE (Behind the Ball)",
    when: "Decision Zone — Smart Safe Target",
    steps: "Check wind, lie, and where the trouble is. Aim for the BIGGEST safe landing zone — centre of the green for starters (never sucker pins!) so your normal miss still stays playable. Take 1 smooth rehearsal swing, then decision time is OVER.",
  },
  {
    box: "Step 2 · 🎯 SWING ZONE (Over the Ball)",
    when: "Execution Zone — Logic OFF, Athlete ON",
    steps: "Walk in with zero doubt. Hold JUST ONE simple rhythm from training — e.g. 'Coil (feel the stretch) → Finish → Hold' — and let the ball simply get in the way on your trip to a balanced finish!",
  },
  {
    box: "Step 3 · 🧹 RESET ZONE (After the Shot)",
    when: "10-Second Reset Switch",
    steps: "Watch the ball finish. Take 1 objective note (no anger or self-roasting!), then trigger your physical reset — when the club clicks back in the bag (or glove comes off), that shot is officially history.",
  },
];

export const ROUTINE_OPTIONS = {
  think: [
    "Aim for biggest safe zone (centre of green, never the pin) + 1 smooth swing",
    "Check trouble & aim away from bunkers/water + commit 100% to club",
    "1 slow 4-4-4-4 Box Breath behind the ball + pick safe landing spot",
    "Picture a relaxed smooth arc to the fat side of the green",
    "Deep breath behind ball + choose smart conservative play",
  ],
  play: [
    "Coil (feel the stretch) → Finish (ball gets in the way) → Hold",
    "Turn back wide → gravity drops hands → whip to balanced finish",
    "Eyes 1 inch in front of ball (irons) + smooth 1-2 tempo",
    "Light grip (4/10) + hold a tall balanced finish",
    "Soft exhale at address + trust your own 3-word rhythm",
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

// ---------- On-Course Shot-by-Shot Routine Tally & 3-Word Anchor (for 📍 Caddy) ----------
export const SHOT_ROUTINE_KEY = "swinglab_shot_routine_v1";

export function defaultShotRoutineData() {
  return {
    anchor: "Coil · Finish · Hold",
    currentShots: [], // array of booleans: true = YES stuck to routine, false = NO rushed/skipped
    savedRounds: [],  // [{ id, date, course, anchor, yes, no, total, pct }]
  };
}

export function loadShotRoutineData(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(SHOT_ROUTINE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        anchor: String(parsed.anchor || "Coil · Finish · Hold").trim() || "Coil · Finish · Hold",
        currentShots: Array.isArray(parsed.currentShots) ? parsed.currentShots.map(Boolean) : [],
        savedRounds: Array.isArray(parsed.savedRounds) ? parsed.savedRounds : [],
      };
    }
  } catch {}
  return defaultShotRoutineData();
}

export function saveShotRoutineData(data, storage = globalThis.localStorage) {
  try {
    storage?.setItem?.(SHOT_ROUTINE_KEY, JSON.stringify(data));
  } catch {}
}

export function computeShotRoutineStats(shots = [], savedRounds = []) {
  const list = Array.isArray(shots) ? shots : [];
  const yes = list.filter((x) => x === true).length;
  const no = list.filter((x) => x === false).length;
  const total = yes + no;
  const pct = total > 0 ? Math.round((yes / total) * 100) : null;

  const rounds = Array.isArray(savedRounds) ? savedRounds : [];
  const validPcts = rounds.map((r) => Number(r.pct)).filter(Number.isFinite);
  const avgSavedPct = validPcts.length
    ? Math.round(validPcts.reduce((a, b) => a + b, 0) / validPcts.length)
    : null;
  const bestSavedPct = validPcts.length ? Math.max(...validPcts) : null;

  return { yes, no, total, pct, savedCount: rounds.length, avgSavedPct, bestSavedPct };
}

export function commitShotRoutineRound(data, courseName = "") {
  const stats = computeShotRoutineStats(data.currentShots, data.savedRounds);
  if (stats.total === 0) return { data, saved: null };
  const entry = {
    id: `sr_${Date.now()}`,
    date: new Date().toLocaleDateString(),
    course: String(courseName || "").trim() || "On-Course Round",
    anchor: data.anchor || "Coil · Finish · Hold",
    yes: stats.yes,
    no: stats.no,
    total: stats.total,
    pct: stats.pct,
  };
  const next = {
    ...data,
    currentShots: [],
    savedRounds: [entry, ...(data.savedRounds || [])].slice(0, 30),
  };
  return { data: next, saved: entry };
}
