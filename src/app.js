import {
  SKILL_LEVELS,
  SIMPLE_TRICKY_LIES,
  SHORT_GAME_DRILLS,
  PRACTICE_REALITY_TIERS,
  BEGINNER_COACH_GUIDE,
} from "./golf-data.js";
import {
  loadTrackerData,
  saveTrackerData,
  computePracticeVsColdStats,
} from "./practice-tracker.js";
import {
  loadSavedSwings,
  saveSwingToLocker,
  extractFourPhaseFrames,
  analyzeSwingPlainEnglish,
} from "./swing-coach.js";
import { BYRON_FAULTS, IronByronSim } from "./iron-byron.js";
import {
  MIND_COACH_BENEFITS,
  ROUTINE_BOXES,
  ROUTINE_OPTIONS,
  loadMindData,
  saveMindData,
  computeRoutineProofStats,
  formatRelPar,
  loadShotRoutineData,
  saveShotRoutineData,
  computeShotRoutineStats,
  commitShotRoutineRound,
} from "./mind-coach.js";
import {
  DEFAULT_BAG,
  getLiesForTier,
  loadNerdUnlocks,
  saveNerdUnlocks,
  getNerdUnlockStatus,
  getCaddyTierConfig,
  loadCaddyBag,
  saveCaddyBag,
  computeGpsDistanceM,
  computeCaddyRecommendation,
} from "./caddy.js";
import {
  loadSavedCourses,
  saveCourseToDb,
  getActiveCourseId,
  setActiveCourseId,
  upsertCustomGreenCentre,
  computeHoleDistances,
  searchCoursesByName,
  findNearbyCourses,
  downloadCourseFromOsm,
  buildSampleDemoCourse,
  encodeCoursePack,
  decodeCoursePack,
  findNearestHole,
} from "./course-db.js";
import { HoleRadarView, OFF_COURSE_THRESHOLD_M } from "./hole-radar.js";

const PROFILE_KEY = "swinglab_dom_profile_v1";
let activeLevelIdx = 0;
let activeLieId = SIMPLE_TRICKY_LIES[0].id;
let tracker = loadTrackerData();
let breathTimer = null;

function loadDomProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return { swingSide: "Right", domHand: "Left", domEye: "Left" };
}

let domProfile = loadDomProfile();
const swingSideSel = document.getElementById("swingSideSel");
const domHandSel = document.getElementById("domHandSel");
const domEyeSel = document.getElementById("domEyeSel");
const domProfileCue = document.getElementById("domProfileCue");

function renderDomProfile() {
  swingSideSel.value = domProfile.swingSide;
  domHandSel.value = domProfile.domHand;
  domEyeSel.value = domProfile.domEye;
  const crossEye = domProfile.swingSide !== domProfile.domEye;
  const leadHandDom = domProfile.swingSide !== domProfile.domHand;
  const eyeTip = crossEye
    ? `Cross-Dominant Front Eye (${domProfile.domEye} Eye / ${domProfile.swingSide} Swing — like many Major champions!): Great view of the target! Allow a slight head swivel on the backswing and lock your eye <strong>1 inch (2.5 cm) IN FRONT of the ball on irons</strong> to compress ball-first.`
    : `Same-Side Dominant Eye (${domProfile.domEye} Eye / ${domProfile.swingSide} Swing): Keep your head steady and focus <strong>1 inch (2.5 cm) IN FRONT of the ball on irons</strong> so your swing bottoms out cleanly ahead of the ball.`;
  const handTip = leadHandDom
    ? `Lead-Arm Power (${domProfile.domHand} Hand): Let your strong lead arm pull the handle through impact instead of pushing with your trail hand!`
    : `Trail-Hand Dominant (${domProfile.domHand} Hand): Keep your trail grip light (4/10) so it doesn't overpower and flip the clubface shut.`;
  domProfileCue.innerHTML = `<strong>👁️ Biomechanics Profile · ${domProfile.swingSide} Swing · ${domProfile.domHand} Hand · ${domProfile.domEye} Eye</strong>${eyeTip}<div style="margin-top:3px;color:#6ee7b7;">${handTip}</div>`;
}

[swingSideSel, domHandSel, domEyeSel].forEach((el) => {
  el.addEventListener("change", () => {
    domProfile = {
      swingSide: swingSideSel.value,
      domHand: domHandSel.value,
      domEye: domEyeSel.value,
    };
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(domProfile)); } catch (_) {}
    renderDomProfile();
    if (typeof byronSim !== "undefined") {
      byronSim.swingSide = domProfile.swingSide;
      byronSim.draw();
    }
    if (typeof renderCaddy === "function") renderCaddy();
  });
});

// Render Skill Level Strip
const levelStrip = document.getElementById("levelStrip");
const activeLevelSub = document.getElementById("activeLevelSub");
const mindLevelCue = document.getElementById("mindLevelCue");

function renderLevels() {
  const nerdSt = getNerdUnlockStatus(nerdUnlocks);
  levelStrip.innerHTML = "";
  SKILL_LEVELS.forEach((lvl, idx) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `lvl-btn${idx === activeLevelIdx ? " active" : ""}`;
    b.textContent = idx === 3 && !nerdSt.unlocked ? `🔒 ${lvl.short}` : lvl.short;
    b.addEventListener("click", () => {
      activeLevelIdx = idx;
      if (idx === 3 && !getNerdUnlockStatus(nerdUnlocks).unlocked && nerdChecklistPanel) {
        nerdChecklistOpen = true;
      }
      renderLevels();
      if (typeof renderCaddy === "function") renderCaddy();
    });
    levelStrip.appendChild(b);
  });
  const cur = SKILL_LEVELS[activeLevelIdx];
  activeLevelSub.textContent = `${cur.name} · Target: ${cur.practiceGoalMin} min/wk focused practice`;
  mindLevelCue.textContent = cur.cue;
}

// Bottom Nav & Reusable Tab Switcher (hides topbar + level bar + bio profile on 📍 Caddy so it starts right at Course GPS!)
const appTopbar = document.getElementById("appTopbar");
const bioProfileWrap = document.getElementById("bioProfileWrap");

function switchTab(tabId) {
  document.querySelectorAll(".nav-btn").forEach((x) => x.classList.toggle("active", x.dataset.tab === tabId));
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === tabId));
  if (appTopbar) {
    appTopbar.style.display = tabId === "tab-caddy" ? "none" : "flex";
  }
  if (bioProfileWrap) {
    bioProfileWrap.style.display = tabId === "tab-caddy" ? "none" : "flex";
  }
}

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

// Super-Basic Tricky Lies (inside Practice tab, jumpable from Caddy!)
const lieGrid = document.getElementById("lieGrid");
const lieDetail = document.getElementById("lieDetail");
const practiceTrickyLiesBox = document.getElementById("practiceTrickyLiesBox");

function jumpToTrickyLieInPractice(lieId) {
  if (lieId) activeLieId = lieId;
  renderTrickyLies();
  switchTab("tab-practice");
  if (practiceTrickyLiesBox) {
    practiceTrickyLiesBox.open = true;
    practiceTrickyLiesBox.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

// 📍 Level-Gated Smart Caddy, Earned Full Nerd Mode & Offline Course GPS
let nerdUnlocks = loadNerdUnlocks();
let nerdChecklistOpen = false;
let caddyRawDistM = 145;
let caddyLiveFmb = null; // { front, middle, back, mode } from active course GPS
let caddyLieId = "flat";
let caddyWindDir = "calm";
let caddyWindKmh = 0;
let caddyElevM = 0;
let caddyBag = loadCaddyBag();
let caddyMarkedPin = null;
let savedCourses = loadSavedCourses();
let activeCourseId = getActiveCourseId();
let activeCourseHole = 1;

const caddyHudGrid = document.getElementById("caddyHudGrid");
const caddyRawLbl = document.getElementById("caddyRawLbl");
const caddyRawNum = document.getElementById("caddyRawNum");
const caddyFmbSub = document.getElementById("caddyFmbSub");
const caddyPlaysCard = document.getElementById("caddyPlaysCard");
const caddyPlaysNum = document.getElementById("caddyPlaysNum");
const caddyDeltaSub = document.getElementById("caddyDeltaSub");
const caddyClubNum = document.getElementById("caddyClubNum");
const caddyAltSub = document.getElementById("caddyAltSub");
const caddyLiesSection = document.getElementById("caddyLiesSection");
const caddyLieChips = document.getElementById("caddyLieChips");
const caddyCueBox = document.getElementById("caddyCueBox");
const caddyDistSlider = document.getElementById("caddyDistSlider");
const caddyDistInput = document.getElementById("caddyDistInput");
const caddyEnvRow = document.getElementById("caddyEnvRow");
const caddyWindDirSel = document.getElementById("caddyWindDir");
const caddyWindCrossOpt = document.getElementById("caddyWindCrossOpt");
const caddyWindSpeedField = document.getElementById("caddyWindSpeedField");
const caddyWindKmhSel = document.getElementById("caddyWindKmh");
const caddyElevMSel = document.getElementById("caddyElevM");
const caddyGpsMarkRow = document.getElementById("caddyGpsMarkRow");
const caddyGpsStatus = document.getElementById("caddyGpsStatus");
const caddyBagDetails = document.getElementById("caddyBagDetails");
const caddyBagGrid = document.getElementById("caddyBagGrid");
const caddyLevelQuickSel = document.getElementById("caddyLevelQuickSel");
const btnNerdGatePill = document.getElementById("btnNerdGatePill");
const nerdChecklistPanel = document.getElementById("nerdChecklistPanel");

// Course GPS bar elements
const activeCoursePill = document.getElementById("activeCoursePill");
const courseSearchInput = document.getElementById("courseSearchInput");
const courseSearchResults = document.getElementById("courseSearchResults");
const savedCourseSel = document.getElementById("savedCourseSel");
const caddyHoleLbl = document.getElementById("caddyHoleLbl");
const courseDbStatus = document.getElementById("courseDbStatus");
const caddyHoleInfoPill = document.getElementById("caddyHoleInfoPill");
const btnToggleLiveWalkGps = document.getElementById("btnToggleLiveWalkGps");
const holeRadarCanvas = document.getElementById("holeRadarCanvas");
const holeLaserReadout = document.getElementById("holeLaserReadout");
const btnUseLaserDist = document.getElementById("btnUseLaserDist");
const holeRadar = holeRadarCanvas ? new HoleRadarView(holeRadarCanvas) : null;
let liveWalkWatchId = null;
let livePlayerGpsPos = null;
let lastLaserToSpotM = null;

function awardNerdCheck(key) {
  if (!nerdUnlocks[key]) {
    nerdUnlocks = { ...nerdUnlocks, [key]: true };
    saveNerdUnlocks(nerdUnlocks);
    renderLevels();
    renderCaddy();
  }
}

function getActiveCourse() {
  return savedCourses.find((c) => c.id === activeCourseId) || null;
}

function renderSavedCourseSelector() {
  const active = getActiveCourse();
  savedCourseSel.innerHTML = `<option value="">No course loaded (Manual)</option>` +
    savedCourses
      .map((c) => {
        const tag = c.mode === "detailed" ? "Detailed" : "Basic";
        const nHoles = Array.isArray(c.holes) ? c.holes.length : 0;
        return `<option value="${c.id}"${c.id === activeCourseId ? " selected" : ""}>${c.name} (${nHoles}h · ${tag})</option>`;
      })
      .join("");
  if (active) {
    const holeObj = (active.holes || []).find((h) => Number(h.hole) === activeCourseHole);
    activeCoursePill.textContent = `${active.name} · H${activeCourseHole}${active.mode === "detailed" ? " · Detailed" : " · Basic"}`;
    caddyHoleLbl.textContent = `Hole ${activeCourseHole}${holeObj?.par ? ` (P${holeObj.par})` : ""}`;
    if (holeObj && caddyHoleInfoPill) {
      const hazBits = (holeObj.hazards || [])
        .slice(0, 3)
        .map((hz) => `${hz.type === "water" ? "💧 Water" : "🏖️ Bunker"} ${hz.distToGreenM}m from green`)
        .join(" · ");
      caddyHoleInfoPill.style.display = "block";
      caddyHoleInfoPill.innerHTML =
        `<strong>⛳ Hole ${holeObj.hole} · Par ${holeObj.par || 4}${holeObj.lengthM ? ` · ${holeObj.lengthM}m` : ""}</strong>` +
        (hazBits ? hazBits : "No hazards tagged on OSM — tap the Overhead Radar below to laser any layup!");
    } else if (caddyHoleInfoPill) {
      caddyHoleInfoPill.style.display = "none";
    }
    if (holeRadar) {
      holeRadar.setState({ hole: holeObj || null, playerPos: livePlayerGpsPos });
    }
  } else {
    activeCoursePill.textContent = "Manual · Basic";
    caddyHoleLbl.textContent = `Hole ${activeCourseHole}`;
    if (caddyHoleInfoPill) caddyHoleInfoPill.style.display = "none";
    if (holeRadar) holeRadar.setState({ hole: null, playerPos: livePlayerGpsPos, tapPos: null });
  }
}

function setCaddyRawDist(val, fmbOverride = null) {
  caddyRawDistM = Math.max(5, Math.min(350, Math.round(Number(val) || 145)));
  caddyLiveFmb = fmbOverride;
  caddyDistInput.value = String(caddyRawDistM);
  caddyDistSlider.value = String(Math.max(20, Math.min(250, caddyRawDistM)));
  renderCaddy();
}

function renderCaddyBagEditor() {
  caddyBagGrid.innerHTML = caddyBag
    .map(
      (c, idx) =>
        `<div class="field">` +
        `<label for="bagClub_${idx}">${c.name}</label>` +
        `<input id="bagClub_${idx}" data-bag-idx="${idx}" type="number" min="20" max="320" value="${c.carryM}" style="padding:7px 8px;font-size:13px;" />` +
        `</div>`
    )
    .join("");
}

function renderNerdGateUI(nerdSt) {
  if (nerdSt.unlocked) {
    btnNerdGatePill.textContent = nerdSt.isOverride ? "🧠 Nerd Mode (Pro Override)" : "🧠 Full Nerd Mode (3/3)";
    btnNerdGatePill.style.borderColor = "#34d399";
    btnNerdGatePill.style.color = "#86efac";
  } else {
    btnNerdGatePill.textContent = `🔒 Nerd Mode (${nerdSt.passedCount}/${nerdSt.total})`;
    btnNerdGatePill.style.borderColor = "rgba(251, 191, 36, 0.65)";
    btnNerdGatePill.style.color = "#fde68a";
  }

  nerdChecklistPanel.style.display = nerdChecklistOpen ? "flex" : "none";
  if (nerdChecklistOpen) {
    nerdChecklistPanel.innerHTML =
      `<div style="display:flex;justify-content:space-between;align-items:center;">` +
      `<strong style="color:#fde68a;">🧠 Full Nerd Mode (L3 Caddy + Detailed Green Polygons)</strong>` +
      `<button id="btnCloseNerdPanel" class="btn" type="button" style="min-height:28px;padding:2px 8px;font-size:11px;">✕</button>` +
      `</div>` +
      `<div style="color:#a7f3d0;font-size:12px;">${nerdSt.unlocked ? "✅ Unlocked! Select L3 · Single Fig above for full km/h wind, all 7 lies & directional green polygons." : "Pass 3 Coach Mastery Checks (or enable Coach Override in ⚙️ Settings):"}</div>` +
      nerdSt.checks
        .map(
          (c) =>
            `<div style="padding:5px 8px;background:#0a2018;border-radius:8px;border:1px solid ${c.passed ? "#34d399" : "#234c3d"};">` +
            `<strong>${c.passed ? "✅" : "⬜"} ${c.label}</strong>` +
            `<div style="font-size:11px;color:#cbd5e1;">${c.how}</div>` +
            `</div>`
        )
        .join("");
    const closeBtn = document.getElementById("btnCloseNerdPanel");
    if (closeBtn) closeBtn.addEventListener("click", () => { nerdChecklistOpen = false; renderCaddy(); });
  }
}

function renderCaddy() {
  const nerdSt = getNerdUnlockStatus(nerdUnlocks);
  const tier = getCaddyTierConfig(activeLevelIdx, nerdSt.unlocked);
  const allowedLies = getLiesForTier(tier.effectiveLevel);
  if (!allowedLies.some((l) => l.id === caddyLieId)) {
    caddyLieId = "flat";
  }

  // Apply Level-Gated Progressive Disclosure
  if (caddyLevelQuickSel) {
    caddyLevelQuickSel.value = String(activeLevelIdx);
    const l3Opt = caddyLevelQuickSel.querySelector('option[value="3"]');
    if (l3Opt) l3Opt.textContent = nerdSt.unlocked ? "🧠 L3 · Nerd Mode" : "🔒 L3 · Nerd Mode";
  }
  renderNerdGateUI(nerdSt);
  renderSavedCourseSelector();

  const effLieId = tier.showLies ? caddyLieId : "flat";
  const effWindDir = tier.showWind ? (tier.showWindSpeed ? caddyWindDir : (caddyWindDir === "cross" ? "calm" : caddyWindDir)) : "calm";
  const effWindKmh = !tier.showWind || effWindDir === "calm"
    ? 0
    : (tier.showWindSpeed ? caddyWindKmh : 15);
  const effElevM = tier.showElev ? caddyElevM : 0;

  const rec = computeCaddyRecommendation({
    rawDistM: caddyRawDistM,
    lieId: effLieId,
    windKmh: effWindKmh,
    windDir: effWindDir,
    elevM: effElevM,
    bag: caddyBag,
    swingSide: domProfile.swingSide,
  });

  // L0 Bare Minimum vs L1–L3 HUD layout
  caddyHudGrid.classList.toggle("l0-simple", !tier.showPlaysLike);
  caddyRawLbl.textContent = tier.showFmb ? "RAW DISTANCE" : "CENTRE OF GREEN";
  caddyRawNum.textContent = `${rec.rawDistM}m`;
  caddyFmbSub.style.display = tier.showFmb ? "block" : "none";
  if (tier.showFmb) {
    const fVal = caddyLiveFmb ? caddyLiveFmb.front : Math.max(5, rec.rawDistM - 10);
    const mVal = caddyLiveFmb ? caddyLiveFmb.middle : rec.rawDistM;
    const bVal = caddyLiveFmb ? caddyLiveFmb.back : rec.rawDistM + 10;
    const polyTag = caddyLiveFmb?.mode === "detailed" ? " · 📐" : "";
    caddyFmbSub.textContent = `F ${fVal} · C ${mVal} · B ${bVal}${polyTag}`;
  }

  caddyPlaysCard.style.display = tier.showPlaysLike ? "flex" : "none";
  caddyPlaysNum.textContent = `${rec.playsLikeM}m`;
  caddyDeltaSub.textContent = tier.showBreakdown
    ? (rec.deltaM === 0 ? rec.breakdown : `${rec.deltaM > 0 ? "+" : ""}${rec.deltaM}m · ${rec.breakdown}`)
    : (rec.deltaM === 0 ? "Play stock distance" : `${rec.deltaM > 0 ? "+" : ""}${rec.deltaM}m adjusted`);

  caddyClubNum.textContent = rec.clubName;
  caddyAltSub.textContent = tier.effectiveLevel === 0
    ? "1 smooth club · swing 75%"
    : `Carry ${rec.clubCarryM}m${rec.altClubName ? ` · Alt: ${rec.altClubName}` : ""}`;

  // Nudge buttons (L0 = -10 / +10 only; L1–L3 = -10 / -5 / +5 / +10)
  document.querySelectorAll(".caddy-nudge-fine").forEach((b) => {
    b.style.display = tier.effectiveLevel === 0 ? "none" : "inline-flex";
  });

  // Lie Chips (Hidden in L0; 4 simple chips in L1–L2; all 7 in L3)
  caddyLiesSection.style.display = tier.showLies ? "block" : "none";
  if (tier.showLies) {
    caddyLieChips.innerHTML = "";
    allowedLies.forEach((lie) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `caddy-chip${lie.id === caddyLieId ? " active" : ""}`;
      b.textContent = `${lie.emoji} ${lie.label}`;
      b.addEventListener("click", () => {
        caddyLieId = lie.id;
        renderCaddy();
      });
      caddyLieChips.appendChild(b);
    });
  }

  // Wind, Elevation, GPS Mark Shot & My Bag visibility gates
  caddyEnvRow.style.display = tier.showWind || tier.showElev ? "grid" : "none";
  caddyWindSpeedField.style.display = tier.showWindSpeed ? "flex" : "none";
  if (caddyWindCrossOpt) caddyWindCrossOpt.hidden = !tier.showWindSpeed;
  caddyGpsMarkRow.style.display = tier.showGpsMark ? "flex" : "none";
  caddyBagDetails.style.display = tier.showBag ? "flex" : "none";

  // Crisp 1-line setup cue (Calm cue at L0; Lie cue + "Full 3-rule guide ->" at L1–L3)
  const cueHeading = tier.effectiveLevel === 0
    ? "🟢 Calm Swing Cue (L0)"
    : `${rec.lie.emoji} ${rec.lie.label} — 1-Line Cue`;
  const cueText = tier.effectiveLevel === 0
    ? SKILL_LEVELS[0].cue
    : rec.setupCue;
  caddyCueBox.innerHTML =
    `<div style="flex:1;min-width:200px;"><strong style="color:#fde68a;font-size:11px;text-transform:uppercase;display:block;margin-bottom:2px;">${cueHeading}</strong>${cueText}</div>` +
    (tier.showLies && rec.guideLieId
      ? `<button id="btnJumpLieGuide" class="caddy-link-btn" type="button">Full 3-rule guide →</button>`
      : "");

  const jumpBtn = document.getElementById("btnJumpLieGuide");
  if (jumpBtn && rec.guideLieId) {
    jumpBtn.addEventListener("click", () => jumpToTrickyLieInPractice(rec.guideLieId));
  }
}

if (caddyLevelQuickSel) {
  caddyLevelQuickSel.addEventListener("change", () => {
    activeLevelIdx = Number(caddyLevelQuickSel.value) || 0;
    if (activeLevelIdx === 3 && !getNerdUnlockStatus(nerdUnlocks).unlocked) {
      nerdChecklistOpen = true;
    }
    renderLevels();
    renderCaddy();
  });
}

btnNerdGatePill.addEventListener("click", () => {
  nerdChecklistOpen = !nerdChecklistOpen;
  renderCaddy();
});

// Course GPS bar handlers (Free OSM Search / Find Nearby / Save Custom Green Centre / Hole Switcher)
function renderCourseSearchResults(list) {
  if (!list || !list.length) {
    courseSearchResults.style.display = "none";
    return;
  }
  const nerdSt = getNerdUnlockStatus(nerdUnlocks);
  courseSearchResults.style.display = "flex";
  courseSearchResults.innerHTML = list
    .slice(0, 6)
    .map(
      (c, i) =>
        `<div class="course-result-row">` +
        `<div><strong>${c.name}</strong><div style="font-size:11px;color:#94a3b8;">${c.subtitle || ""}</div></div>` +
        `<div style="display:flex;gap:5px;flex-shrink:0;">` +
        `<button class="btn btn-primary" data-dl-idx="${i}" data-dl-mode="basic" type="button" style="min-height:32px;padding:4px 9px;font-size:11px;">Basic</button>` +
        `<button class="btn btn-gold" data-dl-idx="${i}" data-dl-mode="detailed" type="button" style="min-height:32px;padding:4px 9px;font-size:11px;">${nerdSt.unlocked ? "Detailed" : "🔒 L3"}</button>` +
        `</div></div>`
    )
    .join("");

  courseSearchResults.querySelectorAll("[data-dl-idx]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const meta = list[Number(btn.dataset.dlIdx)];
      const wantDetailed = btn.dataset.dlMode === "detailed";
      if (wantDetailed && !getNerdUnlockStatus(nerdUnlocks).unlocked) {
        nerdChecklistOpen = true;
        renderCaddy();
        courseDbStatus.textContent = "🔒 Detailed Green Polygons unlock in L3 Full Nerd Mode (or use Basic ~1 KB now!).";
        return;
      }
      courseDbStatus.textContent = `⬇️ Downloading ${meta.name} (${wantDetailed ? "Detailed polygons" : "Basic ~1 KB centres"})…`;
      try {
        const courseObj = await downloadCourseFromOsm(meta, { detailed: wantDetailed });
        if (!courseObj.holes.length) {
          courseDbStatus.textContent = `OSM had no mapped greens for ${meta.name} — tap "+ Custom / 🚩 Save Green Centre" on the course!`;
          return;
        }
        savedCourses = saveCourseToDb(courseObj);
        activeCourseId = courseObj.id;
        activeCourseHole = courseObj.holes[0].hole || 1;
        courseSearchResults.style.display = "none";
        courseDbStatus.textContent = `✅ Saved ${courseObj.name} (${courseObj.holes.length} greens, ${courseObj.mode}) offline!`;
        renderCaddy();
      } catch (err) {
        courseDbStatus.textContent = `OSM download failed (${err.message}) — try again with signal or tap "+ Custom / 🚩 Save Green Centre".`;
      }
    });
  });
}

document.getElementById("btnSearchCourses").addEventListener("click", async () => {
  const q = courseSearchInput.value.trim();
  if (!q) { courseDbStatus.textContent = "Type a golf course name first!"; return; }
  courseDbStatus.textContent = `🔎 Searching OpenStreetMap for "${q}"…`;
  try {
    const res = await searchCoursesByName(q);
    if (!res.length) {
      courseDbStatus.textContent = `No OSM matches for "${q}" — try a broader town name or use "+ Custom / 🚩 Save Green Centre".`;
      courseSearchResults.style.display = "none";
      return;
    }
    courseDbStatus.textContent = `Found ${res.length} course(s) — pick Basic (~1 KB) to save offline:`;
    renderCourseSearchResults(res);
  } catch (err) {
    courseDbStatus.textContent = `Offline or search blocked (${err.message}) — use saved courses or "+ Custom / 🚩 Save Green Centre".`;
  }
});

document.getElementById("btnFindNearbyCourses").addEventListener("click", () => {
  if (!navigator.geolocation) {
    courseDbStatus.textContent = "GPS unavailable — use Search by Name or + Custom Green Centre!";
    return;
  }
  courseDbStatus.textContent = "📡 Locking your GPS to find nearby courses…";
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      try {
        const res = await findNearbyCourses(pos.coords.latitude, pos.coords.longitude, 25000);
        if (!res.length) {
          courseDbStatus.textContent = "No mapped courses within 25 km — try Search by Name or + Custom Green Centre.";
          return;
        }
        courseDbStatus.textContent = `Found ${res.length} nearby course(s) — tap Basic (~1 KB) to save offline:`;
        renderCourseSearchResults(res);
      } catch (err) {
        courseDbStatus.textContent = `Nearby search failed (${err.message}) — try again with signal.`;
      }
    },
    (err) => {
      courseDbStatus.textContent = `GPS blocked (${err.message}) — use Search by Name above.`;
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
});

document.getElementById("btnSaveCustomGreen").addEventListener("click", () => {
  if (!navigator.geolocation) {
    courseDbStatus.textContent = "GPS unavailable on this device — use the manual distance slider below.";
    return;
  }
  courseDbStatus.textContent = `🚩 Saving GPS Green Centre for Hole ${activeCourseHole}…`;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const cur = getActiveCourse();
      const updated = upsertCustomGreenCentre(cur, activeCourseHole, { lat: pos.coords.latitude, lon: pos.coords.longitude });
      savedCourses = saveCourseToDb(updated);
      activeCourseId = updated.id;
      courseDbStatus.textContent = `✅ Saved Hole ${activeCourseHole} Green Centre offline (${updated.holes.length} hole(s) mapped in ${updated.name})!`;
      renderCaddy();
    },
    (err) => {
      courseDbStatus.textContent = `GPS blocked (${err.message}) — allow Location access to map green centres.`;
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
});

savedCourseSel.addEventListener("change", () => {
  activeCourseId = savedCourseSel.value || null;
  setActiveCourseId(activeCourseId);
  caddyLiveFmb = null;
  renderCaddy();
});

document.getElementById("btnPrevHole").addEventListener("click", () => {
  activeCourseHole = activeCourseHole <= 1 ? 18 : activeCourseHole - 1;
  caddyLiveFmb = null;
  if (holeRadar) holeRadar.tapPos = null;
  renderCaddy();
});
document.getElementById("btnNextHole").addEventListener("click", () => {
  activeCourseHole = activeCourseHole >= 18 ? 1 : activeCourseHole + 1;
  caddyLiveFmb = null;
  if (holeRadar) holeRadar.tapPos = null;
  renderCaddy();
});

// ⛳ 1-Tap Sample Demo Hole (lets anyone try Tap-to-Laser Radar immediately on the couch!)
document.getElementById("btnLoadDemoCourse").addEventListener("click", () => {
  const demo = buildSampleDemoCourse();
  savedCourses = saveCourseToDb(demo);
  activeCourseId = demo.id;
  activeCourseHole = 1;
  livePlayerGpsPos = demo.holes[0].tee;
  if (holeRadar) holeRadar.tapPos = null;
  const radarBox = document.getElementById("holeRadarBox");
  if (radarBox) radarBox.open = true;
  setCaddyRawDist(demo.holes[0].lengthM);
  courseDbStatus.textContent = "✅ Loaded Sample Par-4 Radar Demo — tap any bunker, water or fairway spot on the radar to laser!";
});

// 📤 Share Verified Course Pack via URL (?course=...) or clipboard
document.getElementById("btnShareCoursePack").addEventListener("click", async () => {
  const active = getActiveCourse();
  if (!active || !active.holes?.length) {
    courseDbStatus.textContent = "Load or map a course first before sharing a Course Pack!";
    return;
  }
  const encoded = encodeCoursePack(active);
  const shareUrl = `${window.location.origin}${window.location.pathname}?course=${encoded}`;
  const shareText = `⛳ Swing Lab Offline Course Pack: ${active.name} (${active.holes.length} holes) — tap to load straight into 📍 Caddy!`;
  try {
    if (navigator.share) {
      await navigator.share({ title: `Swing Lab Course: ${active.name}`, text: shareText, url: shareUrl });
      courseDbStatus.textContent = `✅ Shared ${active.name} Course Pack!`;
      return;
    }
  } catch (err) {
    if (err && err.name === "AbortError") return;
  }
  try {
    await navigator.clipboard.writeText(shareUrl);
    courseDbStatus.textContent = `📋 Copied 1-tap Course Pack link for ${active.name} — text it to any mate!`;
  } catch {
    courseDbStatus.textContent = `Share link ready (${encoded.length} chars) — open on phone to share!`;
  }
});

// 📡 Live Continuous Walking GPS (watchPosition -> auto-updates Centre / F-C-B & Smart Club as you walk!)
function applyLiveGpsFix(coords) {
  livePlayerGpsPos = { lat: coords.latitude, lon: coords.longitude };
  const course = getActiveCourse();
  if (!course) return;
  const nearest = findNearestHole(livePlayerGpsPos, course);
  if (nearest && nearest.distM <= 25 && nearest.hole !== activeCourseHole) {
    const holeCur = course.holes.find((h) => Number(h.hole) === activeCourseHole);
    const curD = holeCur ? (computeGpsDistanceM(livePlayerGpsPos, holeCur.center) ?? 999) : 999;
    if (curD > 60) {
      activeCourseHole = nearest.hole;
      if (holeRadar) holeRadar.tapPos = null;
    }
  }
  const holeObj = course.holes?.find((h) => Number(h.hole) === activeCourseHole);
  if (!holeObj) return;
  const nerdSt = getNerdUnlockStatus(nerdUnlocks);
  const tier = getCaddyTierConfig(activeLevelIdx, nerdSt.unlocked);
  const dists = computeHoleDistances(livePlayerGpsPos, holeObj, { detailed: tier.detailedMapping });
  if (dists) {
    if (dists.middle > OFF_COURSE_THRESHOLD_M) {
      const km = (dists.middle / 1000).toFixed(1);
      setCaddyRawDist(Math.min(350, holeObj.lengthM || 150), null);
      courseDbStatus.textContent = `🏠 Previewing H${activeCourseHole} from Tee (${km} km from course — Live GPS kicks in once you arrive!)`;
      return;
    }
    setCaddyRawDist(dists.middle, dists);
    courseDbStatus.textContent = `📡 Live Walk GPS · H${activeCourseHole} (${dists.mode}): F ${dists.front}m · C ${dists.middle}m · B ${dists.back}m (±${Math.round(coords.accuracy || 0)}m)`;
  }
}

if (btnToggleLiveWalkGps) {
  btnToggleLiveWalkGps.addEventListener("click", () => {
    if (liveWalkWatchId !== null) {
      try { navigator.geolocation.clearWatch(liveWalkWatchId); } catch {}
      liveWalkWatchId = null;
      btnToggleLiveWalkGps.textContent = "📡 Live Walk GPS: OFF";
      btnToggleLiveWalkGps.className = "btn";
      courseDbStatus.textContent = "Live Walk GPS paused — tap anytime to resume hands-free tracking.";
      return;
    }
    if (!navigator.geolocation) {
      courseDbStatus.textContent = "Phone GPS unavailable on this browser — use the manual slider below.";
      return;
    }
    if (!getActiveCourse()) {
      courseDbStatus.textContent = "Load a course (or tap ⛳ Demo Hole / 🚩 Save Green Centre) before turning on Live Walk GPS!";
      return;
    }
    btnToggleLiveWalkGps.textContent = "🟢 Live Walk GPS: ON";
    btnToggleLiveWalkGps.className = "btn btn-primary";
    courseDbStatus.textContent = "📡 Live Walk GPS active — distances tick down automatically as you walk!";
    liveWalkWatchId = navigator.geolocation.watchPosition(
      (pos) => applyLiveGpsFix(pos.coords),
      (err) => { courseDbStatus.textContent = `GPS signal weak (${err.message}) — waiting for satellite lock…`; },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
    );
  });
}

// 🎯 Tap-to-Laser Hole Radar interaction
if (holeRadarCanvas && holeRadar) {
  const handleRadarPointer = (ev) => {
    const rect = holeRadarCanvas.getBoundingClientRect();
    const scaleX = holeRadarCanvas.width / Math.max(1, rect.width);
    const scaleY = holeRadarCanvas.height / Math.max(1, rect.height);
    const cx = (ev.clientX - rect.left) * scaleX;
    const cy = (ev.clientY - rect.top) * scaleY;
    const hit = holeRadar.handleCanvasTap(cx, cy);
    if (hit && hit.split) {
      lastLaserToSpotM = hit.split.toSpotM;
      holeLaserReadout.innerHTML = `<strong>🎯 To Spot: ${hit.split.toSpotM}m</strong> · <strong>⛳ Left to Green: ${hit.split.toGreenM}m</strong>`;
      if (btnUseLaserDist) {
        btnUseLaserDist.style.display = "inline-flex";
        btnUseLaserDist.textContent = `Use ${hit.split.toSpotM}m`;
      }
    }
  };
  holeRadarCanvas.addEventListener("pointerdown", handleRadarPointer);
}
if (btnUseLaserDist) {
  btnUseLaserDist.addEventListener("click", () => {
    if (Number.isFinite(lastLaserToSpotM) && lastLaserToSpotM >= 5) {
      setCaddyRawDist(lastLaserToSpotM);
      courseDbStatus.textContent = `🎯 Smart Caddy locked onto your ${lastLaserToSpotM}m laser target!`;
    }
  });
}
const btnClearLaserPin = document.getElementById("btnClearLaserPin");
if (btnClearLaserPin) {
  btnClearLaserPin.addEventListener("click", () => {
    lastLaserToSpotM = null;
    if (holeRadar) { holeRadar.tapPos = null; holeRadar.draw(); }
    if (holeLaserReadout) holeLaserReadout.textContent = "Tap any bunker, water or layup spot on the map to laser!";
    if (btnUseLaserDist) btnUseLaserDist.style.display = "none";
  });
}

// Auto-import shared ?course=<pack> URL parameter on startup!
try {
  const urlCourse = new URLSearchParams(window.location.search).get("course");
  if (urlCourse) {
    const imported = decodeCoursePack(urlCourse);
    if (imported && imported.holes?.length) {
      savedCourses = saveCourseToDb(imported);
      activeCourseId = imported.id;
      activeCourseHole = imported.holes[0].hole || 1;
      courseDbStatus.textContent = `✅ Imported shared Course Pack: ${imported.name} (${imported.holes.length} holes) offline!`;
      switchTab("tab-caddy");
    }
  }
} catch {}

document.getElementById("btnLiveHoleGps").addEventListener("click", () => {
  const course = getActiveCourse();
  const holeObj = course?.holes?.find((h) => Number(h.hole) === activeCourseHole);
  if (!holeObj) {
    courseDbStatus.textContent = `No saved green centre for Hole ${activeCourseHole} — download a course or tap "+ Custom / 🚩 Save Green Centre".`;
    return;
  }
  if (!navigator.geolocation) {
    courseDbStatus.textContent = "GPS unavailable — adjust distance manually below.";
    return;
  }
  const nerdSt = getNerdUnlockStatus(nerdUnlocks);
  const tier = getCaddyTierConfig(activeLevelIdx, nerdSt.unlocked);
  courseDbStatus.textContent = `📡 Reading live GPS to Hole ${activeCourseHole} green…`;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const dists = computeHoleDistances(
        { lat: pos.coords.latitude, lon: pos.coords.longitude },
        holeObj,
        { detailed: tier.detailedMapping }
      );
      if (dists) {
        if (dists.middle > OFF_COURSE_THRESHOLD_M) {
          const km = (dists.middle / 1000).toFixed(1);
          setCaddyRawDist(Math.min(350, holeObj.lengthM || 150), null);
          courseDbStatus.textContent = `🏠 Previewing Hole ${activeCourseHole} from Tee (${km} km from course — Live GPS kicks in once you arrive!)`;
          return;
        }
        setCaddyRawDist(dists.middle, dists);
        courseDbStatus.textContent = `✅ Hole ${activeCourseHole} (${dists.mode}): Front ${dists.front}m · Centre ${dists.middle}m · Back ${dists.back}m (±${Math.round(pos.coords.accuracy || 0)}m)`;
      }
    },
    (err) => {
      courseDbStatus.textContent = `GPS error (${err.message}) — use manual distance slider below.`;
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
});

caddyDistSlider.addEventListener("input", () => setCaddyRawDist(caddyDistSlider.value));
caddyDistInput.addEventListener("change", () => setCaddyRawDist(caddyDistInput.value));
document.querySelectorAll(".caddy-nudge").forEach((btn) => {
  btn.addEventListener("click", () => setCaddyRawDist(caddyRawDistM + Number(btn.dataset.nudge || 0)));
});
caddyWindDirSel.addEventListener("change", () => {
  caddyWindDir = caddyWindDirSel.value;
  if (caddyWindDir === "calm") {
    caddyWindKmh = 0;
    caddyWindKmhSel.value = "0";
  } else if (caddyWindKmh === 0) {
    caddyWindKmh = 10;
    caddyWindKmhSel.value = "10";
  }
  renderCaddy();
});
caddyWindKmhSel.addEventListener("change", () => {
  caddyWindKmh = Number(caddyWindKmhSel.value || 0);
  if (caddyWindKmh > 0 && caddyWindDir === "calm") {
    caddyWindDir = "into";
    caddyWindDirSel.value = "into";
  }
  renderCaddy();
});
caddyElevMSel.addEventListener("change", () => {
  caddyElevM = Number(caddyElevMSel.value || 0);
  renderCaddy();
});

document.getElementById("btnCaddyMarkPin").addEventListener("click", () => {
  if (!navigator.geolocation) {
    caddyGpsStatus.textContent = "GPS unavailable on this device — use the slider or nudge buttons above!";
    return;
  }
  caddyGpsStatus.textContent = "📡 Locking GPS spot…";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      caddyMarkedPin = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      const acc = Math.round(pos.coords.accuracy || 0);
      caddyGpsStatus.textContent = `✅ Spot locked (±${acc}m)! Walk to your ball or target and tap Measure Distance (GPS).`;
    },
    (err) => {
      caddyGpsStatus.textContent = `GPS blocked (${err.message}) — dial your distance manually with the slider above.`;
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
});

document.getElementById("btnCaddyMeasureGps").addEventListener("click", () => {
  if (!caddyMarkedPin) {
    caddyGpsStatus.textContent = "Tap 📍 Mark Shot / Pin first (at the green or tee), then tap Measure Distance!";
    return;
  }
  if (!navigator.geolocation) {
    caddyGpsStatus.textContent = "GPS unavailable on this device — use the slider above!";
    return;
  }
  caddyGpsStatus.textContent = "📡 Measuring live GPS distance…";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const dist = computeGpsDistanceM(caddyMarkedPin, { lat: pos.coords.latitude, lon: pos.coords.longitude });
      if (Number.isFinite(dist) && dist >= 5) {
        setCaddyRawDist(dist);
        caddyGpsStatus.textContent = `✅ Live GPS locked ${dist}m (±${Math.round(pos.coords.accuracy || 0)}m) — Plays-Like updated!`;
      } else {
        caddyGpsStatus.textContent = `You're right on the marked spot (${dist ?? 0}m) — walk out and measure again.`;
      }
    },
    (err) => {
      caddyGpsStatus.textContent = `GPS error (${err.message}) — use manual distance slider above.`;
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
});

document.getElementById("btnSaveCaddyBag").addEventListener("click", () => {
  caddyBagGrid.querySelectorAll("[data-bag-idx]").forEach((inp) => {
    const idx = Number(inp.dataset.bagIdx);
    const val = Number(inp.value);
    if (caddyBag[idx] && Number.isFinite(val) && val >= 20 && val <= 320) {
      caddyBag[idx].carryM = Math.round(val);
    }
  });
  saveCaddyBag(caddyBag);
  renderCaddy();
  caddyGpsStatus.textContent = "✅ Saved your custom bag carry distances offline!";
});

document.getElementById("btnResetCaddyBag").addEventListener("click", () => {
  caddyBag = DEFAULT_BAG.map((c) => ({ ...c }));
  saveCaddyBag(caddyBag);
  renderCaddyBagEditor();
  renderCaddy();
  caddyGpsStatus.textContent = "🔄 Reset bag carries to stock defaults.";
});

// 🧠 On-Course Mind Coach inside 📍 Caddy: 3-Word Anchor + Every-Shot Green YES / Red NO Tally + Saved Rounds
let shotRoutineData = loadShotRoutineData();
const caddyAnchorDisplay = document.getElementById("caddyAnchorDisplay");
const caddyAnchorInput = document.getElementById("caddyAnchorInput");
const caddyRoutinePctPill = document.getElementById("caddyRoutinePctPill");
const shotYesCnt = document.getElementById("shotYesCnt");
const shotNoCnt = document.getElementById("shotNoCnt");
const caddyRoutineTallyBar = document.getElementById("caddyRoutineTallyBar");
const savedRoutineCount = document.getElementById("savedRoutineCount");
const caddyRoutineHistoryList = document.getElementById("caddyRoutineHistoryList");

function renderCaddyShotRoutine() {
  const st = computeShotRoutineStats(shotRoutineData.currentShots, shotRoutineData.savedRounds);
  caddyAnchorDisplay.textContent = shotRoutineData.anchor;
  if (document.activeElement !== caddyAnchorInput) {
    caddyAnchorInput.value = shotRoutineData.anchor;
  }
  shotYesCnt.textContent = String(st.yes);
  shotNoCnt.textContent = String(st.no);
  caddyRoutinePctPill.textContent = st.total > 0
    ? `${st.yes}/${st.total} (${st.pct}%)`
    : "0 / 0 shots";

  if (st.total === 0) {
    caddyRoutineTallyBar.innerHTML = `Tap <strong>🟢 YES</strong> or <strong>🔴 NO</strong> after every shot — build your round routine score!`;
  } else {
    const mood = st.pct >= 80 ? "🔥 Tour-level discipline!" : st.pct >= 60 ? "💪 Solid routine — keep it rolling!" : "🧭 Slow down & feel your anchor on the next shot!";
    caddyRoutineTallyBar.innerHTML =
      `<strong>Round Tally:</strong> 🟢 ${st.yes} Yes · 🔴 ${st.no} No · <strong>${st.pct}% Stuck to Routine</strong> — ${mood}`;
  }

  savedRoutineCount.textContent = String(st.savedCount);
  if (!shotRoutineData.savedRounds.length) {
    caddyRoutineHistoryList.innerHTML = `No saved routine rounds yet — tap <strong>💾 Save Round Tally</strong> after 9 or 18 holes!`;
  } else {
    const summary = st.avgSavedPct !== null
      ? `<div style="margin-bottom:6px;color:#6ee7b7;font-weight:800;">Lifetime Avg: ${st.avgSavedPct}% · Personal Best: ${st.bestSavedPct}% (${st.savedCount} round${st.savedCount === 1 ? "" : "s"})</div>`
      : "";
    caddyRoutineHistoryList.innerHTML =
      summary +
      shotRoutineData.savedRounds
        .slice(0, 10)
        .map(
          (r) =>
            `<div style="padding:6px 0;border-bottom:1px solid #1d3f32;">` +
            `<strong>${r.pct}%</strong> (🟢 ${r.yes} / 🔴 ${r.no} · ${r.total} shots) · ` +
            `<span style="color:#fde68a;">"${r.anchor}"</span> ` +
            `<small style="color:#94a3b8;">— ${r.course} (${r.date})</small></div>`
        )
        .join("");
  }
}

document.getElementById("btnSaveAnchor").addEventListener("click", () => {
  const val = caddyAnchorInput.value.trim();
  shotRoutineData.anchor = val || "Coil · Finish · Hold";
  saveShotRoutineData(shotRoutineData);
  renderCaddyShotRoutine();
});
caddyAnchorInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    document.getElementById("btnSaveAnchor").click();
  }
});

document.getElementById("btnShotYes").addEventListener("click", () => {
  shotRoutineData.currentShots.push(true);
  saveShotRoutineData(shotRoutineData);
  renderCaddyShotRoutine();
});

document.getElementById("btnShotNo").addEventListener("click", () => {
  shotRoutineData.currentShots.push(false);
  saveShotRoutineData(shotRoutineData);
  renderCaddyShotRoutine();
});

document.getElementById("btnShotUndo").addEventListener("click", () => {
  if (!shotRoutineData.currentShots.length) return;
  shotRoutineData.currentShots.pop();
  saveShotRoutineData(shotRoutineData);
  renderCaddyShotRoutine();
});

document.getElementById("btnSaveShotRound").addEventListener("click", () => {
  const curCourse = getActiveCourse();
  const { data: next, saved } = commitShotRoutineRound(shotRoutineData, curCourse?.name || "");
  if (!saved) {
    caddyRoutineTallyBar.innerHTML = `Log at least 1 shot (🟢 YES or 🔴 NO) before saving your round tally!`;
    return;
  }
  shotRoutineData = next;
  saveShotRoutineData(shotRoutineData);
  if (saved.total >= 10 && saved.pct >= 60) awardNerdCheck("courseResultPassed");
  renderCaddyShotRoutine();
  caddyRoutineTallyBar.innerHTML = `✅ Saved round (${saved.pct}% · 🟢 ${saved.yes} / 🔴 ${saved.no}) to your offline Routine History!`;
});

document.getElementById("btnResetShotRound").addEventListener("click", () => {
  shotRoutineData.currentShots = [];
  saveShotRoutineData(shotRoutineData);
  renderCaddyShotRoutine();
});

// 🫁 Inline 1-Tap Box Breathing Pacer inside 📍 Caddy (4-4-4-4 without leaving the fairway!)
let caddyBreathTimer = null;
const btnCaddyBreathe = document.getElementById("btnCaddyBreathe");
const caddyBreathStatus = document.getElementById("caddyBreathStatus");
if (btnCaddyBreathe && caddyBreathStatus) {
  const breathSteps = [
    { label: "🌬️ BREATHE IN", sec: 4 },
    { label: "⏸️ HOLD FULL", sec: 4 },
    { label: "😮‍💨 BREATHE OUT", sec: 4 },
    { label: "⏸️ HOLD EMPTY", sec: 4 },
  ];
  let bIdx = 0;
  let bLeft = 4;
  btnCaddyBreathe.addEventListener("click", () => {
    if (caddyBreathTimer) {
      clearInterval(caddyBreathTimer);
      caddyBreathTimer = null;
      btnCaddyBreathe.textContent = "🫁 Breathe";
      caddyBreathStatus.textContent = "1–2 slow breaths before stepping in — drops nerves & softens your grip!";
      return;
    }
    bIdx = 0;
    bLeft = breathSteps[0].sec;
    btnCaddyBreathe.textContent = "⏹ Stop";
    caddyBreathStatus.innerHTML = `<strong>${breathSteps[0].label} — ${bLeft}s</strong>`;
    caddyBreathTimer = setInterval(() => {
      bLeft -= 1;
      if (bLeft <= 0) {
        bIdx = (bIdx + 1) % breathSteps.length;
        bLeft = breathSteps[bIdx].sec;
      }
      caddyBreathStatus.innerHTML = `<strong>${breathSteps[bIdx].label} — ${bLeft}s</strong>`;
    }, 1000);
  });
}

function renderTrickyLies() {
  lieGrid.innerHTML = "";
  SIMPLE_TRICKY_LIES.forEach((lie) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `lie-btn${lie.id === activeLieId ? " active" : ""}`;
    b.innerHTML = `<span>${lie.emoji} ${lie.title}</span><small style="color:#a7f3d0;font-weight:600;">${lie.subtitle}</small>`;
    b.addEventListener("click", () => {
      activeLieId = lie.id;
      renderTrickyLies();
    });
    lieGrid.appendChild(b);
  });

  const cur = SIMPLE_TRICKY_LIES.find((l) => l.id === activeLieId) || SIMPLE_TRICKY_LIES[0];
  lieDetail.innerHTML = `
    <div style="font-size:17px;font-weight:900;color:#fde68a;">${cur.emoji} ${cur.title} — ${cur.subtitle}</div>
    <div class="rule-pill"><strong>1. Set Up</strong>${cur.setup}</div>
    <div class="rule-pill"><strong>2. Aim &amp; Club</strong>${cur.aim}</div>
    <div class="rule-pill"><strong>3. Swing Feel</strong>${cur.feel}</div>
  `;
}

// Practice vs. Non-Practice Score Proof
const avgPracticed = document.getElementById("avgPracticed");
const cntPracticed = document.getElementById("cntPracticed");
const avgCold = document.getElementById("avgCold");
const cntCold = document.getElementById("cntCold");
const strokesBanner = document.getElementById("strokesBanner");
const roundHistory = document.getElementById("roundHistory");

function renderPracticeTracker() {
  const stats = computePracticeVsColdStats(tracker.rounds);
  avgPracticed.textContent = stats.avgPracticed !== null ? String(stats.avgPracticed) : "--";
  cntPracticed.textContent = `${stats.practicedCount} round${stats.practicedCount === 1 ? "" : "s"}`;
  avgCold.textContent = stats.avgCold !== null ? String(stats.avgCold) : "--";
  cntCold.textContent = `${stats.coldCount} round${stats.coldCount === 1 ? "" : "s"}`;

  if (stats.strokesSaved !== null) {
    if (stats.strokesSaved > 0) {
      strokesBanner.innerHTML = `🔥 <strong>Practice Proof:</strong> You score <strong>${stats.strokesSaved} strokes BETTER</strong> on weeks you practice (${stats.avgPracticed} vs. ${stats.avgCold})! Consistent weekly practice is literally the bridge to single figures.`;
    } else {
      strokesBanner.innerHTML = `📊 Keep logging both practiced weeks and cold rounds — 2–3 short focused sessions a week (especially chipping & putting) will pull your average steadily down!`;
    }
  } else {
    strokesBanner.innerHTML = `📊 Log at least <strong>1 Practiced Round</strong> and <strong>1 Cold (No-Practice) Round</strong> below to unlock your personal side-by-side Strokes Saved comparison!`;
  }

  if (!tracker.rounds.length) {
    roundHistory.textContent = "No rounds logged yet — add your latest round above!";
  } else {
    roundHistory.innerHTML = tracker.rounds
      .slice(0, 10)
      .map(
        (r) =>
          `<div style="padding:7px 0;border-bottom:1px solid #1d3f32;">` +
          `<strong>${r.practiced ? "✅ Practiced" : "❄️ No Practice"}</strong> · ` +
          `<strong>${r.score}</strong> (${r.holes}h${r.practiced ? `, ${r.practiceMin}m practice` : ""}) ` +
          `<span style="color:#a7f3d0;">— ${r.note || r.date}</span></div>`
      )
      .join("");
  }
}

document.getElementById("btnAddRound").addEventListener("click", () => {
  const score = Number(document.getElementById("roundScore").value);
  const holes = Number(document.getElementById("roundHoles").value);
  const practiced = document.getElementById("roundPracticed").value === "yes";
  const practiceMin = practiced ? Number(document.getElementById("roundPracMin").value || 0) : 0;
  const note = document.getElementById("roundNote").value.trim();
  if (!score || score < 30 || score > 160) return;

  tracker.rounds.unshift({
    id: "r_" + Date.now(),
    date: new Date().toLocaleDateString(),
    score,
    holes,
    practiced,
    practiceMin,
    note,
  });
  saveTrackerData(tracker);
  document.getElementById("roundNote").value = "";
  if (practiced) awardNerdCheck("practicePassed");
  const eq18 = holes === 9 ? score * 2 : score;
  if (eq18 <= 85 || tracker.rounds.length >= 3) awardNerdCheck("courseResultPassed");
  renderPracticeTracker();
});

document.getElementById("btnClearDemo").addEventListener("click", () => {
  tracker = { sessions: [], rounds: [] };
  saveTrackerData(tracker);
  renderPracticeTracker();
});

// Reality Tiers & Short Game
const realityTiers = document.getElementById("realityTiers");
PRACTICE_REALITY_TIERS.forEach((t) => {
  const div = document.createElement("div");
  div.className = "rule-pill";
  div.innerHTML = `<strong>${t.tier} → ${t.typical}</strong>${t.why}`;
  realityTiers.appendChild(div);
});

const shortGameList = document.getElementById("shortGameList");
SHORT_GAME_DRILLS.forEach((d) => {
  const div = document.createElement("div");
  div.className = "rule-pill";
  div.innerHTML = `<strong>${d.title}</strong><div style="font-size:12px;color:#a7f3d0;margin-bottom:4px;">${d.when}</div>` +
    d.steps.map((s, i) => `<div>${i + 1}. ${s}</div>`).join("");
  shortGameList.appendChild(div);
});

const btnPassShortGameCheck = document.getElementById("btnPassShortGameCheck");
const shortGameStatus = document.getElementById("shortGameStatus");
if (btnPassShortGameCheck) {
  btnPassShortGameCheck.addEventListener("click", () => {
    awardNerdCheck("practicePassed");
    if (shortGameStatus) shortGameStatus.textContent = "✅ Coach Check #2 passed! Practice / Short Game benchmark unlocked toward Full Nerd Mode (L3).";
  });
}

// Video Swing Coach (Library Upload + Live Camera + On-Device Swing Trimmer) + Saved Swings Locker
const videoLibraryInput = document.getElementById("videoLibraryInput");
const videoCameraInput = document.getElementById("videoCameraInput");
const trimBox = document.getElementById("trimBox");
const previewVideo = document.getElementById("previewVideo");
const trimStart = document.getElementById("trimStart");
const trimEnd = document.getElementById("trimEnd");
const trimStartVal = document.getElementById("trimStartVal");
const trimEndVal = document.getElementById("trimEndVal");
const phaseStrip = document.getElementById("phaseStrip");
const fixCard = document.getElementById("fixCard");
const swingStatus = document.getElementById("swingStatus");
const lockerList = document.getElementById("lockerList");

let activeVideoFile = null;
let activeVideoUrl = "";

function renderLocker() {
  const list = loadSavedSwings();
  if (!list.length) {
    lockerList.textContent = "No saved swings yet — upload a clip or tap Instant Fix above!";
    return;
  }
  lockerList.innerHTML = list
    .slice(0, 6)
    .map(
      (s) =>
        `<div style="padding:8px 0;border-bottom:1px solid #1d3f32;">` +
        `<strong>${s.club} · ${s.miss}</strong> <small style="color:#fde68a;">(${s.date})</small>` +
        `<div style="font-size:12px;margin-top:3px;white-space:pre-line;">${s.summary}</div></div>`
    )
    .join("");
}

async function runSwingAnalysis(frames = []) {
  const club = document.getElementById("clubSel").value;
  const miss = document.getElementById("missSel").value;
  const notes = document.getElementById("swingNotes").value.trim();
  const levelName = SKILL_LEVELS[activeLevelIdx].name;
  const apiKey = localStorage.getItem("swinglab_gemini_key") || "";
  const profileStr = `${domProfile.swingSide} Swing, ${domProfile.domHand} Hand Dominant, ${domProfile.domEye} Eye Dominant`;

  swingStatus.textContent = apiKey && frames.length ? "Analyzing 4 swing phases with Gemini Vision..." : "Building Plain-English Fix...";
  try {
    const res = await analyzeSwingPlainEnglish({ club, miss, levelName, notes, profile: profileStr, frames, apiKey });
    fixCard.style.display = "flex";
    fixCard.innerHTML = `<div style="font-size:11px;font-weight:800;color:#6ee7b7;">${res.mode}</div>` +
      `<div style="white-space:pre-line;font-size:14px;line-height:1.55;">${res.text.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")}</div>`;
    saveSwingToLocker({
      date: new Date().toLocaleDateString(),
      club,
      miss,
      summary: res.text.replace(/\*\*/g, ""),
    });
    awardNerdCheck("swingPassed");
    renderLocker();
renderMindGuide();
initRoutineBuilder();
renderBeginnerGuide();
    swingStatus.textContent = "✅ Saved to your offline Swings Locker! Hit 5 balls, then upload Swing #2!";
  } catch (err) {
    swingStatus.textContent = "Coach error: " + err.message;
  }
}

function loadVideoForTrimming(file) {
  if (!file) return;
  activeVideoFile = file;
  if (activeVideoUrl) URL.revokeObjectURL(activeVideoUrl);
  activeVideoUrl = URL.createObjectURL(file);
  previewVideo.src = activeVideoUrl;
  trimBox.style.display = "flex";
  swingStatus.textContent = "Video loaded! Slide Start & End to frame your actual swing, then tap Analyze.";

  previewVideo.onloadedmetadata = () => {
    const dur = Math.max(1.0, previewVideo.duration || 5.0);
    trimStart.max = dur.toFixed(1);
    trimEnd.max = dur.toFixed(1);
    trimStart.value = "0";
    trimEnd.value = dur.toFixed(1);
    trimStartVal.textContent = "0.0s";
    trimEndVal.textContent = `${dur.toFixed(1)}s`;
  };
}

trimStart.addEventListener("input", () => {
  const s = Number(trimStart.value);
  if (s >= Number(trimEnd.value) - 0.3) {
    trimEnd.value = Math.min(Number(trimEnd.max), s + 0.5).toFixed(1);
    trimEndVal.textContent = `${Number(trimEnd.value).toFixed(1)}s`;
  }
  trimStartVal.textContent = `${s.toFixed(1)}s`;
  previewVideo.currentTime = s;
});

trimEnd.addEventListener("input", () => {
  const e = Number(trimEnd.value);
  if (e <= Number(trimStart.value) + 0.3) {
    trimStart.value = Math.max(0, e - 0.5).toFixed(1);
    trimStartVal.textContent = `${Number(trimStart.value).toFixed(1)}s`;
  }
  trimEndVal.textContent = `${e.toFixed(1)}s`;
  previewVideo.currentTime = e;
});

document.getElementById("btnAnalyzeTrim").addEventListener("click", async () => {
  if (!activeVideoFile) return;
  const s0 = Number(trimStart.value);
  const s1 = Number(trimEnd.value);
  swingStatus.textContent = `Extracting Setup → Top → Impact → Finish (${s0.toFixed(1)}s–${s1.toFixed(1)}s)...`;
  try {
    const frames = await extractFourPhaseFrames(activeVideoFile, s0, s1);
    phaseStrip.style.display = "grid";
    phaseStrip.innerHTML = frames
      .map((f) => `<div class="phase-item"><img src="${f.dataUrl}" alt="${f.label}" /><span>${f.label}</span></div>`)
      .join("");
    await runSwingAnalysis(frames);
  } catch (err) {
    swingStatus.textContent = err.message;
  }
});

videoLibraryInput.addEventListener("change", () => loadVideoForTrimming(videoLibraryInput.files?.[0]));
videoCameraInput.addEventListener("change", () => loadVideoForTrimming(videoCameraInput.files?.[0]));
document.getElementById("btnQuickFix").addEventListener("click", () => runSwingAnalysis([]));

// 🤖 AI Iron Byron Simulator
const byronCanvas = document.getElementById("byronCanvas");
const byronModeSel = document.getElementById("byronModeSel");
const byronCamSel = document.getElementById("byronCamSel");
const byronLookSel = document.getElementById("byronLookSel");
const byronSpeed = document.getElementById("byronSpeed");
const byronScrub = document.getElementById("byronScrub");
const btnByronPlay = document.getElementById("btnByronPlay");
const byronAdvice = document.getElementById("byronAdvice");
const missSel = document.getElementById("missSel");
const clubSel = document.getElementById("clubSel");

const byronSim = new IronByronSim(byronCanvas);
byronSim.swingSide = domProfile.swingSide;
byronSim.clubType = clubSel.value;

const FIND_MISS_KEYS = Object.keys(BYRON_FAULTS);
let findMissActive = false;
let findMissIdx = 0;
let prevByronT = 0;

function updateByronAdvice() {
  if (findMissActive) {
    const curMiss = FIND_MISS_KEYS[findMissIdx % FIND_MISS_KEYS.length];
    byronSim.mode = "compare";
    byronSim.missType = curMiss;
    const info = BYRON_FAULTS[curMiss];
    byronAdvice.innerHTML =
      `<strong>🧭 Find My Miss (${findMissIdx + 1} of ${FIND_MISS_KEYS.length}): ${curMiss}</strong>${info.faultNote}` +
      `<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;">` +
      `<button id="btnLockFoundMiss" class="btn btn-gold" style="min-height:36px;padding:6px 12px;font-size:12px;" type="button">🎯 That's My Miss — Show Me the Cure!</button>` +
      `<button id="btnNextFindMiss" class="btn" style="min-height:36px;padding:6px 12px;font-size:12px;" type="button">Next Miss →</button>` +
      `</div>`;
    document.getElementById("btnLockFoundMiss").addEventListener("click", () => {
      findMissActive = false;
      missSel.value = curMiss;
      byronModeSel.value = "exaggerate";
      byronSim.mode = "exaggerate";
      byronSim.missType = curMiss;
      updateByronAdvice();
      byronSim.draw();
    });
    document.getElementById("btnNextFindMiss").addEventListener("click", () => {
      findMissIdx = (findMissIdx + 1) % FIND_MISS_KEYS.length;
      byronSim.t = 0;
      updateByronAdvice();
      byronSim.draw();
    });
    return;
  }

  const miss = BYRON_FAULTS[missSel.value] ? missSel.value : "Slice / Push Right";
  byronSim.missType = miss;
  const info = BYRON_FAULTS[miss];
  if (byronSim.mode === "exaggerate") {
    byronAdvice.innerHTML = `<strong>🤖 AIron Brian — Exaggeration Cure (${miss})</strong>${info.exagNote}<div style="margin-top:4px;color:#6ee7b7;"><strong>Feel Cue:</strong> ${info.cue}</div>`;
  } else if (byronSim.mode === "compare") {
    byronAdvice.innerHTML = `<strong>🤖 AIron Brian — What's Going Wrong (${miss})</strong>${info.faultNote}<div style="margin-top:4px;color:#fde68a;"><strong>Tip:</strong> Switch dropdown above to <em>🔥 Exaggerate-the-Fix Drill</em> to see the cure!</div>`;
  } else {
    byronAdvice.innerHTML = `<strong>🔍 Just Checking — Textbook AIron Brian (No Miss)</strong>Smooth 1-2 tempo back, wide trail elbow dropping into your front pocket, hit ball-then-grass (eyes 1" in front on irons), and hold a tall balanced finish!`;
  }
}

byronSim.onTick = (t) => {
  byronScrub.value = String(Math.round(t * 100));
  if (findMissActive && t < prevByronT) {
    findMissIdx = (findMissIdx + 1) % FIND_MISS_KEYS.length;
    updateByronAdvice();
  }
  prevByronT = t;
};
byronModeSel.addEventListener("change", () => {
  if (byronModeSel.value === "find_miss") {
    findMissActive = true;
    findMissIdx = 0;
    byronSim.t = 0;
  } else {
    findMissActive = false;
    byronSim.mode = byronModeSel.value;
  }
  updateByronAdvice();
  byronSim.draw();
});
byronCamSel.addEventListener("change", () => {
  byronSim.camera = byronCamSel.value;
  byronSim.draw();
});
byronLookSel.addEventListener("change", () => {
  byronSim.look = byronLookSel.value;
  byronSim.draw();
});
clubSel.addEventListener("change", () => {
  byronSim.clubType = clubSel.value;
  byronSim.draw();
});
missSel.addEventListener("change", () => {
  if (missSel.value === "Just Checking (No Specific Miss)") {
    findMissActive = false;
    byronModeSel.value = "perfect";
    byronSim.mode = "perfect";
  } else if (missSel.value === "Find My Miss (Not Sure Yet)") {
    findMissActive = true;
    findMissIdx = 0;
    byronModeSel.value = "find_miss";
    byronSim.t = 0;
  } else {
    findMissActive = false;
    if (byronModeSel.value === "find_miss" || byronModeSel.value === "perfect") {
      byronModeSel.value = "compare";
      byronSim.mode = "compare";
    }
  }
  updateByronAdvice();
  byronSim.draw();
});
byronSpeed.addEventListener("change", () => { byronSim.speed = Number(byronSpeed.value); });
btnByronPlay.addEventListener("click", () => {
  byronSim.playing = !byronSim.playing;
  btnByronPlay.textContent = byronSim.playing ? "⏸ Pause" : "▶ Play";
});
byronScrub.addEventListener("input", () => {
  byronSim.playing = false;
  btnByronPlay.textContent = "▶ Play";
  byronSim.t = Number(byronScrub.value) / 100;
  byronSim.draw();
});
updateByronAdvice();
byronSim.start();

// 🧠 Mind Coach: Caddy Tracker Pointer, 3-Step Routine Builder & Plain-English Guide
let mindData = loadMindData();

const btnJumpCaddyRoutine = document.getElementById("btnJumpCaddyRoutine");
if (btnJumpCaddyRoutine) {
  btnJumpCaddyRoutine.addEventListener("click", () => {
    switchTab("tab-caddy");
    const card = document.getElementById("caddyMindCard");
    if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

const routineThinkSel = document.getElementById("routineThinkSel");
const routinePlaySel = document.getElementById("routinePlaySel");
const routineMemSel = document.getElementById("routineMemSel");
const routineCustomIn = document.getElementById("routineCustomIn");
const myRoutineCard = document.getElementById("myRoutineCard");

function renderMindGuide() {
  const ben = document.getElementById("mindBenefitsList");
  const box = document.getElementById("mindBoxesList");
  ben.innerHTML = MIND_COACH_BENEFITS.map(
    (b) => `<div class="rule-pill"><strong>${b.title}</strong>${b.detail}</div>`
  ).join("");
  box.innerHTML = ROUTINE_BOXES.map(
    (r) => `<div class="rule-pill"><strong>${r.box}</strong><div style="font-size:11px;color:#6ee7b7;margin-bottom:3px;">${r.when}</div>${r.steps}</div>`
  ).join("");
}

function initRoutineBuilder() {
  const fill = (sel, opts, cur) => {
    sel.innerHTML = opts.map((o) => `<option${o === cur ? " selected" : ""}>${o}</option>`).join("");
  };
  fill(routineThinkSel, ROUTINE_OPTIONS.think, mindData.routine.thinkCue);
  fill(routinePlaySel, ROUTINE_OPTIONS.play, mindData.routine.playCue);
  fill(routineMemSel, ROUTINE_OPTIONS.memory, mindData.routine.memoryCue);
  routineCustomIn.value = mindData.routine.customCue || "";

  const updateCard = () => {
    mindData.routine = {
      thinkCue: routineThinkSel.value,
      playCue: routinePlaySel.value,
      memoryCue: routineMemSel.value,
      customCue: routineCustomIn.value.trim(),
    };
    saveMindData(mindData);
    myRoutineCard.innerHTML =
      `<div style="font-size:13px;font-weight:900;color:#fde68a;">📋 My On-Course Pre-Shot Routine Card</div>` +
      `<div style="font-size:13px;line-height:1.5;">` +
      `<div><strong>1. 🧠 Plan Zone:</strong> ${mindData.routine.thinkCue}</div>` +
      `<div><strong>2. 🎯 Swing Zone:</strong> ${mindData.routine.playCue}</div>` +
      `<div><strong>3. 🧹 Reset Zone:</strong> ${mindData.routine.memoryCue}</div>` +
      (mindData.routine.customCue ? `<div style="margin-top:4px;color:#6ee7b7;"><strong>⚡ Personal Trigger:</strong> ${mindData.routine.customCue}</div>` : "") +
      `</div>`;
  };
  [routineThinkSel, routinePlaySel, routineMemSel].forEach((el) => el.addEventListener("change", updateCard));
  routineCustomIn.addEventListener("input", updateCard);
  updateCard();
}

// Box Breathing Mind Coach
const breathRing = document.getElementById("breathRing");
const breathPhase = document.getElementById("breathPhase");
const breathCount = document.getElementById("breathCount");
const btnBreath = document.getElementById("btnBreath");

btnBreath.addEventListener("click", () => {
  if (breathTimer) {
    clearInterval(breathTimer);
    breathTimer = null;
    breathPhase.textContent = "READY";
    breathCount.textContent = "4-4-4-4";
    breathRing.style.transform = "scale(1)";
    btnBreath.textContent = "▶ Start Box Breathing";
    return;
  }
  const steps = [
    { label: "BREATHE IN", scale: 1.18 },
    { label: "HOLD", scale: 1.18 },
    { label: "BREATHE OUT", scale: 0.9 },
    { label: "HOLD", scale: 0.9 },
  ];
  let idx = 0;
  let sec = 4;
  btnBreath.textContent = "■ Stop Breathing";
  const tick = () => {
    const st = steps[idx];
    breathPhase.textContent = st.label;
    breathCount.textContent = String(sec);
    breathRing.style.transform = `scale(${st.scale})`;
    sec--;
    if (sec < 1) {
      sec = 4;
      idx = (idx + 1) % steps.length;
    }
  };
  tick();
  breathTimer = setInterval(tick, 1000);
});

// 📖 Beginner's First-Time Golf Coach Guide Modal
const beginnerGuideModal = document.getElementById("beginnerGuideModal");
const beginnerGuideBody = document.getElementById("beginnerGuideBody");

function renderBeginnerGuide() {
  beginnerGuideBody.innerHTML = BEGINNER_COACH_GUIDE.map(
    (sec) =>
      `<div class="rule-pill" style="display:flex;flex-direction:column;gap:6px;padding:12px;">` +
      `<strong style="color:#fde68a;font-size:14px;">${sec.title}</strong>` +
      `<div style="font-size:11px;color:#6ee7b7;font-weight:700;">${sec.badge}</div>` +
      sec.bullets.map((b) => `<div style="font-size:12.5px;line-height:1.48;">• ${b}</div>`).join("") +
      (sec.jumpTab
        ? `<button class="btn btn-primary" data-bg-jump="${sec.jumpTab}" data-bg-mode="${sec.jumpMode || ""}" style="margin-top:4px;min-height:36px;padding:6px 12px;font-size:12px;" type="button">${sec.jumpLabel}</button>`
        : "") +
      `</div>`
  ).join("");

  beginnerGuideBody.querySelectorAll("[data-bg-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tabId = btn.dataset.bgJump;
      const mode = btn.dataset.bgMode;
      beginnerGuideModal.classList.remove("open");
      switchTab(tabId);
      if (mode === "perfect") {
        findMissActive = false;
        byronModeSel.value = "perfect";
        byronSim.mode = "perfect";
        updateByronAdvice();
        byronSim.draw();
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
}

document.getElementById("btnOpenBeginnerGuide").addEventListener("click", () => beginnerGuideModal.classList.add("open"));
document.getElementById("btnCloseGuideTop").addEventListener("click", () => beginnerGuideModal.classList.remove("open"));
document.getElementById("btnCloseGuideBot").addEventListener("click", () => beginnerGuideModal.classList.remove("open"));

// 📤 1-Tap Share Swing Lab & 💬 Beta Tester Feedback
document.getElementById("btnShareSwing").addEventListener("click", async () => {
  const url = window.location.href;
  const text = "Check out Swing Lab — How Low Can You Go (free offline golf coach for iPhone & Android)! Has 3D AIron Brian, Video Trimmer, Smart Caddy, Practice Proof & Mind Coach:";
  try {
    if (navigator.share) {
      await navigator.share({ title: "⛳ Swing Lab — How Low Can You Go", text, url });
      swingStatus.textContent = "✅ Shared Swing Lab with a golf mate!";
      return;
    }
  } catch (err) {
    if (err && err.name === "AbortError") return;
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    swingStatus.textContent = "✅ Swing Lab link copied — paste it into any text or chat!";
  } catch (_) {
    swingStatus.textContent = `Share link: ${url}`;
  }
});

const swingFeedbackModal = document.getElementById("swingFeedbackModal");
const swFbNote = document.getElementById("swFbNote");
const swFbStatus = document.getElementById("swFbStatus");
let selectedSwFbRate = "🔥 Love It!";

document.querySelectorAll(".sw-fb-rate").forEach((btn) => {
  btn.addEventListener("click", () => {
    selectedSwFbRate = btn.dataset.rate;
    document.querySelectorAll(".sw-fb-rate").forEach((b) => {
      b.style.borderColor = b === btn ? "#fde68a" : "";
      b.style.background = b === btn ? "rgba(245,158,11,0.28)" : "";
    });
  });
});

function buildSwingFeedbackText() {
  const note = swFbNote.value.trim() || "(No extra notes)";
  return `⛳ Swing Lab Beta Feedback\nRating: ${selectedSwFbRate}\nNotes: ${note}\nApp: ${window.location.href}`;
}

document.getElementById("btnOpenSwingFeedback").addEventListener("click", () => {
  swFbStatus.textContent = "";
  swingFeedbackModal.classList.add("open");
});
document.getElementById("btnCloseSwingFb").addEventListener("click", () => swingFeedbackModal.classList.remove("open"));
document.getElementById("btnSendSwFb").addEventListener("click", async () => {
  const text = buildSwingFeedbackText();
  try {
    if (navigator.share) {
      await navigator.share({ title: "Swing Lab Beta Feedback", text });
      swFbStatus.textContent = "✅ Thanks heaps for sending your feedback!";
      return;
    }
  } catch (err) {
    if (err && err.name === "AbortError") return;
  }
  try {
    await navigator.clipboard.writeText(text);
    swFbStatus.textContent = "✅ Feedback copied — paste straight into your message reply!";
  } catch (_) {
    swFbStatus.textContent = "Copy your note above and text it straight back — cheers!";
  }
});
document.getElementById("btnCopySwFb").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(buildSwingFeedbackText());
    swFbStatus.textContent = "✅ Copied! Paste straight into a text or chat reply!";
  } catch (_) {
    swFbStatus.textContent = "Select and copy your note above — cheers!";
  }
});

// Settings Modal (includes Coach / Pro Override for Full Nerd Mode L3)
const settingsModal = document.getElementById("settingsModal");
const geminiKeyIn = document.getElementById("geminiKeyIn");
const coachOverrideChk = document.getElementById("coachOverrideChk");
document.getElementById("btnOpenSettings").addEventListener("click", () => {
  geminiKeyIn.value = localStorage.getItem("swinglab_gemini_key") || "";
  if (coachOverrideChk) coachOverrideChk.checked = Boolean(nerdUnlocks.coachOverride);
  settingsModal.classList.add("open");
});
document.getElementById("btnCloseSettings").addEventListener("click", () => settingsModal.classList.remove("open"));
if (coachOverrideChk) {
  coachOverrideChk.addEventListener("change", () => {
    nerdUnlocks = { ...nerdUnlocks, coachOverride: Boolean(coachOverrideChk.checked) };
    saveNerdUnlocks(nerdUnlocks);
    renderLevels();
    renderCaddy();
  });
}
document.getElementById("btnSaveKey").addEventListener("click", () => {
  localStorage.setItem("swinglab_gemini_key", geminiKeyIn.value.trim());
  if (coachOverrideChk) {
    nerdUnlocks = { ...nerdUnlocks, coachOverride: Boolean(coachOverrideChk.checked) };
    saveNerdUnlocks(nerdUnlocks);
    renderLevels();
    renderCaddy();
  }
  settingsModal.classList.remove("open");
  swingStatus.textContent = "Settings & Coach Override saved on this phone!";
});

// Boot
renderLevels();
renderDomProfile();
renderCaddyBagEditor();
renderCaddy();
renderCaddyShotRoutine();
renderTrickyLies();
renderPracticeTracker();
renderLocker();
renderMindGuide();
initRoutineBuilder();
renderBeginnerGuide();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
