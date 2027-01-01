import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { SKILL_LEVELS, SIMPLE_TRICKY_LIES, SHORT_GAME_DRILLS, PRACTICE_REALITY_TIERS, BEGINNER_COACH_GUIDE } from "../src/golf-data.js";
import { computePracticeVsColdStats } from "../src/practice-tracker.js";
import { analyzeSwingPlainEnglish } from "../src/swing-coach.js";
import { BYRON_FAULTS, computeByronPose, computeShotTelemetry, ballFlightPos, project3D, getSwingPhaseLabel, IronByronSim } from "../src/iron-byron.js";
import { MIND_COACH_BENEFITS, ROUTINE_BOXES, computeRoutineProofStats, formatRelPar } from "../src/mind-coach.js";
import { CADDY_LIES, computeGpsDistanceM, computeCaddyRecommendation } from "../src/caddy.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

// 1. Validate zero personal names ("rusty", "geoff") and zero "mangrove" references across entire app
const forbidden = /\b(rusty|geoff|mangrove)\b/i;
for (const rel of ["index.html", "README.md", "manifest.webmanifest", "src/golf-data.js", "src/caddy.js", "src/practice-tracker.js", "src/swing-coach.js", "src/iron-byron.js", "src/mind-coach.js", "src/app.js"]) {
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
assert.ok(swSrc.includes("swing-lab-v19") && swSrc.includes("./src/mind-coach.js") && swSrc.includes("./src/caddy.js"), "Expected sw.js cache bumped to swing-lab-v19 with mind-coach.js & caddy.js");
assert.ok(html.includes('href="/social-golf-captain-app/"') && html.includes('id="linkSocialGolf"'), "Expected Social Golf Captain cross-link in Practice tab");
assert.ok(html.includes("Just Checking (No Specific Miss)") && html.includes('value="find_miss"'), "Expected Just Checking and Find My Miss options");
assert.ok(BEGINNER_COACH_GUIDE.length >= 6, "Expected full PGA Beginner Coach Guide chapters");
assert.ok(html.includes('id="btnOpenBeginnerGuide"') && html.includes('id="beginnerGuideModal"') && html.includes('id="btnShareSwing"') && html.includes('id="swingFeedbackModal"') && html.includes("From Hacker to Scratch"), "Expected v15 Hacker to Scratch tagline, Guide, Share & Feedback");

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
assert.ok(html.includes('id="holeStrip"') && html.includes('id="myRoutineCard"') && html.includes('id="mindBenefitsList"'));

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

console.log("ALL SWING LAB v19 PHONE APP TESTS PASSED! (Smart Caddy Tab, Plays-Like & GPS Math, Tricky Lies in Practice, AIron Brian v18, Mind Coach, Offline PWA)");
