/**
 * 📍 Swing Lab Smart Caddy & On-Course GPS Rangefinder (100% Offline)
 * Pure Haversine GPS distance, Lie-adjusted Plays-Like math, club selection, and crisp 1-line cues.
 */

export const CADDY_BAG_KEY = "swinglab_caddy_bag_v1";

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
  const lie = CADDY_LIES.find((l) => l.id === lieId) || CADDY_LIES[0];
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
    // Prefer taking enough club (slight bias toward covering the plays-like distance)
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
