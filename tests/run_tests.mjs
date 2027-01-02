import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { SKILL_LEVELS, SIMPLE_TRICKY_LIES, SHORT_GAME_DRILLS, PRACTICE_REALITY_TIERS, BEGINNER_COACH_GUIDE } from "../src/golf-data.js";
import { computePracticeVsColdStats } from "../src/practice-tracker.js";
import { analyzeSwingPlainEnglish } from "../src/swing-coach.js";
import { BYRON_FAULTS, computeByronPose, computeShotTelemetry, ballFlightPos, project3D, getSwingPhaseLabel, IronByronSim } from "../src/iron-byron.js";
import { MIND_COACH_BENEFITS, ROUTINE_BOXES, computeRoutineProofStats, formatRelPar, defaultShotRoutineData, computeShotRoutineStats, commitShotRoutineRound } from "../src/mind-coach.js";
import { CADDY_LIES, getLiesForTier, getNerdUnlockStatus, getCaddyTierConfig, computeGpsDistanceM, computeCaddyRecommendation } from "../src/caddy.js";
import { saveCourseToDb, loadSavedCourses, upsertCustomGreenCentre, computeHoleDistances, parseOverpassGreens, buildSampleDemoCourse, encodeCoursePack, decodeCoursePack, findNearestHole } from "../src/course-db.js";
import { buildHoleFrame, projectHolePointToCanvas, canvasPointToGps, computeLaserSplit, HoleRadarView } from "../src/hole-radar.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

// 1. Validate zero personal names ("rusty", "geoff"), zero "mangrove" refs, and zero third-party coach/brand names
const forbidden = /\b(rusty|geoff|mangrove|karl morris|vision54|rotella|operation 36|annika|sörenstam)\b/i;
for (const rel of ["index.html", "README.md", "manifest.webmanifest", "src/golf-data.js", "src/caddy.js", "src/course-db.js", "src/hole-radar.js", "src/practice-tracker.js", "src/swing-coach.js", "src/iron-byron.js", "src/mind-coach.js", "src/app.js"]) {
  const txt = fs.readFileSync(path.join(root, rel), "utf8");
  assert.equal(forbidden.test(txt), false, `Found personal/local reference in ${rel}`);
}

// 2. Validate 4 levels, 6 super-basic tricky lies (each with 3 simple fields), short game drills, practice tiers
assert.equal(SKILL_LEVELS.length, 4);
assert.equal(SIMPLE_TRICKY_LIES.length, 6);
for (const lie of SIMPLE_TRICKY_LIES) {
  assert.ok(lie.setup && lie.aim && lie.feel, `${lie.title} must have setup, aim, feel`);
}
assert.ok(SHORT_GAME_DRILLS.length >= 4);
assert.equal(PRACTICE_REALITY_TIERS.length, 3);

// 3. Validate Practice vs. Cold Round side-by-side math (including 9-hole normalization)
const stats = computePracticeVsColdStats([
  { score: 94, holes: 18, practiced: false },
  { score: 48, holes: 9, practiced: false }, // 96 eq18 -> cold avg 95.0
  { score: 82, holes: 18, practiced: true },
  { score: 42, holes: 9, practiced: true },  // 84 eq18 -> practiced avg 83.0
]);
assert.equal(stats.avgCold, 95.0);
assert.equal(stats.avgPracticed, 83.0);
assert.equal(stats.strokesSaved, 12.0);

// 4. Validate Offline Plain-English Coach
const review = await analyzeSwingPlainEnglish({ club: "7-Iron", miss: "Slice / Push Right", levelName: "Level 0" });
assert.ok(review.text.includes("Plain-English Fix"));
assert.ok(review.text.includes("Finish Feel"));

// 5. Offline PWA & Video Library + Trimmer check (zero external CDNs in index.html)
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
assert.ok(!/https?:\/\//i.test(html), "index.html must have zero external CDNs");
assert.ok(html.includes('id="videoLibraryInput" type="file" accept="video/*"'), "Library upload must NOT force capture=environment");
assert.ok(html.includes('id="trimStart"') && html.includes('id="trimEnd"'), "Expected on-device video swing trimmer");
assert.ok(html.includes('id="byronCanvas"'), "Expected AI Iron Byron simulator canvas");
assert.ok(html.includes('id="domHandSel"') && html.includes('id="domEyeSel"'), "Expected Dominant Hand & Eye biomechanics selectors");
assert.ok(html.includes('id="byronCamSel"') && html.includes('id="byronLookSel"') && html.includes('width="720"'), "Expected 3D AIron Brian camera/look controls and Retina 720 canvas");
assert.ok(html.includes("AIron Brian") && !/Iron Byron/i.test(html), "Expected AIron Brian branding with zero Iron Byron trademark text in index.html");
const swSrc = fs.readFileSync(path.join(root, "sw.js"), "utf8");
assert.ok(swSrc.includes("swing-lab-v27") && swSrc.includes("./src/mind-coach.js") && swSrc.includes("./src/caddy.js") && swSrc.includes("./src/course-db.js") && swSrc.includes("./src/hole-radar.js"), "Expected sw.js cache bumped to swing-lab-v27 with hole-radar.js");
assert.ok(swSrc.includes("if (url.origin !== self.location.origin) return;"), "Service worker must NOT intercept external OSM requests");
assert.ok(html.includes('href="/social-golf-captain-app/"') && html.includes('id="linkSocialGolf"'), "Expected Social Golf Captain cross-link in Practice tab");
assert.ok(html.includes("Just Checking (No Specific Miss)") && html.includes('value="find_miss"'), "Expected Just Checking and Find My Miss options");
assert.ok(BEGINNER_COACH_GUIDE.length >= 6, "Expected full PGA Beginner Coach Guide chapters");
assert.ok(html.includes('id="btnOpenBeginnerGuide"') && html.includes('id="beginnerGuideModal"') && html.includes('id="btnShareSwing"') && html.includes('id="swingFeedbackModal"') && html.includes("How Low Can You Go") && !html.includes("Hacker to Scratch"), "Expected Swing Lab — How Low Can You Go branding, Guide, Share & Feedback");

// 6. Validate AI Iron Byron 3D kinematics (Perfect vs Fault vs Exaggerate + both cameras + both clubs)
assert.equal(Object.keys(BYRON_FAULTS).length, 4);
const pPerf = computeByronPose(0.58, "Slice / Push Right", "perfect");
const pFault = computeByronPose(0.58, "Slice / Push Right", "fault");
const pExag = computeByronPose(0.58, "Slice / Push Right", "exaggerate");
assert.ok(pFault.club.x > pPerf.club.x, "Slice fault must cast clubhead outward vs perfect");
assert.ok(pExag.club.x < pPerf.club.x, "Exaggerate cure must drop clubhead deeper inside vs perfect");
const pAddr = computeByronPose(0.0, "Slice / Push Right", "perfect");
const pBack20 = computeByronPose(0.20, "Slice / Push Right", "perfect");
assert.ok(pBack20.club.x < pAddr.club.x - 100, "Backswing must sweep wide backward away from target first, not forward");
assert.equal(getSwingPhaseLabel(0.66), "5. IMPACT!");

for (const cam of ["face_on", "dtl"]) {
  for (const club of ["7-Iron", "Driver"]) {
    for (const t of [0.0, 0.38, 0.66, 0.94]) {
      const p = computeByronPose(t, "Slice / Push Right", "perfect", { camera: cam, clubType: club });
      assert.ok(p.p2d.leftElbow && p.p2d.rightElbow && p.p2d.leftKnee && p.p2d.rightKnee && p.p2d.leftShoulder && p.p2d.rightShoulder);
      assert.ok(Number.isFinite(p.metrics.xFactorDeg));
      assert.ok(p.head.y < p.shoulder.y && p.shoulder.y < p.hip.y && p.hip.y < p.groundY, `Anatomy ordering failed at t=${t}, cam=${cam}, club=${club}`);
    }
  }
}

// 7. Validate IronByronSim.draw() executes cleanly with zero runtime errors across all modes/looks/cameras
const noopGrad = () => ({ addColorStop() {} });
const mockCtx = {
  clearRect() {}, fillRect() {}, strokeRect() {}, beginPath() {}, closePath() {},
  moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, quadraticCurveTo() {}, roundRect() {}, rect() {},
  fill() {}, stroke() {}, save() {}, restore() {}, translate() {}, scale() {}, drawImage() {}, fillText() {},
  createLinearGradient: noopGrad, createRadialGradient: noopGrad,
};
globalThis.document = { createElement: () => ({ width: 720, height: 480, getContext: () => mockCtx }) };
const sim = new IronByronSim({ width: 720, height: 480, getContext: () => mockCtx });
for (const mode of ["compare", "exaggerate", "perfect"]) {
  for (const look of ["pro", "cyber"]) {
    for (const camera of ["face_on", "dtl"]) {
      for (const clubType of ["7-Iron", "Driver"]) {
        sim.mode = mode; sim.look = look; sim.camera = camera; sim.clubType = clubType;
        for (const t of [0.0, 0.38, 0.58, 0.66, 0.72, 0.94]) {
          sim.t = t;
          sim.draw();
        }
      }
    }
  }
}

// 7b. Validate v17 Toptracer ball flight, club-scaled carry, landing bounce, DTL perspective shrinking & DTL clubhead headroom
const telDrv = computeShotTelemetry("Driver", "Slice / Push Right", "perfect");
const telHyb = computeShotTelemetry("Hybrid", "Slice / Push Right", "perfect");
const tel7i = computeShotTelemetry("7-Iron", "Slice / Push Right", "perfect");
const telPW = computeShotTelemetry("Pitching Wedge", "Slice / Push Right", "perfect");
const telSW = computeShotTelemetry("Sand Wedge", "Slice / Push Right", "perfect");
assert.ok(telDrv.carryM >= 230 && telDrv.carryM > telHyb.carryM && telHyb.carryM > tel7i.carryM && tel7i.carryM > telPW.carryM && telPW.carryM > telSW.carryM);
assert.equal(tel7i.label, "🟢 152m · Straight");

const telSlice = computeShotTelemetry("7-Iron", "Slice / Push Right", "fault");
const telHook = computeShotTelemetry("7-Iron", "Hook / Pull Left", "fault");
const telFat = computeShotTelemetry("7-Iron", "Fat / Chunky", "fault");
const telThin = computeShotTelemetry("7-Iron", "Thin / Topped", "fault");
assert.ok(telSlice.lateral3D > 0 && telSlice.label.includes("🔴") && telSlice.label.includes("Right"));
assert.ok(telHook.lateral3D < 0 && telHook.label.includes("🔴") && telHook.label.includes("Left"));
assert.ok(telFat.carryM < tel7i.carryM * 0.55 && telThin.apex3D < tel7i.apex3D * 0.25);

// Landing bounce & DTL perspective shrinking
const dtlPose = computeByronPose(0.66, "Slice / Push Right", "perfect", { camera: "dtl", clubType: "7-Iron" });
const bStart = ballFlightPos(dtlPose.joints3D.ball, 0.0, tel7i);
const bApex = ballFlightPos(dtlPose.joints3D.ball, 0.42, tel7i);
const bLand = ballFlightPos(dtlPose.joints3D.ball, 0.84, tel7i);
const bBounce = ballFlightPos(dtlPose.joints3D.ball, 0.892, tel7i);
assert.ok(bApex[1] > 4.0, `7-Iron apex should clear 4m visually, got ${bApex[1]}`);
assert.ok(bLand[1] < 0.1, `Ball must touch down at u=0.84, got y=${bLand[1]}`);
assert.ok(bBounce[1] > bLand[1] + 0.15, `Ball must bounce upward after touchdown, got ${bBounce[1]}`);
const pStart = project3D(bStart, dtlPose.rig);
const pLand = project3D(bLand, dtlPose.rig);
assert.ok(pLand.s < pStart.s * 0.45, `DTL ball must shrink in 3D perspective (start=${pStart.s.toFixed(1)}, land=${pLand.s.toFixed(1)})`);

// DTL camera headroom check: clubhead must NEVER clip off top edge (y > 12px) even for Driver at top of backswing!
for (const club of ["7-Iron", "Driver"]) {
  for (let step = 0; step <= 25; step++) {
    const t = step / 25;
    const p = computeByronPose(t, "Slice / Push Right", "perfect", { camera: "dtl", clubType: club, width: 720, height: 480 });
    assert.ok(p.club.y > 12, `DTL clubhead clipped top edge for ${club} at t=${t.toFixed(2)}: club.y=${p.club.y.toFixed(1)}`);
  }
}

// Balanced finish hold (~1.25s) & Carry HUD text rendered post-impact
assert.ok(sim.finishHoldSec >= 1.2, `Expected >=1.2s finish hold, got ${sim.finishHoldSec}`);
const drawnTexts = [];
const hudCtx = { ...mockCtx, fillText(txt) { drawnTexts.push(String(txt)); } };
const hudSim = new IronByronSim({ width: 720, height: 480, getContext: () => hudCtx });
hudSim.mode = "perfect"; hudSim.camera = "dtl"; hudSim.clubType = "7-Iron"; hudSim.t = 1.0; hudSim._finishHold = 1.2;
hudSim.draw();
assert.ok(drawnTexts.some((s) => s.includes("🟢 152m · Straight")), `Expected green Carry HUD readout, saw: ${drawnTexts.join(" | ")}`);
drawnTexts.length = 0;
hudSim.mode = "compare"; hudSim.missType = "Slice / Push Right";
hudSim.draw();
assert.ok(drawnTexts.some((s) => s.includes("🔴 128m · 24m Right")), `Expected red Slice Carry HUD readout, saw: ${drawnTexts.join(" | ")}`);

// 7c. Validate v18 smooth impact-to-extension continuity (zero snap/jump around t = 0.665) & Face-On on-canvas flight
for (const camera of ["face_on", "dtl"]) {
  for (const clubType of ["7-Iron", "Driver"]) {
    let prev = null;
    for (let step = 56; step <= 80; step++) {
      const t = step / 100;
      const cur = computeByronPose(t, "Slice / Push Right", "perfect", { camera, clubType, width: 720, height: 480 });
      if (prev) {
        const dHand = Math.hypot(cur.hand.x - prev.hand.x, cur.hand.y - prev.hand.y);
        const dClub = Math.hypot(cur.club.x - prev.club.x, cur.club.y - prev.club.y);
        const dElbL = Math.hypot(cur.p2d.leftElbow.x - prev.p2d.leftElbow.x, cur.p2d.leftElbow.y - prev.p2d.leftElbow.y);
        const dElbR = Math.hypot(cur.p2d.rightElbow.x - prev.p2d.rightElbow.x, cur.p2d.rightElbow.y - prev.p2d.rightElbow.y);
        assert.ok(dHand < 26, `Sudden hand jump at t=${t.toFixed(2)} (${camera}/${clubType}): dHand=${dHand.toFixed(1)}px`);
        assert.ok(dClub < 65, `Sudden clubhead jump at t=${t.toFixed(2)} (${camera}/${clubType}): dClub=${dClub.toFixed(1)}px`);
        assert.ok(dElbL < 22 && dElbR < 22, `Sudden elbow flip at t=${t.toFixed(2)} (${camera}/${clubType}): dElbL=${dElbL.toFixed(1)}, dElbR=${dElbR.toFixed(1)}`);
      }
      prev = cur;
    }
  }
}

// Face-On 3/4 ball flight & glowing Toptracer stay strictly on-canvas toward target side across all clubs & misses
const foPose = computeByronPose(0.665, "Slice / Push Right", "perfect", { camera: "face_on", clubType: "7-Iron", width: 720, height: 480 });
for (const clubType of ["Driver", "7-Iron", "Pitching Wedge", "Sand Wedge"]) {
  for (const [missType, variant] of [
    ["Slice / Push Right", "perfect"],
    ["Slice / Push Right", "fault"],
    ["Hook / Pull Left", "fault"],
    ["Fat / Chunky", "fault"],
    ["Thin / Topped", "fault"],
  ]) {
    const tel = computeShotTelemetry(clubType, missType, variant);
    const b0 = ballFlightPos(foPose.joints3D.ball, 0, tel, "face_on");
    assert.deepEqual(b0, foPose.joints3D.ball, "Ball must spawn at exact impact position with zero teleport");
    const p0 = project3D(b0, foPose.rig);
    let minY = Infinity;
    for (let i = 0; i <= 25; i++) {
      const u = i / 25;
      const pt = project3D(ballFlightPos(foPose.joints3D.ball, u, tel, "face_on"), foPose.rig);
      minY = Math.min(minY, pt.y);
      assert.ok(pt.x >= 20 && pt.x <= 705, `Face-On tracer x off-canvas (${clubType}/${missType}/${variant} u=${u}): x=${pt.x.toFixed(1)}`);
      assert.ok(pt.y >= 8 && pt.y <= 468, `Face-On tracer y off-canvas (${clubType}/${missType}/${variant} u=${u}): y=${pt.y.toFixed(1)}`);
    }
    const pEnd = project3D(ballFlightPos(foPose.joints3D.ball, 1.0, tel, "face_on"), foPose.rig);
    assert.ok(pEnd.x > p0.x + 45, `Face-On ball must travel clearly toward target side (${clubType}/${missType}/${variant}): start=${p0.x.toFixed(1)}, end=${pEnd.x.toFixed(1)}`);
    assert.ok(pEnd.s < p0.s * 0.65, `Face-On ball must shrink in perspective as it flies toward flag (${clubType}/${missType}/${variant})`);
    assert.ok(minY < p0.y - 20, `Face-On ball must arc upward visibly (${clubType}/${missType}/${variant})`);
  }
}

// 8. Validate Mind Coach Guide & Hole-by-Hole Routine Proof math
assert.equal(MIND_COACH_BENEFITS.length, 4);
assert.equal(ROUTINE_BOXES.length, 3);
const mStats = computeRoutineProofStats([
  { hole: 1, usedRoutine: true, relPar: 0 },
  { hole: 2, usedRoutine: true, relPar: 1 },   // used avg = +0.5, Par+ = 50%, Dbl+ = 0%
  { hole: 3, usedRoutine: false, relPar: 2 },
  { hole: 4, usedRoutine: false, relPar: 1 },  // skipped avg = +1.5, Par+ = 0%, Dbl+ = 50%
]);
assert.equal(mStats.usedAvgRelPar, 0.5);
assert.equal(mStats.skippedAvgRelPar, 1.5);
assert.equal(mStats.usedParOrBetterPct, 50);
assert.equal(mStats.skippedBlowUpPct, 50);
assert.equal(mStats.adherencePct, 50);
assert.equal(mStats.strokesSavedPer18, 18.0);
assert.equal(formatRelPar(0), "E");
assert.equal(formatRelPar(2), "+2");
assert.ok(!html.includes('id="holeStrip"') && html.includes('id="btnJumpCaddyRoutine"') && html.includes('id="myRoutineCard"') && html.includes('id="mindBenefitsList"'));

// 9. Validate v19 Tab Restructure (Tab 2 = 📍 Caddy, Tricky Lies 3-rule guide moved inside 📊 Practice, GPS & Plays-Like math)
assert.ok(html.includes('data-tab="tab-caddy"') && html.includes('id="tab-caddy"') && !html.includes('id="tab-lies"'), "Expected Tab 2 renamed to Caddy (#tab-caddy) and #tab-lies removed");
const practiceTabIdx = html.indexOf('id="tab-practice"');
const shortTabIdx = html.indexOf('id="tab-short"');
const trickyBoxIdx = html.indexOf('id="practiceTrickyLiesBox"');
assert.ok(trickyBoxIdx > practiceTabIdx && trickyBoxIdx < shortTabIdx, "Full 3-rule Tricky Lies guide must live inside #tab-practice");
assert.ok(html.includes('id="caddyLieChips"') && html.includes('id="caddyCueBox"') && html.includes('id="btnCaddyMarkPin"'));

assert.deepEqual(CADDY_LIES.map((l) => l.label), ["Flat", "Above Feet", "Below Feet", "Uphill", "Downhill", "Thick Rough", "Bunker"]);
const flatRec = computeCaddyRecommendation({ rawDistM: 145, lieId: "flat" });
assert.equal(flatRec.playsLikeM, 145);
assert.equal(flatRec.guideLieId, null);

const upRec = computeCaddyRecommendation({ rawDistM: 145, lieId: "uphill" });
assert.ok(upRec.playsLikeM > flatRec.playsLikeM, `Uphill must play longer than flat (${upRec.playsLikeM} vs ${flatRec.playsLikeM})`);
assert.equal(upRec.guideLieId, "uphill");

const downRec = computeCaddyRecommendation({ rawDistM: 145, lieId: "downhill" });
assert.ok(downRec.playsLikeM < flatRec.playsLikeM, `Downhill must play shorter than flat (${downRec.playsLikeM} vs ${downRec.playsLikeM})`);
assert.equal(downRec.guideLieId, "downhill");

const roughRec = computeCaddyRecommendation({ rawDistM: 185, lieId: "rough" });
assert.ok(roughRec.clubCarryM <= 150, `Thick Rough must cap club recommendation to lofted iron (<= 150m), got ${roughRec.clubName}`);
assert.equal(roughRec.guideLieId, "rough");

const bunkerRec = computeCaddyRecommendation({ rawDistM: 20, lieId: "bunker" });
assert.ok(bunkerRec.clubName.includes("Sand Wedge"));
assert.equal(bunkerRec.guideLieId, "bunker");

const leftyAbove = computeCaddyRecommendation({ rawDistM: 145, lieId: "above", swingSide: "Left" });
assert.ok(leftyAbove.setupCue.includes("LEFT"), "Left-handed Above Feet cue should flip aim to LEFT");

const gpsM = computeGpsDistanceM({ lat: -33.8688, lon: 151.2093 }, { lat: -33.8675, lon: 151.2093 });
assert.ok(gpsM >= 140 && gpsM <= 150, `Expected ~145m Haversine distance, got ${gpsM}m`);

// 10. Validate v20 Level-Gated Progressive Disclosure (L0->L3), Earned 3-Check Nerd Mode Gate + Settings Override,
//     and Basic (~1 KB centre ±10m) vs Detailed (directional green polygon) Offline Course Database
const tL0 = getCaddyTierConfig(0, false);
assert.equal(tL0.showFmb, false);
assert.equal(tL0.showPlaysLike, false);
assert.equal(tL0.showLies, false);
assert.equal(tL0.showWind, false);
assert.equal(tL0.showElev, false);
assert.equal(tL0.showBag, false);
assert.equal(tL0.detailedMapping, false);

const tL1 = getCaddyTierConfig(1, false);
assert.equal(tL1.showFmb, true);
assert.equal(tL1.showLies, true);
assert.equal(tL1.showWind, false);
assert.equal(tL1.showBag, false);
assert.deepEqual(getLiesForTier(1).map((l) => l.label), ["Flat", "Slope", "Rough", "Bunker"]);

const tL2 = getCaddyTierConfig(2, false);
assert.equal(tL2.showWind, true);
assert.equal(tL2.showWindSpeed, false);
assert.equal(tL2.showElev, true);
assert.equal(tL2.showGpsMark, true);
assert.equal(tL2.showBag, true);
assert.equal(tL2.detailedMapping, false);

// L3 locked when Nerd Mode not unlocked -> falls back cleanly to L2 with lockedL3=true
const tL3Locked = getCaddyTierConfig(3, false);
assert.equal(tL3Locked.lockedL3, true);
assert.equal(tL3Locked.effectiveLevel, 2);
assert.equal(tL3Locked.detailedMapping, false);

// L3 unlocked -> full km/h wind, all 7 tricky lies, full breakdown & Detailed green mapping!
const tL3Open = getCaddyTierConfig(3, true);
assert.equal(tL3Open.lockedL3, false);
assert.equal(tL3Open.effectiveLevel, 3);
assert.equal(tL3Open.showWindSpeed, true);
assert.equal(tL3Open.showBreakdown, true);
assert.equal(tL3Open.detailedMapping, true);
assert.equal(getLiesForTier(3).length, 7);

// Earned 3-Gate Nerd Mode unlock logic + Coach/Pro Override in Settings
assert.equal(getNerdUnlockStatus({ swingPassed: false, practicePassed: false, courseResultPassed: false, coachOverride: false }).unlocked, false);
assert.equal(getNerdUnlockStatus({ swingPassed: true, practicePassed: true, courseResultPassed: false, coachOverride: false }).passedCount, 2);
assert.equal(getNerdUnlockStatus({ swingPassed: true, practicePassed: true, courseResultPassed: false, coachOverride: false }).unlocked, false);
assert.equal(getNerdUnlockStatus({ swingPassed: true, practicePassed: true, courseResultPassed: true, coachOverride: false }).unlocked, true);
const overrideSt = getNerdUnlockStatus({ swingPassed: false, practicePassed: false, courseResultPassed: false, coachOverride: true });
assert.equal(overrideSt.unlocked, true);
assert.equal(overrideSt.isOverride, true);
assert.ok(html.includes('id="coachOverrideChk"') && html.includes('id="courseGpsBar"') && html.includes('id="btnNerdGatePill"'));

// Basic (centre ±10m) vs Detailed (directional green polygon along approach vector) + Offline Storage
const memStore = (() => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
})();
const customCourse = upsertCustomGreenCentre(null, 1, { lat: -33.8675, lon: 151.2093 });
saveCourseToDb(customCourse, memStore);
const reloadedCourses = loadSavedCourses(memStore);
assert.equal(reloadedCourses.length, 1);
assert.equal(reloadedCourses[0].holes[0].hole, 1);

// Build an elongated 30m-deep N-S green (center at -33.8675, front edge -15m south, back edge +15m north; only 8m wide E-W)
const elongatedGreen = {
  hole: 1,
  par: 4,
  center: { lat: -33.8675, lon: 151.2093 },
  polygon: [
    { lat: -33.8675 - 15 / 111133, lon: 151.2093 }, // South edge (15m closer to South player)
    { lat: -33.8675 + 15 / 111133, lon: 151.2093 }, // North edge (15m deeper from South player)
    { lat: -33.8675, lon: 151.2093 - 4 / 92400 },   // West edge (4m wide)
    { lat: -33.8675, lon: 151.2093 + 4 / 92400 },   // East edge (4m wide)
  ],
};
const southPlayer = { lat: -33.8688, lon: 151.2093 }; // Approaching from straight South (~145m)
const eastPlayer = { lat: -33.8675, lon: 151.2109 };  // Approaching from straight East (~148m, across the narrow 8m axis!)

const basicD = computeHoleDistances(southPlayer, elongatedGreen, { detailed: false });
assert.equal(basicD.mode, "basic");
assert.equal(basicD.front, basicD.middle - 10);
assert.equal(basicD.back, basicD.middle + 10);

const detSouth = computeHoleDistances(southPlayer, elongatedGreen, { detailed: true });
assert.equal(detSouth.mode, "detailed");
assert.ok(detSouth.back - detSouth.front >= 28 && detSouth.back - detSouth.front <= 32, `Approaching N-S should see ~30m deep green, got ${detSouth.back - detSouth.front}m`);

const detEast = computeHoleDistances(eastPlayer, elongatedGreen, { detailed: true });
assert.equal(detEast.mode, "detailed");
assert.ok(detEast.back - detEast.front >= 6 && detEast.back - detEast.front <= 10, `Approaching E-W across narrow side should see ~8m depth, got ${detEast.back - detEast.front}m`);

// Verify Overpass Basic parser stays lightweight (~1 KB for 18 holes)
const mockOsmElements = Array.from({ length: 18 }, (_, i) => ({
  type: "way",
  id: 1000 + i,
  tags: { golf: "green", ref: String(i + 1), par: "4" },
  center: { lat: -33.86 + i * 0.001, lon: 151.20 + i * 0.001 },
}));
const parsed18 = parseOverpassGreens(mockOsmElements, { detailed: false });
assert.equal(parsed18.length, 18);
assert.ok(JSON.stringify(parsed18).length < 1800, `Basic 18-hole course should stay ultra-compact (~1 KB), got ${JSON.stringify(parsed18).length} bytes`);

// 11. Validate v23/v24 On-Course Caddy 3-Word Anchor, Shot-by-Shot Green YES / Red NO Routine Tally, Clean Topbar Hide & Box Breathe Reminder
assert.ok(html.includes('id="appTopbar"') && html.includes('id="bioProfileWrap"') && html.includes('id="caddyMindCard"') && html.includes('id="btnShotYes"') && html.includes('id="btnShotNo"') && html.includes('id="btnSaveShotRound"') && html.includes('id="btnCaddyBreathe"') && html.includes('id="caddyLevelQuickSel"'));
let sr = defaultShotRoutineData();
assert.equal(sr.anchor, "Coil · Finish · Hold");
sr.currentShots.push(true, true, false, true); // 3 YES, 1 NO -> 75%
const srSt = computeShotRoutineStats(sr.currentShots, sr.savedRounds);
assert.equal(srSt.yes, 3);
assert.equal(srSt.no, 1);
assert.equal(srSt.total, 4);
assert.equal(srSt.pct, 75);
const committed = commitShotRoutineRound(sr, "Local Park");
assert.equal(committed.saved.pct, 75);
assert.equal(committed.data.currentShots.length, 0);
assert.equal(committed.data.savedRounds.length, 1);
assert.equal(computeShotRoutineStats([], committed.data.savedRounds).bestSavedPct, 75);

// 12. Validate v26 Live Walk GPS, Overhead Tap-to-Laser Hole Radar, Hazard Extraction & Shareable Course Packs
assert.ok(html.includes('id="btnToggleLiveWalkGps"') && html.includes('id="holeRadarCanvas"') && html.includes('id="btnShareCoursePack"') && html.includes('id="btnLoadDemoCourse"'));
const demoCourse = buildSampleDemoCourse();
assert.equal(demoCourse.holes.length, 1);
assert.ok(demoCourse.holes[0].hazards.length >= 2);
const packStr = encodeCoursePack(demoCourse);
const decodedPack = decodeCoursePack(packStr);
assert.equal(decodedPack.name, demoCourse.name);
assert.equal(decodedPack.holes.length, 1);
assert.equal(decodedPack.holes[0].par, 4);
assert.equal(decodedPack.holes[0].hazards.length, 3);

// Overhead hole frame round-trip + Tap-to-Laser distance split
const h1 = demoCourse.holes[0];
const frame = buildHoleFrame(h1.tee, h1.center, 360, 360);
const midLat = (h1.tee.lat + h1.center.lat) / 2;
const midGps = { lat: midLat, lon: h1.tee.lon };
const midPx = projectHolePointToCanvas(midGps, frame);
const roundTripGps = canvasPointToGps(midPx.x, midPx.y, frame);
assert.ok(Math.abs(roundTripGps.lat - midGps.lat) < 0.0001 && Math.abs(roundTripGps.lon - midGps.lon) < 0.0001, "Hole radar projection round-trip failed");

const laserSplit = computeLaserSplit(h1.tee, midGps, h1.center);
assert.ok(laserSplit.toSpotM >= 165 && laserSplit.toSpotM <= 180, `Expected ~172m to midpoint layup, got ${laserSplit.toSpotM}m`);
assert.ok(laserSplit.toGreenM >= 165 && laserSplit.toGreenM <= 180, `Expected ~172m left to green, got ${laserSplit.toGreenM}m`);

// Nearest hole auto-detection
const nearH = findNearestHole(h1.tee, demoCourse);
assert.equal(nearH.hole, 1);
assert.equal(nearH.distM, 0);

// HoleRadarView draws & handles tap cleanly with zero runtime errors
const radarCtx = { ...mockCtx, setLineDash() {} };
const radar = new HoleRadarView({ width: 360, height: 360, getContext: () => radarCtx });
radar.setState({ hole: h1, playerPos: h1.tee });
const tapHit = radar.handleCanvasTap(180, 190);
assert.ok(tapHit && tapHit.split && tapHit.split.toSpotM > 50 && tapHit.split.toGreenM > 50);

// v27 Off-Course Preview Guard: when player GPS is 2.5 km away, Radar cleanly anchors at Hole Tee (not 2.5 km away!)
radar.setState({ hole: h1, playerPos: { lat: h1.center.lat - 0.023, lon: h1.center.lon } });
assert.ok(radar.frame.spanM < 400, `Off-course preview must anchor at Tee (~345m), not stretch 2.5km! got ${radar.frame.spanM.toFixed(0)}m`);

console.log("ALL SWING LAB v27 PHONE APP TESTS PASSED! (Off-Course Tee Preview Guard, Live Walk GPS, Overhead Tap-to-Laser Hole Radar, Shareable Course Packs, AIron Brian v18)");
