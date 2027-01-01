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
 * Parse Overpass golf=green elements into compact hole objects.
 * Basic stores only { hole, par, center }; Detailed also keeps { polygon } (~12-24 pts per green).
 */
export function parseOverpassGreens(elements, { detailed = false } = {}) {
  const greens = [];
  for (const el of elements || []) {
    if (el.tags?.golf !== "green") continue;
    let center = el.center ? { lat: Number(el.center.lat), lon: Number(el.center.lon) } : null;
    let polygon = null;
    if (Array.isArray(el.geometry) && el.geometry.length >= 3) {
      const pts = el.geometry
        .filter((g) => Number.isFinite(Number(g.lat)) && Number.isFinite(Number(g.lon)))
        .map((g) => ({ lat: Number(Number(g.lat).toFixed(6)), lon: Number(Number(g.lon).toFixed(6)) }));
      if (pts.length >= 3) {
        if (!center) {
          const avgLat = pts.reduce((a, p) => a + p.lat, 0) / pts.length;
          const avgLon = pts.reduce((a, p) => a + p.lon, 0) / pts.length;
          center = { lat: Number(avgLat.toFixed(6)), lon: Number(avgLon.toFixed(6)) };
        }
        if (detailed) polygon = pts;
      }
    }
    if (!center) continue;
    const refNum = Number(String(el.tags?.ref || "").replace(/[^\d]/g, ""));
    const parNum = Number(el.tags?.par);
    greens.push({
      refNum: Number.isFinite(refNum) && refNum >= 1 && refNum <= 18 ? refNum : null,
      par: Number.isFinite(parNum) && parNum >= 3 && parNum <= 5 ? parNum : 4,
      center: { lat: Number(center.lat.toFixed(6)), lon: Number(center.lon.toFixed(6)) },
      ...(detailed && polygon ? { polygon } : {}),
    });
  }

  // Assign hole numbers 1..18 cleanly (respect OSM `ref` if present, fill remaining sequentially)
  const used = new Set();
  const holes = [];
  const unnumbered = [];
  for (const g of greens) {
    if (g.refNum && !used.has(g.refNum)) {
      used.add(g.refNum);
      holes.push({ hole: g.refNum, par: g.par, center: g.center, ...(g.polygon ? { polygon: g.polygon } : {}) });
    } else {
      unnumbered.push(g);
    }
  }
  let nextNum = 1;
  for (const g of unnumbered) {
    while (used.has(nextNum) && nextNum <= 18) nextNum++;
    if (nextNum > 18) break;
    used.add(nextNum);
    holes.push({ hole: nextNum, par: g.par, center: g.center, ...(g.polygon ? { polygon: g.polygon } : {}) });
  }
  holes.sort((a, b) => a.hole - b.hole);
  return holes;
}

/**
 * Download an 18-hole golf course from OSM Overpass in either Basic (~1 KB `out center`)
 * or Detailed (`out geom` green polygons for L3 directional F/M/B).
 */
export async function downloadCourseFromOsm(courseMeta, { detailed = false, fetchImpl = globalThis.fetch } = {}) {
  const lat = Number(courseMeta?.lat);
  const lon = Number(courseMeta?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    throw new Error("Missing course coordinates");
  }
  const outClause = detailed ? "out center geom;" : "out center;";
  const ql = `[out:json][timeout:20];(way["golf"="green"](around:1600,${lat},${lon});relation["golf"="green"](around:1600,${lat},${lon}););${outClause}`;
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
