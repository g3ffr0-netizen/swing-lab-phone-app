/**
 * 🗺️ Swing Lab Offline Course GPS Database (100% Free OpenStreetMap + Offline Custom Fallback)
 * - Basic mode (L0–L2): lightweight `out center` (~1 KB per 18-hole course) -> Centre & Front(-10m)/Mid/Back(+10m).
 * - Detailed mode (L3 Full Nerd Mode): `out geom` green boundary polygon -> true directional F/M/B along approach line!
 * - Zero API keys. Automatic Overpass mirror fallback: overpass-api.de -> overpass.private.coffee.
 */

import { computeGpsDistanceM } from "./caddy.js";

export const COURSES_STORAGE_KEY = "swinglab_courses_v1";
export const ACTIVE_COURSE_KEY = "swinglab_active_course_v1";

const NOMINATIM_BASE = "https://nominatim.openstreetmap.org/search";
const OVERPASS_MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

function safeGet(storage, key, fallback) {
  try {
    const raw = storage?.getItem?.(key);
    if (raw) return JSON.parse(raw);
  } catch {}
  return fallback;
}

function safeSet(storage, key, val) {
  try {
    storage?.setItem?.(key, JSON.stringify(val));
  } catch {}
}

export function loadSavedCourses(storage = globalThis.localStorage) {
  const list = safeGet(storage, COURSES_STORAGE_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveCourseToDb(course, storage = globalThis.localStorage) {
  if (!course || !course.id) return loadSavedCourses(storage);
  const list = loadSavedCourses(storage).filter((c) => c.id !== course.id);
  list.unshift({ ...course, savedAt: new Date().toISOString() });
  const trimmed = list.slice(0, 20);
  safeSet(storage, COURSES_STORAGE_KEY, trimmed);
  safeSet(storage, ACTIVE_COURSE_KEY, course.id);
  return trimmed;
}

export function getActiveCourseId(storage = globalThis.localStorage) {
  return safeGet(storage, ACTIVE_COURSE_KEY, null);
}

export function setActiveCourseId(courseId, storage = globalThis.localStorage) {
  safeSet(storage, ACTIVE_COURSE_KEY, courseId || null);
}

/**
 * Create or update a custom 18-hole offline course with a single green centre pin on `holeNum`.
 */
export function upsertCustomGreenCentre(course, holeNum, pos) {
  const hNum = Math.max(1, Math.min(18, Math.round(Number(holeNum) || 1)));
  const lat = Number(pos?.lat);
  const lon = Number(pos?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return course;

  const base = course && course.id
    ? { ...course, holes: Array.isArray(course.holes) ? course.holes.map((h) => ({ ...h })) : [] }
    : {
        id: `custom_${Date.now()}`,
        name: "My Custom Course",
        mode: "basic",
        holes: [],
      };

  const existingIdx = base.holes.findIndex((h) => Number(h.hole) === hNum);
  const entry = {
    hole: hNum,
    par: existingIdx >= 0 ? (base.holes[existingIdx].par || 4) : 4,
    center: { lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)) },
  };
  if (existingIdx >= 0) {
    base.holes[existingIdx] = { ...base.holes[existingIdx], ...entry };
  } else {
    base.holes.push(entry);
    base.holes.sort((a, b) => a.hole - b.hole);
  }
  return base;
}

/**
 * Compute Front / Middle / Back metres to a hole's green.
 * - Basic mode: Haversine to green centre -> Front = mid - 10, Middle = mid, Back = mid + 10.
 * - Detailed mode (L3): projects green polygon boundary vertices onto the unit vector along the player's
 *   actual approach line (playerPos -> greenCenter), yielding true directional Front / Middle / Back!
 */
export function computeHoleDistances(playerPos, holeData, { detailed = false } = {}) {
  if (!playerPos || !holeData || !holeData.center) return null;
  const mid = computeGpsDistanceM(playerPos, holeData.center);
  if (!Number.isFinite(mid)) return null;

  const poly = Array.isArray(holeData.polygon) ? holeData.polygon : null;
  if (!detailed || !poly || poly.length < 3) {
    return {
      front: Math.max(5, mid - 10),
      middle: mid,
      back: mid + 10,
      mode: "basic",
    };
  }

  // Local tangent-plane projection (metres East / North relative to player)
  const latRad = (Number(playerPos.lat) * Math.PI) / 180;
  const mPerDegLat = 111132.95;
  const mPerDegLon = 111319.49 * Math.cos(latRad);
  const toLocal = (p) => ({
    x: (Number(p.lon) - Number(playerPos.lon)) * mPerDegLon,
    y: (Number(p.lat) - Number(playerPos.lat)) * mPerDegLat,
  });

  const cVec = toLocal(holeData.center);
  const cDist = Math.hypot(cVec.x, cVec.y);
  if (cDist < 1) {
    return { front: Math.max(5, mid - 10), middle: mid, back: mid + 10, mode: "basic" };
  }
  // Unit approach direction from player toward green centre
  const ux = cVec.x / cDist;
  const uy = cVec.y / cDist;

  let minProj = Infinity;
  let maxProj = -Infinity;
  for (const pt of poly) {
    if (!pt || !Number.isFinite(Number(pt.lat)) || !Number.isFinite(Number(pt.lon))) continue;
    const v = toLocal(pt);
    const proj = v.x * ux + v.y * uy;
    if (proj < minProj) minProj = proj;
    if (proj > maxProj) maxProj = proj;
  }

  if (!Number.isFinite(minProj) || !Number.isFinite(maxProj) || maxProj <= minProj) {
    return { front: Math.max(5, mid - 10), middle: mid, back: mid + 10, mode: "basic" };
  }

  return {
    front: Math.max(5, Math.round(minProj)),
    middle: Math.round(cDist),
    back: Math.max(Math.round(cDist) + 2, Math.round(maxProj)),
    mode: "detailed",
  };
}

/**
 * Query Overpass with automatic mirror fallback (overpass-api.de -> overpass.private.coffee).
 */
export async function queryOverpassWithFallback(qlQuery, fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== "function") throw new Error("Fetch unavailable");
  let lastErr = null;
  for (const mirror of OVERPASS_MIRRORS) {
    try {
      const resp = await fetchImpl(mirror, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: `data=${encodeURIComponent(qlQuery)}`,
      });
      if (!resp || !resp.ok) {
        lastErr = new Error(`Overpass HTTP ${resp?.status || "err"}`);
        continue;
      }
      const data = await resp.json();
      if (data && Array.isArray(data.elements)) return data;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("All Overpass mirrors unreachable");
}

/**
 * Search golf courses by name via free OpenStreetMap Nominatim (zero API key).
 */
export async function searchCoursesByName(query, fetchImpl = globalThis.fetch) {
  const q = String(query || "").trim();
  if (!q || typeof fetchImpl !== "function") return [];
  const url = `${NOMINATIM_BASE}?format=jsonv2&limit=8&q=${encodeURIComponent(`${q} golf course`)}`;
  const resp = await fetchImpl(url, { headers: { Accept: "application/json" } });
  if (!resp || !resp.ok) return [];
  const list = await resp.json();
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lon)))
    .map((item) => ({
      id: `osm_${item.osm_type || "n"}_${item.osm_id || Date.now()}`,
      name: String(item.name || item.display_name || q).split(",")[0].trim(),
      subtitle: String(item.display_name || "").split(",").slice(1, 3).join(",").trim(),
      lat: Number(item.lat),
      lon: Number(item.lon),
    }));
}

/**
 * Find nearby golf courses around (lat, lon) via Overpass (with mirror fallback).
 */
export async function findNearbyCourses(lat, lon, radiusM = 20000, fetchImpl = globalThis.fetch) {
  const ql = `[out:json][timeout:18];(way["leisure"="golf_course"](around:${Math.round(radiusM)},${lat},${lon});relation["leisure"="golf_course"](around:${Math.round(radiusM)},${lat},${lon}););out center 15;`;
  const data = await queryOverpassWithFallback(ql, fetchImpl);
  const seen = new Set();
  const out = [];
  for (const el of data.elements || []) {
    const c = el.center || (Number.isFinite(el.lat) ? { lat: el.lat, lon: el.lon } : null);
    const name = String(el.tags?.name || "").trim();
    if (!c || !name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const distKm = (computeGpsDistanceM({ lat, lon }, c) || 0) / 1000;
    out.push({
      id: `osm_${el.type}_${el.id}`,
      name,
      subtitle: `${distKm.toFixed(1)} km away`,
      lat: Number(c.lat),
      lon: Number(c.lon),
    });
  }
  return out.sort((a, b) => parseFloat(a.subtitle) - parseFloat(b.subtitle));
}

/**
 * Parse Overpass golf=green (+ optional tee, hole, bunker, water) elements into compact hole objects.
 * Basic stores green centres, tees, par, length & nearby hazard centroids (~2 KB for 18 holes);
 * Detailed also preserves green polygons for L3 directional F/M/B.
 */
export function parseOverpassGreens(elements, { detailed = false } = {}) {
  const greens = [];
  const tees = [];
  const holePaths = [];
  const hazards = [];

  for (const el of elements || []) {
    const gTag = String(el.tags?.golf || "").toLowerCase();
    const natTag = String(el.tags?.natural || "").toLowerCase();
    let center = el.center ? { lat: Number(el.center.lat), lon: Number(el.center.lon) } : null;
    let polygon = null;
    let geomPts = null;

    if (Array.isArray(el.geometry) && el.geometry.length >= 2) {
      geomPts = el.geometry
        .filter((g) => Number.isFinite(Number(g.lat)) && Number.isFinite(Number(g.lon)))
        .map((g) => ({ lat: Number(Number(g.lat).toFixed(6)), lon: Number(Number(g.lon).toFixed(6)) }));
      if (geomPts.length >= 2 && !center) {
        const avgLat = geomPts.reduce((a, p) => a + p.lat, 0) / geomPts.length;
        const avgLon = geomPts.reduce((a, p) => a + p.lon, 0) / geomPts.length;
        center = { lat: Number(avgLat.toFixed(6)), lon: Number(avgLon.toFixed(6)) };
      }
      if (geomPts.length >= 3 && detailed) polygon = geomPts;
    }
    if (!center && Number.isFinite(Number(el.lat)) && Number.isFinite(Number(el.lon))) {
      center = { lat: Number(Number(el.lat).toFixed(6)), lon: Number(Number(el.lon).toFixed(6)) };
    }
    if (!center) continue;

    const refNum = Number(String(el.tags?.ref || "").replace(/[^\d]/g, ""));
    const validRef = Number.isFinite(refNum) && refNum >= 1 && refNum <= 18 ? refNum : null;
    const parNum = Number(el.tags?.par);
    const validPar = Number.isFinite(parNum) && parNum >= 3 && parNum <= 5 ? parNum : null;

    if (gTag === "green") {
      greens.push({
        refNum: validRef,
        par: validPar || 4,
        center: { lat: Number(center.lat.toFixed(6)), lon: Number(center.lon.toFixed(6)) },
        ...(detailed && polygon ? { polygon } : {}),
      });
    } else if (gTag === "tee") {
      tees.push({ refNum: validRef, lat: center.lat, lon: center.lon });
    } else if (gTag === "hole" && geomPts && geomPts.length >= 2) {
      holePaths.push({
        refNum: validRef,
        par: validPar,
        start: geomPts[0],
        end: geomPts[geomPts.length - 1],
      });
    } else if (gTag === "bunker" || gTag === "water_hazard" || gTag === "lateral_water_hazard" || natTag === "water") {
      hazards.push({
        type: gTag === "bunker" ? "bunker" : "water",
        lat: Number(center.lat.toFixed(6)),
        lon: Number(center.lon.toFixed(6)),
      });
    }
  }

  // Assign hole numbers 1..18 cleanly (respect OSM `ref` if present, match holePaths to nearest green)
  const used = new Set();
  const holes = [];
  const unnumbered = [];
  for (const g of greens) {
    let ref = g.refNum;
    let par = g.par;
    let tee = null;

    // Match holePath whose end (or start) lands closest to this green (< 55m)
    let bestPath = null;
    let bestDist = 55;
    for (const hp of holePaths) {
      const dEnd = computeGpsDistanceM(g.center, hp.end) ?? 9999;
      const dStart = computeGpsDistanceM(g.center, hp.start) ?? 9999;
      const d = Math.min(dEnd, dStart);
      if (d < bestDist) {
        bestDist = d;
        bestPath = { hp, teePt: dEnd <= dStart ? hp.start : hp.end };
      }
    }
    if (bestPath) {
      if (!ref && bestPath.hp.refNum) ref = bestPath.hp.refNum;
      if (bestPath.hp.par) par = bestPath.hp.par;
      tee = bestPath.teePt;
    }

    if (ref && !used.has(ref)) {
      used.add(ref);
      holes.push({ hole: ref, par, tee, center: g.center, ...(g.polygon ? { polygon: g.polygon } : {}) });
    } else {
      unnumbered.push({ par, tee, center: g.center, ...(g.polygon ? { polygon: g.polygon } : {}) });
    }
  }
  let nextNum = 1;
  for (const g of unnumbered) {
    while (used.has(nextNum) && nextNum <= 18) nextNum++;
    if (nextNum > 18) break;
    used.add(nextNum);
    holes.push({ hole: nextNum, ...g });
  }
  holes.sort((a, b) => a.hole - b.hole);

  // Attach matching tees (by ref if missing) + nearest bunkers/water hazards (within 180m of green/corridor) + hole length
  for (const h of holes) {
    if (!h.tee) {
      const tRef = tees.find((t) => t.refNum === h.hole);
      if (tRef) h.tee = { lat: tRef.lat, lon: tRef.lon };
    }
    h.lengthM = h.tee ? computeGpsDistanceM(h.tee, h.center) : (h.par === 3 ? 155 : h.par === 5 ? 485 : 355);
    const nearHaz = hazards
      .map((hz) => ({ ...hz, distToGreenM: computeGpsDistanceM(hz, h.center) ?? 9999 }))
      .filter((hz) => hz.distToGreenM <= 165)
      .sort((a, b) => a.distToGreenM - b.distToGreenM)
      .slice(0, 6);
    if (nearHaz.length) h.hazards = nearHaz;
  }

  return holes;
}

/**
 * Download an 18-hole golf course from OSM Overpass in either Basic (~2 KB centres + tees/hazards)
 * or Detailed (`out center geom` green polygons for L3 directional F/M/B).
 */
export async function downloadCourseFromOsm(courseMeta, { detailed = false, fetchImpl = globalThis.fetch } = {}) {
  const lat = Number(courseMeta?.lat);
  const lon = Number(courseMeta?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    throw new Error("Missing course coordinates");
  }
  const greenOut = detailed ? "out center geom;" : "out center;";
  const ql =
    `[out:json][timeout:22];(` +
    `way["golf"="green"](around:1600,${lat},${lon});` +
    `relation["golf"="green"](around:1600,${lat},${lon});` +
    `way["golf"="hole"](around:1600,${lat},${lon});` +
    `way["golf"="tee"](around:1600,${lat},${lon});` +
    `way["golf"="bunker"](around:1600,${lat},${lon});` +
    `way["golf"="water_hazard"](around:1600,${lat},${lon});` +
    `way["natural"="water"](around:1600,${lat},${lon});` +
    `);${greenOut}`;
  const data = await queryOverpassWithFallback(ql, fetchImpl);
  const holes = parseOverpassGreens(data.elements, { detailed });
  return {
    id: courseMeta.id || `osm_${Date.now()}`,
    name: courseMeta.name || "Downloaded Course",
    lat,
    lon,
    mode: detailed ? "detailed" : "basic",
    holes,
  };
}

/**
 * Built-in offline demo hole so any player can test the Tap-to-Laser Hole Radar on the couch!
 */
export function buildSampleDemoCourse() {
  const tee = { lat: -33.8700, lon: 151.2093 };
  const center = { lat: -33.8669, lon: 151.2093 }; // ~345m straight North
  return {
    id: "demo_par4_radar",
    name: "Sample Par-4 Radar Demo",
    mode: "detailed",
    holes: [
      {
        hole: 1,
        par: 4,
        lengthM: 345,
        tee,
        center,
        polygon: [
          { lat: center.lat - 14 / 111133, lon: center.lon },
          { lat: center.lat + 14 / 111133, lon: center.lon },
          { lat: center.lat, lon: center.lon - 11 / 92400 },
          { lat: center.lat, lon: center.lon + 11 / 92400 },
        ],
        hazards: [
          { type: "bunker", lat: center.lat - 28 / 111133, lon: center.lon + 18 / 92400, distToGreenM: 33 },
          { type: "bunker", lat: center.lat - 120 / 111133, lon: center.lon - 22 / 92400, distToGreenM: 122 },
          { type: "water", lat: center.lat - 75 / 111133, lon: center.lon + 26 / 92400, distToGreenM: 79 },
        ],
      },
    ],
  };
}

/**
 * Encode an offline course pack into a compact URL-safe string for 1-tap sharing with mates!
 */
export function encodeCoursePack(course) {
  if (!course || !Array.isArray(course.holes)) return "";
  const compact = {
    v: 1,
    n: String(course.name || "Shared Course").slice(0, 60),
    m: course.mode === "detailed" ? "detailed" : "basic",
    h: course.holes.slice(0, 18).map((h) => ({
      i: h.hole,
      p: h.par || 4,
      c: [Number(h.center.lat.toFixed(6)), Number(h.center.lon.toFixed(6))],
      ...(h.tee ? { t: [Number(h.tee.lat.toFixed(6)), Number(h.tee.lon.toFixed(6))] } : {}),
      ...(Array.isArray(h.hazards) && h.hazards.length
        ? { z: h.hazards.slice(0, 5).map((hz) => [hz.type === "water" ? "w" : "b", Number(hz.lat.toFixed(6)), Number(hz.lon.toFixed(6))]) }
        : {}),
    })),
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeCoursePack(encodedOrJson) {
  const raw = String(encodedOrJson || "").trim();
  if (!raw) return null;
  let obj = null;
  try {
    if (raw.startsWith("{")) {
      obj = JSON.parse(raw);
    } else {
      const b64 = raw.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((raw.length + 3) % 4);
      const bin = atob(b64);
      const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
      obj = JSON.parse(new TextDecoder().decode(bytes));
    }
  } catch {
    return null;
  }
  if (!obj || typeof obj !== "object") return null;
  // Support already-expanded course JSON as well as compact pack
  if (Array.isArray(obj.holes)) return obj;
  if (!Array.isArray(obj.h) || !obj.h.length) return null;

  const holes = obj.h
    .filter((x) => Array.isArray(x.c) && x.c.length === 2)
    .map((x) => {
      const center = { lat: Number(x.c[0]), lon: Number(x.c[1]) };
      const tee = Array.isArray(x.t) && x.t.length === 2 ? { lat: Number(x.t[0]), lon: Number(x.t[1]) } : null;
      const hazards = Array.isArray(x.z)
        ? x.z.map((hz) => ({
            type: hz[0] === "w" ? "water" : "bunker",
            lat: Number(hz[1]),
            lon: Number(hz[2]),
            distToGreenM: computeGpsDistanceM({ lat: Number(hz[1]), lon: Number(hz[2]) }, center) ?? 0,
          }))
        : [];
      return {
        hole: Number(x.i) || 1,
        par: Number(x.p) || 4,
        lengthM: tee ? computeGpsDistanceM(tee, center) : 350,
        center,
        ...(tee ? { tee } : {}),
        ...(hazards.length ? { hazards } : {}),
      };
    })
    .sort((a, b) => a.hole - b.hole);

  if (!holes.length) return null;
  return {
    id: `shared_${Date.now()}`,
    name: String(obj.n || "Shared Course"),
    mode: obj.m === "detailed" ? "detailed" : "basic",
    holes,
  };
}

/**
 * Find the hole whose tee (or green) is closest to the player for smart Auto-Hole suggestion.
 */
export function findNearestHole(playerPos, course) {
  if (!playerPos || !course || !Array.isArray(course.holes) || !course.holes.length) return null;
  let best = null;
  let bestD = Infinity;
  for (const h of course.holes) {
    const dTee = h.tee ? (computeGpsDistanceM(playerPos, h.tee) ?? Infinity) : Infinity;
    const dGrn = h.center ? (computeGpsDistanceM(playerPos, h.center) ?? Infinity) : Infinity;
    const d = Math.min(dTee, dGrn);
    if (d < bestD) {
      bestD = d;
      best = { hole: h.hole, distM: d };
    }
  }
  return best;
}
