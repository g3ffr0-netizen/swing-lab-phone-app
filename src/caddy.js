/**
 * 📍 Swing Lab Smart Caddy, Level-Gated Progressive Disclosure & Earned "Full Nerd Mode" Unlocks
 * 100% Offline: Haversine GPS distance, L0–L3 progressive UI config, 3-Check Coach Gate, Plays-Like math.
 */

export const CADDY_BAG_KEY = "swinglab_caddy_bag_v1";
export const NERD_UNLOCKS_KEY = "swingLab_unlocks_v1";

export const DEFAULT_BAG = [
  { name: "Driver", carryM: 225 },
  { name: "3-Wood", carryM: 198 },
  { name: "Hybrid", carryM: 182 },
  { name: "5-Iron", carryM: 168 },
  { name: "6-Iron", carryM: 158 },
  { name: "7-Iron", carryM: 148 },
  { name: "8-Iron", carryM: 136 },
  { name: "9-Iron", carryM: 124 },
  { name: "Pitching Wedge", carryM: 112 },
  { name: "Gap Wedge", carryM: 98 },
  { name: "Sand Wedge", carryM: 84 },
  { name: "Lob Wedge", carryM: 66 },
];

export const CADDY_LIES = [
  {
    id: "flat",
    label: "Flat",
    emoji: "🟢",
    guideLieId: null,
    distMult: 1.0,
    cueRight: "Balanced stance, eyes 1 inch ahead of the ball — smooth 75% tempo.",
    cueLeft: "Balanced stance, eyes 1 inch ahead of the ball — smooth 75% tempo.",
  },
  {
    id: "above",
    label: "Above Feet",
    emoji: "⛰️",
    guideLieId: "above",
    distMult: 1.05,
    cueRight: "Grip down 2–3 cm, stand taller, aim slightly RIGHT (ball draws left).",
    cueLeft: "Grip down 2–3 cm, stand taller, aim slightly LEFT (ball draws right).",
  },
  {
    id: "below",
    label: "Below Feet",
    emoji: "⬇️",
    guideLieId: "below",
    distMult: 1.05,
    cueRight: "Extra knee bend, hold posture through impact, aim slightly LEFT (ball fades right).",
    cueLeft: "Extra knee bend, hold posture through impact, aim slightly RIGHT (ball fades left).",
  },
  {
    id: "uphill",
    label: "Uphill",
    emoji: "⬆️",
    guideLieId: "uphill",
    distMult: 1.10,
    cueRight: "Tilt shoulders UP the slope, take 1 EXTRA club, swing up & finish high.",
    cueLeft: "Tilt shoulders UP the slope, take 1 EXTRA club, swing up & finish high.",
  },
  {
    id: "downhill",
    label: "Downhill",
    emoji: "⏬",
    guideLieId: "downhill",
    distMult: 0.90,
    cueRight: "Tilt shoulders DOWN the slope, ball slightly back, take 1 LESS club for extra roll.",
    cueLeft: "Tilt shoulders DOWN the slope, ball slightly back, take 1 LESS club for extra roll.",
  },
  {
    id: "rough",
    label: "Thick Rough",
    emoji: "🌿",
    guideLieId: "rough",
    distMult: 1.12,
    maxCarryCapM: 150,
    cueRight: "Firmer lead grip, ball middle, chop steeper with a lofted iron back to short grass.",
    cueLeft: "Firmer lead grip, ball middle, chop steeper with a lofted iron back to short grass.",
  },
  {
    id: "bunker",
    label: "Bunker",
    emoji: "🏖️",
    guideLieId: "bunker",
    distMult: 1.10,
    cueRight: "Open face, 60% weight front, splash sand 4 cm BEHIND ball — never decelerate!",
    cueLeft: "Open face, 60% weight front, splash sand 4 cm BEHIND ball — never decelerate!",
  },
];

// Simplified "Slope" chip used in L1–L2 progressive disclosure (keeps lie bar dead-simple: Flat, Slope, Rough, Bunker)
export const SIMPLE_SLOPE_LIE = {
  id: "slope",
  label: "Slope",
  emoji: "⛰️",
  guideLieId: "uphill",
  distMult: 1.05,
  cueRight: "Match your shoulders to the slope, stay balanced, and swing 75% smooth.",
  cueLeft: "Match your shoulders to the slope, stay balanced, and swing 75% smooth.",
};

export function getLieById(lieId) {
  if (lieId === "slope") return SIMPLE_SLOPE_LIE;
  return CADDY_LIES.find((l) => l.id === lieId) || CADDY_LIES[0];
}

export function getLiesForTier(tierLevel) {
  if (tierLevel <= 0) return [CADDY_LIES[0]];
  if (tierLevel === 1 || tierLevel === 2) {
    return [
      CADDY_LIES[0],
      SIMPLE_SLOPE_LIE,
      { ...CADDY_LIES.find((l) => l.id === "rough"), label: "Rough" },
      CADDY_LIES.find((l) => l.id === "bunker"),
    ];
  }
  return CADDY_LIES;
}

// ---------- Earned "Full Nerd Mode" Coach Gate (3 Mastery Checks + Settings Override) ----------
export function defaultNerdUnlocks() {
  return {
    swingPassed: false,
    practicePassed: false,
    courseResultPassed: false,
    coachOverride: false,
  };
}

export function loadNerdUnlocks(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(NERD_UNLOCKS_KEY);
    if (raw) return { ...defaultNerdUnlocks(), ...JSON.parse(raw) };
  } catch {}
  return defaultNerdUnlocks();
}

export function saveNerdUnlocks(state, storage = globalThis.localStorage) {
  try {
    storage?.setItem?.(NERD_UNLOCKS_KEY, JSON.stringify({ ...defaultNerdUnlocks(), ...state }));
  } catch {}
}

export function getNerdUnlockStatus(state) {
  const s = { ...defaultNerdUnlocks(), ...(state || {}) };
  const checks = [
    {
      id: "swingPassed",
      label: "Swing Test Passed",
      passed: Boolean(s.swingPassed),
      how: "Run an AI / Offline Swing Fix in 🎯 Swing",
    },
    {
      id: "practicePassed",
      label: "Practice / Short Game Test Passed",
      passed: Boolean(s.practicePassed),
      how: "Pass a Short Game benchmark or log a Practiced week in 📊 Practice",
    },
    {
      id: "courseResultPassed",
      label: "On-Course Result Logged",
      passed: Boolean(s.courseResultPassed),
      how: "Log a target score (≤85) or 3 clean rounds in 📊 Practice",
    },
  ];
  const passedCount = checks.filter((c) => c.passed).length;
  const isOverride = Boolean(s.coachOverride);
  const unlocked = passedCount >= 3 || isOverride;
  return { passedCount, total: 3, unlocked, isOverride, checks };
}

/**
 * Progressive Disclosure Config driven by active skill level (0=L0, 1=L1, 2=L2, 3=L3) + Full Nerd Mode unlock.
 */
export function getCaddyTierConfig(levelIdx, nerdUnlocked = false) {
  const reqLevel = Math.max(0, Math.min(3, Math.round(Number(levelIdx) || 0)));
  const lockedL3 = reqLevel === 3 && !nerdUnlocked;
  const effLevel = lockedL3 ? 2 : reqLevel;

  if (effLevel === 0) {
    return {
      requestedLevel: reqLevel,
      effectiveLevel: 0,
      lockedL3: false,
      tierLabel: "L0 · Bare Minimum",
      showFmb: false,
      showPlaysLike: false,
      showLies: false,
      showWind: false,
      showWindSpeed: false,
      showElev: false,
      showGpsMark: false,
      showBag: false,
      showBreakdown: false,
      detailedMapping: false,
      nudgeSteps: [-10, 10],
    };
  }
  if (effLevel === 1) {
    return {
      requestedLevel: reqLevel,
      effectiveLevel: 1,
      lockedL3: false,
      tierLabel: "L1 · Breaking 95",
      showFmb: true,
      showPlaysLike: true,
      showLies: true,
      showWind: false,
      showWindSpeed: false,
      showElev: false,
      showGpsMark: false,
      showBag: false,
      showBreakdown: false,
      detailedMapping: false,
      nudgeSteps: [-10, -5, 5, 10],
    };
  }
  if (effLevel === 2) {
    return {
      requestedLevel: reqLevel,
      effectiveLevel: 2,
      lockedL3,
      tierLabel: lockedL3 ? "L2 · Break 85 (L3 Nerd Mode Locked)" : "L2 · Break 85",
      showFmb: true,
      showPlaysLike: true,
      showLies: true,
      showWind: true,
      showWindSpeed: false,
      showElev: true,
      showGpsMark: true,
      showBag: true,
      showBreakdown: false,
      detailedMapping: false,
      nudgeSteps: [-10, -5, 5, 10],
    };
  }
  return {
    requestedLevel: 3,
    effectiveLevel: 3,
    lockedL3: false,
    tierLabel: "L3 · 🧠 Full Nerd Mode",
    showFmb: true,
    showPlaysLike: true,
    showLies: true,
    showWind: true,
    showWindSpeed: true,
    showElev: true,
    showGpsMark: true,
    showBag: true,
    showBreakdown: true,
    detailedMapping: true,
    nudgeSteps: [-10, -5, 5, 10],
  };
}

export function loadCaddyBag(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(CADDY_BAG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length >= 4) return parsed;
    }
  } catch {}
  return DEFAULT_BAG.map((c) => ({ ...c }));
}

export function saveCaddyBag(bag, storage = globalThis.localStorage) {
  try {
    storage?.setItem?.(CADDY_BAG_KEY, JSON.stringify(bag));
  } catch {}
}

/**
 * Great-circle Haversine distance in metres between two GPS coordinates { lat, lon }.
 */
export function computeGpsDistanceM(a, b) {
  if (!a || !b) return null;
  const lat1 = Number(a.lat);
  const lon1 = Number(a.lon);
  const lat2 = Number(b.lat);
  const lon2 = Number(b.lon);
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return null;

  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(h))));
}

/**
 * Compute Smart Caddy Plays-Like distance, recommended club, and crisp 1-line setup cue.
 */
export function computeCaddyRecommendation({
  rawDistM = 145,
  lieId = "flat",
  windKmh = 0,
  windDir = "calm", // "calm" | "into" | "helping" | "cross"
  elevM = 0,
  bag = DEFAULT_BAG,
  swingSide = "Right",
} = {}) {
  const raw = Math.max(5, Math.min(350, Math.round(Number(rawDistM) || 145)));
  const lie = getLieById(lieId);
  const isLefty = swingSide === "Left";
  const cue = isLefty ? lie.cueLeft : lie.cueRight;

  // 1. Greenside bunker special case (<= 35m): splash shot with Sand Wedge
  if (lie.id === "bunker" && raw <= 35) {
    return {
      rawDistM: raw,
      playsLikeM: raw,
      deltaM: 0,
      clubName: "Sand Wedge (Splash)",
      clubCarryM: 84,
      altClubName: "Lob Wedge",
      lie,
      setupCue: cue,
      guideLieId: lie.guideLieId,
      breakdown: "Greenside sand splash — commit & finish high",
    };
  }

  // 2. Slope / Elevation adjustment (+1.0m per +1m uphill, -0.85m per -1m downhill)
  const elevNum = Number(elevM) || 0;
  const elevAdj = elevNum >= 0 ? elevNum * 1.0 : elevNum * 0.85;

  // 3. Wind adjustment (into hurts more than helping aids)
  const wSpd = Math.max(0, Number(windKmh) || 0);
  let windMult = 1.0;
  if (windDir === "into") windMult = 1 + wSpd * 0.008;
  else if (windDir === "helping") windMult = Math.max(0.75, 1 - wSpd * 0.005);

  // 4. Lie multiplier (uphill/downhill/rough/slopes)
  const playsLikeM = Math.max(5, Math.round((raw * lie.distMult * windMult) + elevAdj));
  const deltaM = playsLikeM - raw;

  // 5. Pick best club from player's bag (respecting Thick Rough loft safety cap)
  const sortedBag = [...(Array.isArray(bag) && bag.length ? bag : DEFAULT_BAG)]
    .map((c) => ({ name: String(c.name), carryM: Number(c.carryM) || 100 }))
    .sort((a, b) => b.carryM - a.carryM);

  const usable = lie.maxCarryCapM
    ? sortedBag.filter((c) => c.carryM <= lie.maxCarryCapM)
    : sortedBag;
  const pool = usable.length ? usable : sortedBag;

  let best = pool[pool.length - 1];
  let bestDiff = Infinity;
  for (const c of pool) {
    const diff = Math.abs(c.carryM - playsLikeM) + (c.carryM < playsLikeM ? 2.5 : 0);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = c;
    }
  }
  const bestIdx = pool.indexOf(best);
  const alt = bestIdx > 0 ? pool[bestIdx - 1] : pool[Math.min(pool.length - 1, bestIdx + 1)];

  const parts = [];
  if (lie.id !== "flat") parts.push(`${lie.label} (${lie.distMult > 1 ? "+" : ""}${Math.round((lie.distMult - 1) * 100)}%)`);
  if (windDir === "into" && wSpd > 0) parts.push(`${wSpd} km/h into`);
  else if (windDir === "helping" && wSpd > 0) parts.push(`${wSpd} km/h helping`);
  else if (windDir === "cross" && wSpd > 0) parts.push(`${wSpd} km/h crosswind`);
  if (elevNum !== 0) parts.push(`${elevNum > 0 ? "+" : ""}${elevNum}m elev`);

  const setupCue = lie.id === "rough" && playsLikeM > (lie.maxCarryCapM || 150)
    ? `${cue} (Lay up smart — avoid hero woods!)`
    : cue;

  return {
    rawDistM: raw,
    playsLikeM,
    deltaM,
    clubName: best.name,
    clubCarryM: best.carryM,
    altClubName: alt && alt.name !== best.name ? alt.name : "",
    lie,
    setupCue,
    guideLieId: lie.guideLieId,
    breakdown: parts.length ? parts.join(" · ") : "Flat & calm — play stock yardage",
  };
}
