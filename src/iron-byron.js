/**
 * 🤖 AIron Brian v9 — Realistic 3D-projected Tour golfer (100% offline Canvas, no libraries).
 *
 * World coordinates (metres): +X = toward the target (golfer's lead side), +Y = up, +Z = toward the ball / face-on camera.
 * A right-handed golfer faces +Z, so the trail (right) side is -X. Left-handed swings are mirrored at draw time.
 */

export const BYRON_FAULTS = {
  "Slice / Push Right": {
    faultNote: "Watch the RED clubhead cast outward over the top on the downswing — cutting across the ball from out-to-in creates slice spin.",
    exagNote: "🔥 AIRON BRIAN EXAGGERATION CURE: Drop your trail elbow WAY down toward your back pocket and swing exaggeratedly out toward right-centre field!",
    cue: "Feel like you're skipping a flat stone out to the right — let the hands drop before the shoulders turn.",
  },
  "Hook / Pull Left": {
    faultNote: "Watch the RED hips stall right before impact while the wrists flip hard shut — snapping the ball dead left.",
    exagNote: "🔥 AIRON BRIAN EXAGGERATION CURE: Hold the clubface slightly open and keep your chest rotating ALL the way to the target with zero wrist flip!",
    cue: "Keep your lead glove logo pointing at the target long after impact — finish with quiet hands.",
  },
  "Fat / Chunky": {
    faultNote: "Watch the RED weight stay stuck back on the trail foot — the club bottoms out 10 cm BEHIND the ball and chunks the turf.",
    exagNote: "🔥 AIRON BRIAN EXAGGERATION CURE: Bump your front hip aggressively 8 cm toward the target BEFORE your arms drop — hit ball first, grass second!",
    cue: "Stomp your lead heel to start the downswing so the bottom of your swing arc shifts cleanly in front of the ball.",
  },
  "Thin / Topped": {
    faultNote: "Watch the RED spine stand straight up right before impact — lifting your chest pulls the clubhead up into the top half of the ball.",
    exagNote: "🔥 AIRON BRIAN EXAGGERATION CURE: Stay exaggeratedly down in your belt-buckle posture until your trail shoulder literally brushes your chin!",
    cue: "Keep your nose steady over the ball through impact — trust the loft of the club to lift it.",
  },
};

// ---------- small math helpers ----------
const DEG = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function lerp(a, b, t) { return a + (b - a) * t; }
function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}
const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vmul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vlen = (a) => Math.hypot(a[0], a[1], a[2]);
function vnorm(a) {
  const l = vlen(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
const vlerp = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Cubic Hermite (cardinal) interpolation through scalar keys [[t, v], ...] — smooth, no stop-and-go. */
function curve(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  const n = keys.length;
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0;
  while (i < n - 2 && t > keys[i + 1][0]) i++;
  const [t0, v0] = keys[i];
  const [t1, v1] = keys[i + 1];
  const m0 = i === 0 ? 0 : (v1 - keys[i - 1][1]) / (t1 - keys[i - 1][0]);
  const m1 = i + 1 === n - 1 ? 0 : (keys[i + 2][1] - v0) / (keys[i + 2][0] - t0);
  const h = t1 - t0;
  const u = (t - t0) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * h * m1;
}
function curveV(t, keys) {
  return [0, 1, 2].map((k) => curve(t, keys.map(([kt, kv]) => [kt, kv[k]])));
}

/**
 * Analytic 3D two-bone IK (knees & elbows). Returns the mid joint (knee/elbow) and the reachable end point.
 */
export function solveTwoBoneIK(root, target, l1, l2, pole) {
  const d = vsub(target, root);
  const rawDist = vlen(d) || 1e-6;
  const dist = clamp(rawDist, Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4);
  const dir = vmul(d, 1 / rawDist);
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let p = vsub(pole, vmul(dir, vdot(pole, dir)));
  if (vlen(p) < 1e-5) p = vcross(dir, [0, 1, 0]);
  p = vnorm(p);
  const joint = vadd(vadd(root, vmul(dir, a)), vmul(p, h));
  const end = vadd(root, vmul(dir, dist));
  return { joint, end };
}

// ---------- club / stance tables ----------
function clubSpecs(clubType = "7-Iron") {
  const c = String(clubType);
  if (/driver/i.test(c)) {
    return { name: "Driver", L: 1.12, half: 0.26, isDriver: true, ballFwd: 0.09, teeY: 0.05, carryM: 235, dist3D: 46, apex3D: 5.0, bounceH: 0.55, bounceFwd: 5.5 };
  }
  if (/hybrid|wood/i.test(c)) {
    return { name: "Hybrid", L: 1.03, half: 0.23, isDriver: false, ballFwd: 0.04, teeY: 0.021, carryM: 196, dist3D: 35, apex3D: 4.5, bounceH: 0.42, bounceFwd: 4.0 };
  }
  if (/sand/i.test(c)) {
    return { name: "Sand Wedge", L: 0.89, half: 0.17, isDriver: false, ballFwd: -0.05, teeY: 0.021, carryM: 94, dist3D: 15, apex3D: 4.7, bounceH: 0.18, bounceFwd: 1.1 };
  }
  if (/wedge/i.test(c)) {
    return { name: "Pitching Wedge", L: 0.90, half: 0.18, isDriver: false, ballFwd: -0.03, teeY: 0.021, carryM: 118, dist3D: 19, apex3D: 4.8, bounceH: 0.22, bounceFwd: 1.5 };
  }
  return { name: "7-Iron", L: 0.94, half: 0.20, isDriver: false, ballFwd: -0.04, teeY: 0.021, carryM: 152, dist3D: 26, apex3D: 4.7, bounceH: 0.30, bounceFwd: 2.4 };
}

// ---------- timing keyframes (t in [0,1]; impact at 0.665, post-impact extension 0.74, relaxed finish 0.94..1.00) ----------
const K = {
  hipTurn: [[0, 0], [0.10, 0], [0.40, -42], [0.56, 4], [0.665, 36], [0.75, 56], [0.87, 74], [1, 82]],
  shoulderTurn: [[0, 0], [0.10, 0], [0.40, -92], [0.56, -42], [0.665, 8], [0.75, 48], [0.87, 86], [1, 100]],
  hipShift: [[0, 0], [0.10, 0], [0.40, -0.05], [0.56, 0.03], [0.665, 0.09], [0.76, 0.13], [0.90, 0.16], [1, 0.17]],
  hinge: [[0, 28], [0.40, 29], [0.665, 26], [0.75, 22], [0.87, 13], [1, 8]],
  tilt: [[0, 5], [0.40, 8], [0.665, 12], [0.75, 11], [0.87, 7], [1, 4]],
  trailHeel: [[0, 0], [0.62, 0], [0.75, 0.04], [0.87, 0.09], [1, 0.12]],
  leadHeel: [[0, 0], [0.10, 0], [0.40, 0.035], [0.55, 0]],
  pelvisZ: [[0, -0.08], [0.665, -0.06], [0.82, -0.02], [1, 0.0]],
  pelvisY: [[0, 0.90], [0.40, 0.90], [0.665, 0.90], [0.78, 0.91], [1, 0.93]],
  // True Hogan-plane double-pendulum angles (rad): 0 = down at ball, negative = backswing (-X),
  // smooth post-impact extension through t=0.74..0.78 before folding softly into Tour finish
  handArc: [
    [0.00, 0.00], [0.08, 0.00], [0.20, -0.78], [0.30, -1.58], [0.40, -2.30],
    [0.50, -1.42], [0.58, -0.62], [0.665, 0.06], [0.74, 0.72], [0.82, 1.42], [0.91, 2.04], [1.00, 2.28],
  ],
  clubArc: [
    [0.00, 0.00], [0.08, 0.00], [0.20, -1.42], [0.30, -2.80], [0.40, -4.16],
    [0.50, -2.82], [0.58, -1.36], [0.665, 0.00], [0.74, 1.08], [0.82, 2.24], [0.91, 3.40], [1.00, 3.92],
  ],
};

function chestFrame(shoulderTurnDeg, spineDir) {
  const th = shoulderTurnDeg * DEG;
  let l = [Math.cos(th), 0, -Math.sin(th)];
  l = vnorm(vsub(l, vmul(spineDir, vdot(l, spineDir))));
  const f = vnorm(vcross(l, spineDir));
  return { l, f, s: spineDir };
}

function cameraRig(camera, w, h) {
  const dtl = camera === "dtl";
  // Pull DTL camera back ~15% with extra headroom so even Driver top-of-backswing never clips top edge
  return {
    yaw: dtl ? 1.36 : 0.24,
    pitch: dtl ? 0.11 : 0.13,
    cx: w * (dtl ? 0.43 : 0.48),
    gy: h * (dtl ? 0.88 : 0.86),
    S: h * (dtl ? 0.275 : 0.315),
    D: dtl ? 10.5 : 9,
    c0: [0.02, 0, 0.25],
  };
}

export function project3D(pt, rig) {
  const rel = vsub(pt, rig.c0);
  const cy = Math.cos(rig.yaw);
  const sy = Math.sin(rig.yaw);
  const x1 = rel[0] * cy + rel[2] * sy;
  const z1 = -rel[0] * sy + rel[2] * cy;
  const cp = Math.cos(rig.pitch);
  const sp = Math.sin(rig.pitch);
  const y1 = rel[1] * cp - z1 * sp;
  const z2 = rel[1] * sp + z1 * cp;
  const persp = rig.D / (rig.D - z2);
  const s = rig.S * persp;
  return { x: rig.cx + x1 * s, y: rig.gy - y1 * s, z: z2, s };
}

export function getSwingPhaseLabel(t) {
  if (t < 0.12) return "1. SETUP";
  if (t < 0.34) return "2. BACKSWING";
  if (t < 0.44) return "3. TOP OF SWING";
  if (t < 0.62) return "4. DOWNSWING SLOT";
  if (t < 0.70) return "5. IMPACT!";
  return "6. BALANCED FINISH";
}

/** Where the ball sits for a given club (derived from the address grip so the club always reaches it). */
function addressSetup(club) {
  const spine = vnorm([-Math.sin(5 * DEG), Math.cos(28 * DEG) * Math.cos(5 * DEG), Math.sin(28 * DEG)]);
  const pelvis = [0, 0.90, -0.08];
  const M = vadd(pelvis, vmul(spine, 0.52));
  const hands = [0.04, 0.86, 0.34];
  const ballX = hands[0] + club.ballFwd;
  const ballY = club.teeY;
  const dx = ballX - hands[0];
  const dy = ballY - hands[1];
  const dz = Math.sqrt(Math.max(0.01, club.L * club.L - dx * dx - dy * dy));
  return { ball: [ballX, ballY, hands[2] + dz], hands0: hands, pivot0: M };
}

/**
 * Compute the full 3D golfer + projected 2D joints for phase t in [0, 1].
 * variant: "perfect" | "fault" | "exaggerate"
 */
export function computeByronPose(t, missType = "Slice / Push Right", variant = "perfect", opts = {}) {
  const { clubType = "7-Iron", camera = "face_on", width = 720, height = 480 } = opts;
  t = clamp(t, 0, 1);
  const club = clubSpecs(clubType);
  const rig = cameraRig(camera, width, height);
  const setup = addressSetup(club);
  const ball = setup.ball;

  const ds = smoothstep(0.40, 0.62, t) * (1 - smoothstep(0.78, 0.98, t));
  const imp = smoothstep(0.50, 0.68, t);
  const isF = variant === "fault";
  const isE = variant === "exaggerate";

  let hipTurn = curve(t, K.hipTurn);
  let shTurn = curve(t, K.shoulderTurn);
  let hipShift = curve(t, K.hipShift);
  let hinge = curve(t, K.hinge);
  let tilt = curve(t, K.tilt);
  let pelvisY = curve(t, K.pelvisY);
  let pelvisZ = curve(t, K.pelvisZ);
  let handArc = curve(t, K.handArc);
  let clubArc = curve(t, K.clubArc);
  let planeDev = -0.06 * ds; // subtle pro transition shallowing
  let impactOff = [0, 0, 0];

  if (isF || isE) {
    if (missType === "Slice / Push Right") {
      if (isF) {
        shTurn += 18 * ds; hipShift -= 0.04 * ds;
        planeDev += 0.32 * ds; // over-the-top outside plane
        handArc += 0.22 * ds;
        clubArc += 0.42 * ds; // early cast release
      } else {
        shTurn -= 10 * ds; hipTurn += 8 * ds; hipShift += 0.04 * imp;
        planeDev -= 0.28 * ds; // deep inside slot!
        handArc -= 0.16 * ds;
        clubArc -= 0.22 * ds; // retained lag inside slot
      }
    } else if (missType === "Hook / Pull Left") {
      if (isF) {
        hipTurn -= 26 * imp; hipShift -= 0.05 * imp; shTurn -= 6 * imp;
        clubArc += 0.45 * smoothstep(0.58, 0.78, t); // hard wrist flip shut
      } else {
        hipTurn += 20 * imp;
        clubArc -= 0.28 * smoothstep(0.58, 0.80, t); // quiet hands hold-off
      }
    } else if (missType === "Fat / Chunky") {
      if (isF) {
        hipShift -= 0.15 * imp; pelvisY -= 0.06 * ds; tilt += 7 * imp; impactOff = [-0.13, -0.012, 0];
      } else {
        hipShift += 0.08 * imp; tilt -= 4 * imp;
      }
    } else if (missType === "Thin / Topped") {
      if (isF) {
        hinge -= 15 * smoothstep(0.5, 0.72, t); pelvisZ += 0.10 * imp; pelvisY += 0.05 * imp; impactOff = [0, 0.04, 0];
      } else {
        hinge += 8 * smoothstep(0.48, 0.78, t);
      }
    }
  }

  // ---- pelvis, spine, shoulders, head ----
  const pelvis = [hipShift, pelvisY, pelvisZ];
  const spine = vnorm([-Math.sin(tilt * DEG), Math.cos(hinge * DEG) * Math.cos(tilt * DEG), Math.sin(hinge * DEG)]);
  const M = vadd(pelvis, vmul(spine, 0.52));
  const fr = chestFrame(shTurn, spine);
  const shL = vadd(vadd(M, vmul(fr.l, 0.20)), [0, 0.025, 0]);
  const shR = vadd(vadd(M, vmul(fr.l, -0.20)), [0, -0.025, 0]);
  const neck = vadd(M, vmul(spine, 0.07));
  const head = vadd(neck, vadd(vmul(spine, 0.14), [0, 0, 0.02]));

  const hipLat = [Math.cos(hipTurn * DEG), 0, -Math.sin(hipTurn * DEG)];
  const hipL = vadd(pelvis, vmul(hipLat, 0.10));
  const hipR = vadd(pelvis, vmul(hipLat, -0.10));

  // ---- feet & legs ----
  const half = club.half;
  const leadHeel = curve(t, K.leadHeel);
  const trailHeel = curve(t, K.trailHeel);
  const ankleL = [half + 0.015 * smoothstep(0.66, 1, t), 0.075 + leadHeel, 0.0];
  const ankleR = [-half + 0.03 * smoothstep(0.66, 1, t), 0.075 + trailHeel, 0.0 + 0.04 * smoothstep(0.66, 1, t)];
  const kneeL = solveTwoBoneIK(hipL, ankleL, 0.46, 0.45, vnorm([0.30, 0, 1])).joint;
  const kneeR = solveTwoBoneIK(hipR, ankleR, 0.46, 0.45, vnorm([-0.30, 0, 1])).joint;

  // ---- hands, arms & club on true 3D inclined swing plane (Hogan's pane of glass!) ----
  const pivot = vadd(M, [0, -0.03, 0.06]);
  const planeTilt = (club.isDriver ? 48 : 56) * DEG;
  const planeDown = [0, -Math.sin(planeTilt), Math.cos(planeTilt)];
  const planeTarget = [1, 0, 0];
  const planeNorm = vnorm(vcross(planeDown, planeTarget)); // + = steep/over-the-top (+Y, +Z), - = shallow/inside (-Y, -Z)

  const handRadius = 0.50;
  // Post-impact extension reach: both arms extend cleanly toward target (t ~ 0.67..0.79) before folding into Tour finish
  const extBlend = smoothstep(0.65, 0.74, t) * (1 - smoothstep(0.79, 0.92, t));
  const effHandRadius = handRadius + 0.045 * extBlend;
  const handDir = vnorm(vadd(
    vadd(vmul(planeDown, Math.cos(handArc)), vmul(planeTarget, Math.sin(handArc))),
    vmul(planeNorm, planeDev * 0.45)
  ));
  let hands = vadd(pivot, vmul(handDir, effHandRadius));
  if (isF && missType === "Thin / Topped") hands = vadd(hands, [0, 0.06 * ds, 0]);

  const wAddr = 1 - smoothstep(0.04, 0.15, t);
  // Wide, smooth bell centered at impact (t = 0.665) for velocity-preserving height/depth alignment
  // (NEVER pins club angle to stationary ball, so clubhead peaks smoothly right through impact with zero brake/snap!)
  const impBell = Math.exp(-Math.pow((t - 0.665) / 0.13, 2));
  const target = vadd(ball, impBell > wAddr ? impactOff : [0, 0, 0]);

  if (wAddr > 0) {
    const toBall = vsub(ball, hands);
    const d = vlen(toBall) || 1;
    const fixed = vsub(ball, vmul(toBall, club.L / d));
    hands = vlerp(hands, fixed, wAddr * 0.85);
  } else if (impBell > 0.01) {
    // Shift hands smoothly by the exact constant offset so planeDown * L meets target at t = 0.665 without killing club speed
    const idealImpHands = vsub(target, vmul(planeDown, club.L));
    const corrY = (idealImpHands[1] - hands[1]) * 0.65;
    const corrZ = (idealImpHands[2] - hands[2]) * 0.75;
    hands = vadd(hands, [0, corrY * impBell, corrZ * impBell]);
  }

  // Keep both arms smoothly within physical reach (avoids elbow IK singularity flip at extension)
  const toH = vsub(hands, shL);
  const reach = vlen(toH);
  if (reach > 0.575) hands = vadd(shL, vmul(toH, 0.575 / reach));

  // Stable elbow pole vectors blended smoothly across impact so elbows never flip suddenly
  const poleL = vnorm(vadd(vmul(fr.l, 0.25), vadd(vmul(spine, -0.35), vmul(fr.f, -0.55))));
  const poleR = vnorm(vadd(vmul(fr.l, -0.25), vadd(vmul(spine, -0.55), vmul(fr.f, -0.45))));
  const elbowL = solveTwoBoneIK(shL, hands, 0.31, 0.29, poleL).joint;
  const elbowR = solveTwoBoneIK(shR, hands, 0.31, 0.29, poleR).joint;

  // Club shaft sweeps full circular 360-degree arc on Hogan's plane (back -> up -> over -> down -> impact -> extension -> finish!)
  const dirPlane = vnorm(vadd(
    vadd(vmul(planeDown, Math.cos(clubArc)), vmul(planeTarget, Math.sin(clubArc))),
    vmul(planeNorm, planeDev)
  ));
  const dirBall = vnorm(vsub(ball, hands));
  let dir = wAddr > 0 ? vnorm(vlerp(dirPlane, dirBall, wAddr)) : dirPlane;
  let clubHead = vadd(hands, vmul(dir, club.L));
  // Smooth ground clearance clamp
  const minHeadY = lerp(0.018, 0.008, Math.max(wAddr, impBell));
  if (clubHead[1] < minHeadY) clubHead = [clubHead[0], minHeadY, clubHead[2]];
  dir = vnorm(vsub(clubHead, hands));

  const joints3D = {
    pelvis, hipL, hipR, kneeL, kneeR, ankleL, ankleR,
    shoulderL: shL, shoulderR: shR, neck, head, elbowL, elbowR, hands, clubHead, ball, mid: M,
  };
  const P = {};
  for (const [k, v] of Object.entries(joints3D)) P[k] = project3D(v, rig);

  const p2d = {
    leftHip: P.hipL, rightHip: P.hipR, leftKnee: P.kneeL, rightKnee: P.kneeR,
    leftAnkle: P.ankleL, rightAnkle: P.ankleR, leftShoulder: P.shoulderL, rightShoulder: P.shoulderR,
    leftElbow: P.elbowL, rightElbow: P.elbowR, neck: P.neck, head: P.head, pelvis: P.pelvis, mid: P.mid,
    hands: P.hands, club: P.clubHead, ball: P.ball,
  };
  const midSh = { x: (P.shoulderL.x + P.shoulderR.x) / 2, y: (P.shoulderL.y + P.shoulderR.y) / 2 };

  return {
    groundY: P.ankleL.y + 0.075 * P.ankleL.s,
    ballX: P.ball.x,
    ballY: P.ball.y,
    leadFoot: { x: P.ankleL.x, y: P.ankleL.y },
    trailFoot: { x: P.ankleR.x, y: P.ankleR.y },
    hip: { x: P.pelvis.x, y: P.pelvis.y },
    shoulder: midSh,
    head: { x: P.head.x, y: P.head.y },
    hand: { x: P.hands.x, y: P.hands.y },
    club: { x: P.clubHead.x, y: P.clubHead.y },
    p2d,
    joints3D,
    rig,
    shaftDir: dir,
    gaze: null,
    metrics: {
      hipTurnDeg: hipTurn,
      shoulderTurnDeg: shTurn,
      xFactorDeg: Math.abs(shTurn - hipTurn),
      spineTiltDeg: tilt,
      hingeDeg: hinge,
      shaftLeanDeg: Math.atan2(hands[0] - ball[0], Math.max(0.2, hands[1])) / DEG,
    },
    isDriver: club.isDriver,
    clubSpec: club,
    divotX: ball[0] + (missType === "Fat / Chunky" && variant === "fault" ? -0.12 : 0.07),
    faultFocusJoint: missType === "Fat / Chunky" || missType === "Thin / Topped" ? "pelvis" : "hands",
    spine, frame: fr, hipTurnVec: hipLat,
  };
}

// ---------- shot physics for the Toptracer 3D ball flight & Carry HUD ----------
export function computeShotTelemetry(clubType = "7-Iron", missType = "Slice / Push Right", variant = "perfect", swingSide = "Right") {
  const club = clubSpecs(clubType);
  const isLefty = swingSide === "Left";
  const rightWord = isLefty ? "Left" : "Right";
  const leftWord = isLefty ? "Right" : "Left";

  if (variant === "fault") {
    if (missType === "Slice / Push Right") {
      const carryM = Math.round(club.carryM * 0.84);
      const offM = Math.round(club.carryM * 0.158);
      return {
        carryM,
        offlineM: offM,
        dist3D: club.dist3D * 0.84,
        apex3D: club.apex3D * 0.82,
        lateral3D: club.dist3D * 0.28,
        bounceH: club.bounceH * 0.75,
        bounceFwd: club.bounceFwd * 0.8,
        kind: "slice",
        isMiss: true,
        label: `🔴 ${carryM}m · ${offM}m ${rightWord}`,
      };
    }
    if (missType === "Hook / Pull Left") {
      const carryM = Math.round(club.carryM * 0.88);
      const offM = Math.round(club.carryM * 0.138);
      return {
        carryM,
        offlineM: -offM,
        dist3D: club.dist3D * 0.88,
        apex3D: club.apex3D * 0.62,
        lateral3D: -club.dist3D * 0.25,
        bounceH: club.bounceH * 0.95,
        bounceFwd: club.bounceFwd * 1.15,
        kind: "hook",
        isMiss: true,
        label: `🔴 ${carryM}m · ${offM}m ${leftWord}`,
      };
    }
    if (missType === "Fat / Chunky") {
      const carryM = Math.round(club.carryM * 0.45);
      return {
        carryM,
        offlineM: 4,
        dist3D: Math.max(7, club.dist3D * 0.36),
        apex3D: club.apex3D * 0.36,
        lateral3D: club.dist3D * 0.04,
        bounceH: 0.14,
        bounceFwd: 1.0,
        kind: "fat",
        isMiss: true,
        label: `🔴 ${carryM}m · Chunked`,
      };
    }
    if (missType === "Thin / Topped") {
      const carryM = Math.round(club.carryM * 0.83);
      return {
        carryM,
        offlineM: 0,
        dist3D: club.dist3D * 0.86,
        apex3D: Math.max(0.55, club.apex3D * 0.17),
        lateral3D: club.dist3D * 0.02,
        bounceH: club.bounceH * 1.35,
        bounceFwd: club.bounceFwd * 1.7,
        kind: "thin",
        isMiss: true,
        label: `🔴 ${carryM}m · Low Burner`,
      };
    }
  }

  if (variant === "exaggerate") {
    const carryM = Math.round(club.carryM * 1.03);
    const offM = Math.max(3, Math.round(club.carryM * 0.025));
    return {
      carryM,
      offlineM: -offM,
      dist3D: club.dist3D * 1.03,
      apex3D: club.apex3D * 1.04,
      lateral3D: -club.dist3D * 0.055,
      bounceH: club.bounceH,
      bounceFwd: club.bounceFwd * 1.05,
      kind: "draw",
      isMiss: false,
      label: `🟡 ${carryM}m · ${offM}m Draw`,
    };
  }

  return {
    carryM: club.carryM,
    offlineM: 0,
    dist3D: club.dist3D,
    apex3D: club.apex3D,
    lateral3D: 0,
    bounceH: club.bounceH,
    bounceFwd: club.bounceFwd,
    kind: "straight",
    isMiss: false,
    label: `🟢 ${club.carryM}m · Straight`,
  };
}

/**
 * 3D ball trajectory with realistic aerodynamic drag, lateral spin curve, and landing bounce.
 * u in [0, 1]: 0..0.84 airborne flight, 0.84..1.00 touchdown bounce & settle.
 * camera: "dtl" flies deep along +X; "face_on" flies diagonally up & across toward the scenic flagstick (+X, -Z)
 * so the full arc, landing bounce & Toptracer stay cleanly visible on-canvas.
 */
export function ballFlightPos(ball, u, prof, camera = "dtl") {
  const uu = clamp(u, 0, 1);
  if (uu <= 0) return [ball[0], ball[1], ball[2]];

  const landU = 0.84;
  const isFaceOn = camera === "face_on";

  if (isFaceOn) {
    // Scale 3/4 Face-On fairway depth (-Z) and horizontal reach (+X) by club carry so Driver bombs deep
    // near the distant flagstick, 7-Iron lands mid-green, and Wedges drop softly on the approach — all inside canvas!
    const carryScale = clamp(prof.dist3D / 26, 0.28, 1.75);
    const depthZ = -19.5 * carryScale;
    const baseFwdX = 8.6 * carryScale;
    // Slice curves further wide right (+X); Hook pulls inside left (-X); Fat stays short; Thin stays low
    const latX = prof.kind === "slice"
      ? 2.1 * carryScale
      : prof.kind === "hook"
      ? -2.4 * carryScale
      : prof.kind === "draw"
      ? -0.85 * carryScale
      : 0;
    const apexFO = prof.apex3D * 0.68;
    const bounceHFO = prof.bounceH * 0.85;
    const bounceDepthZ = -1.6 * clamp(prof.bounceFwd / 2.4, 0.4, 2.2);
    const bounceFwdX = 0.9 * clamp(prof.bounceFwd / 2.4, 0.4, 2.2);

    if (uu <= landU) {
      const a = uu / landU;
      const e = 1 - Math.pow(1 - a, 1.45);
      const curveShape = prof.kind === "slice"
        ? 0.15 * a + 0.85 * Math.pow(a, 2.1)
        : prof.kind === "hook"
        ? 0.25 * a + 0.75 * Math.pow(a, 1.9)
        : Math.pow(a, 1.8);
      const X = ball[0] + baseFwdX * e + latX * curveShape;
      const Y = ball[1] + apexFO * Math.sin(Math.PI * Math.pow(a, 0.82));
      const Z = ball[2] + depthZ * e;
      return [X, Math.max(0.021, Y), Z];
    }

    const b = (uu - landU) / (1 - landU);
    const landX = ball[0] + baseFwdX + latX;
    const landZ = ball[2] + depthZ;
    if (b < 0.65) {
      const b1 = b / 0.65;
      return [
        landX + bounceFwdX * 0.72 * b1,
        0.021 + bounceHFO * Math.sin(Math.PI * b1),
        landZ + bounceDepthZ * 0.72 * b1,
      ];
    }
    const b2 = (b - 0.65) / 0.35;
    return [
      landX + bounceFwdX * (0.72 + 0.28 * b2),
      0.021 + bounceHFO * 0.24 * Math.sin(Math.PI * b2),
      landZ + bounceDepthZ * (0.72 + 0.28 * b2),
    ];
  }

  // Down-the-Line (DTL) 3D flight deep down the +X fairway
  if (uu <= landU) {
    const a = uu / landU;
    const e = 1 - Math.pow(1 - a, 1.45);
    const X = ball[0] + prof.dist3D * e;
    const Y = ball[1] + prof.apex3D * Math.sin(Math.PI * Math.pow(a, 0.82));
    // Slight initial launch line + late spin curvature (banana slice / diving hook)
    const curveShape = prof.kind === "slice"
      ? 0.15 * a + 0.85 * Math.pow(a, 2.2)
      : prof.kind === "hook"
      ? 0.25 * a + 0.75 * Math.pow(a, 1.9)
      : Math.pow(a, 1.8);
    const Z = ball[2] + prof.lateral3D * curveShape;
    return [X, Math.max(0.021, Y), Z];
  }

  // Landing bounce + micro-settle rollout
  const b = (uu - landU) / (1 - landU);
  const landX = ball[0] + prof.dist3D;
  const landZ = ball[2] + prof.lateral3D;
  const latDrift = prof.lateral3D * 0.08 * b;
  if (b < 0.65) {
    const b1 = b / 0.65;
    const X = landX + prof.bounceFwd * 0.72 * b1;
    const Y = 0.021 + prof.bounceH * Math.sin(Math.PI * b1);
    return [X, Y, landZ + latDrift];
  }
  const b2 = (b - 0.65) / 0.35;
  const X = landX + prof.bounceFwd * (0.72 + 0.28 * b2);
  const Y = 0.021 + prof.bounceH * 0.24 * Math.sin(Math.PI * b2);
  return [X, Y, landZ + latDrift];
}

// ---------- drawing ----------
const PALETTES = {
  pro: {
    skin: ["#f0c4a0", "#d99c76", "#a86d4b"],
    pants: ["#4b5563", "#2f3640", "#1b2028"],
    shoeUpper: ["#ffffff", "#e5e7eb", "#9ca3af"],
    glove: ["#ffffff", "#f1f5f9", "#cbd5e1"],
    perfect: ["#3b6fd1", "#1f3b73", "#10224a"],
    fault: ["#e04b55", "#b4232c", "#6e1219"],
    exaggerate: ["#fbbf24", "#d99a1c", "#8f5f0b"],
  },
  cyber: {
    skin: ["#f1f5f9", "#94a3b8", "#475569"],
    pants: ["#94a3b8", "#475569", "#1e293b"],
    shoeUpper: ["#e2e8f0", "#64748b", "#1e293b"],
    glove: ["#e2e8f0", "#94a3b8", "#475569"],
    perfect: ["#a7f3d0", "#34d399", "#047857"],
    fault: ["#fecaca", "#f87171", "#991b1b"],
    exaggerate: ["#fde68a", "#fbbf24", "#92400e"],
  },
};

function grad(ctx, a, b, cols) {
  const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  g.addColorStop(0, cols[0]);
  g.addColorStop(0.5, cols[1]);
  g.addColorStop(1, cols[2]);
  return g;
}

function limb(ctx, a, b, ra, rb, cols, flat = null) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const r1 = ra * a.s;
  const r2 = rb * b.s;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const rm = (r1 + r2) / 2;
  // light from upper-left: gradient across the limb perpendicular
  const lx = -0.6;
  const ly = -0.8;
  const side = nx * lx + ny * ly >= 0 ? 1 : -1;
  ctx.fillStyle = flat || grad(ctx, { x: mid.x + nx * rm * side, y: mid.y + ny * rm * side }, { x: mid.x - nx * rm * side, y: mid.y - ny * rm * side }, cols);
  ctx.beginPath();
  ctx.moveTo(a.x + nx * r1, a.y + ny * r1);
  ctx.lineTo(b.x + nx * r2, b.y + ny * r2);
  ctx.arc(b.x, b.y, r2, Math.atan2(ny, nx), Math.atan2(-ny, -nx), true);
  ctx.lineTo(a.x - nx * r1, a.y - ny * r1);
  ctx.arc(a.x, a.y, r1, Math.atan2(-ny, -nx), Math.atan2(ny, nx), true);
  ctx.closePath();
  ctx.fill();
}

function ball3(ctx, p, r, cols, flat = null) {
  const rr = r * p.s;
  const g = ctx.createRadialGradient(p.x - rr * 0.35, p.y - rr * 0.35, rr * 0.1, p.x, p.y, rr);
  g.addColorStop(0, cols[0]);
  g.addColorStop(0.55, cols[1]);
  g.addColorStop(1, cols[2]);
  ctx.fillStyle = flat || g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
  ctx.fill();
}

export class IronByronSim {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.t = 0;
    this.playing = true;
    this.speed = 0.5;
    this.missType = "Slice / Push Right";
    this.swingSide = "Right"; // "Right" | "Left"
    this.mode = "compare"; // "compare" | "exaggerate" | "perfect"
    this.camera = "face_on"; // "face_on" | "dtl"
    this.look = "pro"; // "pro" | "cyber"
    this.clubType = "7-Iron";
    this.onTick = null;
    this.lastTs = 0;
    this.rafId = null;
    this._bg = null;
    this._bgKey = "";
    this._finishHold = 0;
    this.finishHoldSec = 1.25;
  }

  start() {
    if (this.rafId) return;
    this.lastTs = performance.now();
    const loop = (ts) => {
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      if (this.playing) {
        if (this.t >= 1.0) {
          // Hold Brian's balanced finish ~1.25s so the ball finishes its full flight + landing bounce
          this._finishHold += dt;
          if (this._finishHold >= this.finishHoldSec) {
            this._finishHold = 0;
            this.t = 0;
            if (this.onTick) this.onTick(this.t);
          }
        } else {
          this._finishHold = 0;
          const nextT = this.t + dt * 0.42 * this.speed;
          if (nextT >= 1.0) {
            this.t = 1.0;
          } else {
            this.t = nextT;
          }
          if (this.onTick) this.onTick(this.t);
        }
      }
      this.draw();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  _flightProgress() {
    if (this.t <= 0.665) return 0;
    const followFrac = clamp((this.t - 0.665) / 0.335, 0, 1);
    if (!this.playing && this._finishHold === 0) {
      // Manual scrubber maps full post-impact [0.665..1.0] across entire flight + bounce
      return followFrac;
    }
    const holdFrac = clamp(this._finishHold / Math.max(0.1, this.finishHoldSec), 0, 1);
    return clamp(followFrac * 0.42 + holdFrac * 0.58, 0, 1);
  }

  _opts() {
    return { clubType: this.clubType, camera: this.camera, width: this.canvas.width, height: this.canvas.height };
  }

  _pose(t, variant) {
    return computeByronPose(t, this.missType, variant, this._opts());
  }

  // Cached scenic background: sky, hills, treeline, striped fairway, bunker, flag
  _environment(w, h) {
    const key = `${w}x${h}`;
    if (this._bg && this._bgKey === key) return this._bg;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    const horizon = h * 0.46;
    const sky = g.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#1c3b6b");
    sky.addColorStop(0.55, "#4a7fb0");
    sky.addColorStop(1, "#f6c98a");
    g.fillStyle = sky;
    g.fillRect(0, 0, w, horizon + 2);
    // sun glow
    const sun = g.createRadialGradient(w * 0.78, horizon - 4, 4, w * 0.78, horizon - 4, w * 0.45);
    sun.addColorStop(0, "rgba(255,226,160,0.85)");
    sun.addColorStop(1, "rgba(255,226,160,0)");
    g.fillStyle = sun;
    g.fillRect(0, 0, w, horizon + 2);
    // wispy clouds
    g.fillStyle = "rgba(255,255,255,0.20)";
    [[0.18, 0.12, 90, 12], [0.55, 0.20, 120, 14], [0.82, 0.09, 80, 10]].forEach(([x, y, rw, rh]) => {
      g.beginPath();
      g.ellipse(w * x, h * y, rw, rh, 0, 0, Math.PI * 2);
      g.fill();
    });
    // distant mountains
    g.fillStyle = "#5b7a8f";
    g.beginPath();
    g.moveTo(0, horizon);
    for (let x = 0; x <= w; x += 24) g.lineTo(x, horizon - 20 - 18 * Math.sin(x * 0.011) - 10 * Math.sin(x * 0.031 + 1));
    g.lineTo(w, horizon);
    g.closePath();
    g.fill();
    // pine treeline
    g.fillStyle = "#14402b";
    for (let x = -10; x < w + 20; x += 15) {
      const th = 26 + 9 * Math.sin(x * 0.7);
      g.beginPath();
      g.moveTo(x, horizon + 2);
      g.lineTo(x + 7, horizon - th);
      g.lineTo(x + 14, horizon + 2);
      g.closePath();
      g.fill();
    }
    // fairway stripes in perspective
    const ground = g.createLinearGradient(0, horizon, 0, h);
    ground.addColorStop(0, "#2f7d46");
    ground.addColorStop(1, "#1a5a30");
    g.fillStyle = ground;
    g.fillRect(0, horizon, w, h - horizon);
    for (let i = -8; i < 14; i++) {
      g.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.05)";
      g.beginPath();
      g.moveTo(w * 0.5 + i * 22, horizon);
      g.lineTo(w * 0.5 + i * 22 + 22, horizon);
      g.lineTo(w * 0.5 + (i + 1) * 120 + 60, h);
      g.lineTo(w * 0.5 + i * 120 + 60, h);
      g.closePath();
      g.fill();
    }
    // sand bunker
    g.fillStyle = "#e9d8a6";
    g.beginPath();
    g.ellipse(w * 0.70, horizon + 14, 46, 7, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(0,0,0,0.12)";
    g.beginPath();
    g.ellipse(w * 0.70, horizon + 16, 46, 4, 0, 0, Math.PI);
    g.fill();
    // flagstick
    g.strokeStyle = "#f8fafc";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(w * 0.86, horizon + 12);
    g.lineTo(w * 0.86, horizon - 26);
    g.stroke();
    g.fillStyle = "#ef4444";
    g.beginPath();
    g.moveTo(w * 0.86, horizon - 26);
    g.lineTo(w * 0.86 + 16, horizon - 21);
    g.lineTo(w * 0.86, horizon - 16);
    g.closePath();
    g.fill();
    // foreground tee-box turf
    const tee = g.createLinearGradient(0, h * 0.70, 0, h);
    tee.addColorStop(0, "rgba(40,120,60,0)");
    tee.addColorStop(0.25, "#2c7a43");
    tee.addColorStop(1, "#163f26");
    g.fillStyle = tee;
    g.fillRect(0, h * 0.70, w, h * 0.30);
    g.strokeStyle = "rgba(255,255,255,0.05)";
    g.lineWidth = 1;
    for (let y = h * 0.74; y < h; y += 7) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    this._bg = c;
    this._bgKey = key;
    return c;
  }

  _drawTrail(variant, color, widthPx) {
    const ctx = this.ctx;
    const tEnd = Math.min(this.t, 0.98);
    if (tEnd <= 0.01) return;

    // Adaptive high-density sampling (extra dense through bottom impact zone 0.48..0.82 so arcs have zero jagged kinks)
    const ts = [];
    for (let u = 0; u < tEnd; ) {
      ts.push(u);
      const step = u >= 0.48 && u <= 0.82 ? 0.0055 : 0.014;
      u += step;
    }
    ts.push(tEnd);
    const pts = ts.map((u) => this._pose(u, variant).p2d.club);
    if (pts.length < 2) return;

    // Soften swing-arc opacity & width slightly in 3/4 Face-On so Brian and ball launch stay crystal-clear
    const isFaceOn = this.camera === "face_on";
    const alphaMul = isFaceOn ? 0.56 : 0.82;
    const wMul = isFaceOn ? 0.82 : 1.0;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (let i = 1; i < pts.length; i++) {
      const f = i / pts.length;
      const pPrev = pts[i - 1];
      const pCur = pts[i];
      const pNext = pts[Math.min(pts.length - 1, i + 1)];
      const mx0 = i === 1 ? pPrev.x : (pts[i - 2].x + pPrev.x) * 0.5;
      const my0 = i === 1 ? pPrev.y : (pts[i - 2].y + pPrev.y) * 0.5;
      const mx1 = (pPrev.x + pCur.x) * 0.5;
      const my1 = (pPrev.y + pCur.y) * 0.5;
      ctx.strokeStyle = color.replace("A", String((0.06 + 0.72 * f) * alphaMul));
      ctx.lineWidth = widthPx * wMul * (0.35 + 0.75 * f);
      ctx.beginPath();
      ctx.moveTo(mx0, my0);
      ctx.quadraticCurveTo(pPrev.x, pPrev.y, mx1, my1);
      if (i === pts.length - 1) ctx.lineTo(pNext.x, pNext.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawGroundShadow(pose, alpha) {
    const ctx = this.ctx;
    const rig = pose.rig;
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${0.28 * alpha})`;
    const body = [pose.joints3D.ankleL, pose.joints3D.ankleR, pose.joints3D.pelvis, pose.joints3D.mid, pose.joints3D.head];
    // directional shadow cast to the trail side / away from the sun
    ctx.beginPath();
    body.forEach((p, i) => {
      const sp = project3D([p[0] - p[1] * 0.55 + 0.0, 0.0, p[2] - p[1] * 0.25], rig);
      if (i === 0) ctx.moveTo(sp.x, sp.y);
      else ctx.lineTo(sp.x, sp.y);
    });
    ctx.closePath();
    ctx.fill();
    [pose.p2d.leftAnkle, pose.p2d.rightAnkle].forEach((a) => {
      ctx.beginPath();
      ctx.ellipse(a.x, pose.groundY, 0.14 * a.s, 0.035 * a.s, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  _drawGolfer(pose, variant, alpha = 1, ghost = false) {
    const ctx = this.ctx;
    const pal = PALETTES[this.look] || PALETTES.pro;
    const cyber = this.look === "cyber";
    const shirt = pal[variant] || pal.perfect;
    const flat = ghost ? "rgba(52,211,153,0.9)" : null;
    const J = pose.joints3D;
    const P = pose.p2d;
    const parts = [];
    const add = (z, fn) => parts.push({ z, fn });

    const skin = pal.skin;
    const pants = pal.pants;

    // legs (thigh, shin) + golf shoes
    [["L", J.hipL, J.kneeL, J.ankleL, P.leftHip, P.leftKnee, P.leftAnkle, 1], ["R", J.hipR, J.kneeR, J.ankleR, P.rightHip, P.rightKnee, P.rightAnkle, -1]].forEach(([, , , , ph, pk, pa, side]) => {
      add((ph.z + pk.z) / 2, () => limb(ctx, ph, pk, 0.085, 0.062, pants, flat));
      add((pk.z + pa.z) / 2, () => limb(ctx, pk, pa, 0.060, 0.045, pants, flat));
      add(pa.z + 0.02, () => {
        const toeW = [J[side > 0 ? "ankleL" : "ankleR"][0] + side * 0.05, 0.03, J[side > 0 ? "ankleL" : "ankleR"][2] + 0.19];
        const toe = project3D(toeW, pose.rig);
        limb(ctx, pa, toe, 0.05, 0.042, pal.shoeUpper, flat);
        if (!ghost) {
          ctx.strokeStyle = "rgba(15,23,42,0.85)";
          ctx.lineWidth = Math.max(1.5, 0.014 * pa.s);
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y + 0.045 * pa.s);
          ctx.lineTo(toe.x, toe.y + 0.04 * toe.s);
          ctx.stroke();
        }
      });
    });

    // pelvis block + belt
    add(P.pelvis.z, () => {
      limb(ctx, P.leftHip, P.rightHip, 0.10, 0.10, pants, flat);
      if (!ghost) {
        limb(ctx, { ...P.leftHip, y: P.leftHip.y - 0.03 * P.leftHip.s }, { ...P.rightHip, y: P.rightHip.y - 0.03 * P.rightHip.s }, 0.018, 0.018, ["#3b2f2a", "#2a211d", "#17110f"]);
        const front = project3D(vadd(J.pelvis, vadd(vmul(pose.hipTurnVec, 0), [0, 0.045, 0.0])), pose.rig);
        ctx.fillStyle = "#cbd5e1";
        ctx.fillRect(front.x - 0.014 * front.s, front.y - 0.014 * front.s, 0.028 * front.s, 0.028 * front.s);
      }
    });

    // torso (polo shirt)
    add(P.mid.z, () => {
      const a = P.leftHip;
      const b = P.rightHip;
      const c = P.rightShoulder;
      const d = P.leftShoulder;
      const midTop = { x: (c.x + d.x) / 2, y: (c.y + d.y) / 2 };
      const midBot = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      ctx.fillStyle = flat || grad(ctx, { x: Math.min(a.x, b.x, c.x, d.x), y: midTop.y }, { x: Math.max(a.x, b.x, c.x, d.x), y: midBot.y }, shirt);
      ctx.beginPath();
      ctx.moveTo(a.x - 0.02 * a.s, a.y);
      ctx.lineTo(b.x + 0.02 * b.s, b.y);
      ctx.lineTo(c.x + 0.01 * c.s, c.y);
      ctx.lineTo(d.x - 0.01 * d.s, d.y);
      ctx.closePath();
      ctx.fill();
      // shoulder caps
      ball3(ctx, d, 0.062, shirt, flat);
      ball3(ctx, c, 0.062, shirt, flat);
      if (!ghost) {
        // polo collar + placket
        ctx.strokeStyle = "rgba(255,255,255,0.75)";
        ctx.lineWidth = Math.max(1.5, 0.012 * P.neck.s);
        ctx.beginPath();
        ctx.moveTo(P.neck.x - 0.05 * P.neck.s, P.neck.y);
        ctx.lineTo(midTop.x, midTop.y + 0.05 * P.neck.s);
        ctx.lineTo(P.neck.x + 0.05 * P.neck.s, P.neck.y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(midTop.x, midTop.y + 0.05 * P.neck.s);
        ctx.lineTo(midBot.x, midBot.y - 0.02 * P.neck.s);
        ctx.stroke();
        if (cyber) {
          ctx.fillStyle = "rgba(16,185,129,0.9)";
          ctx.beginPath();
          ctx.arc(midTop.x, (midTop.y + midBot.y) / 2, 0.02 * P.mid.s, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });

    // arms (upper arm sleeve, forearm skin, glove)
    [[P.leftShoulder, P.leftElbow], [P.rightShoulder, P.rightElbow]].forEach(([sh, el], i) => {
      add((sh.z + el.z) / 2 + 0.01, () => limb(ctx, sh, el, 0.050, 0.042, shirt, flat));
      add((el.z + P.hands.z) / 2 + 0.01, () => limb(ctx, el, P.hands, 0.040, 0.032, skin, flat));
      if (cyber && !ghost) {
        add(el.z + 0.02, () => {
          ctx.fillStyle = "rgba(52,211,153,0.9)";
          ctx.beginPath();
          ctx.arc(el.x, el.y, 0.016 * el.s, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      void i;
    });
    add(P.hands.z + 0.03, () => {
      ball3(ctx, P.hands, 0.052, pal.glove, flat);
      ball3(ctx, { ...P.hands, x: P.hands.x + 0.02 * P.hands.s, y: P.hands.y + 0.03 * P.hands.s }, 0.040, skin, flat);
    });

    // neck, head, sunglasses, cap
    add(P.head.z - 0.01, () => limb(ctx, P.neck, P.head, 0.050, 0.046, skin, flat));
    add(P.head.z + 0.02, () => {
      const hs = P.head.s;
      const hr = 0.105 * hs;
      const hg = ctx.createRadialGradient(P.head.x - hr * 0.4, P.head.y - hr * 0.4, hr * 0.15, P.head.x, P.head.y, hr * 1.1);
      hg.addColorStop(0, skin[0]);
      hg.addColorStop(0.6, skin[1]);
      hg.addColorStop(1, skin[2]);
      ctx.fillStyle = flat || hg;
      ctx.beginPath();
      ctx.ellipse(P.head.x, P.head.y, hr * 0.88, hr * 1.08, 0, 0, Math.PI * 2);
      ctx.fill();
      // gaze: eyes locked on the ball through impact, then smoothly rotate head/cap to watch the flight toward the flag
      const t = this.t;
      const toBall = vnorm(vsub(J.ball, J.head));
      const toFlight = vnorm(this.camera === "face_on" ? [1.0, 0.36, -0.14] : [1.0, 0.34, 0.12]);
      const gz = vnorm(vlerp(toBall, toFlight, smoothstep(0.69, 0.88, t)));
      const front = project3D(vadd(J.head, vmul(gz, 0.12)), pose.rig);
      const gx = front.x - P.head.x;
      const gy = front.y - P.head.y;
      const facing = front.z > P.head.z;
      // cap dome
      const capCols = cyber ? ["#d1fae5", "#10b981", "#064e3b"] : shirt;
      ctx.fillStyle = flat || grad(ctx, { x: P.head.x - hr, y: P.head.y - hr }, { x: P.head.x + hr, y: P.head.y }, capCols);
      ctx.beginPath();
      ctx.ellipse(P.head.x, P.head.y - hr * 0.22, hr * 0.95, hr * 0.92, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      // visor brim toward gaze
      const bl = Math.hypot(gx, gy) || 1;
      const bx = P.head.x + (gx / bl) * hr * 1.55;
      const by = P.head.y - hr * 0.18 + (gy / bl) * hr * 0.55;
      limb(ctx, { x: P.head.x + (gx / bl) * hr * 0.45, y: P.head.y - hr * 0.30, s: 1 }, { x: bx, y: by, s: 1 }, 0.030 * hs, 0.020 * hs, capCols, flat);
      if (facing && !ghost) {
        ctx.fillStyle = cyber ? "#34d399" : "rgba(15,23,42,0.9)";
        ctx.beginPath();
        ctx.ellipse(P.head.x + (gx / bl) * hr * 0.55, P.head.y + hr * 0.12, hr * 0.52, hr * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // golf club
    add(P.hands.z + 0.015, () => {
      const hd = P.hands;
      const ch = P.club;
      // shaft with smooth dynamic lag-bend through downswing (zero hard cutoff at impact!)
      const bend = Math.sin(smoothstep(0.46, 0.70, this.t) * Math.PI) * 0.024 * hd.s;
      const nx = -(ch.y - hd.y);
      const ny = ch.x - hd.x;
      const nl = Math.hypot(nx, ny) || 1;
      const cxp = (hd.x + ch.x) / 2 + (nx / nl) * bend;
      const cyp = (hd.y + ch.y) / 2 + (ny / nl) * bend;
      ctx.lineCap = "round";
      ctx.strokeStyle = ghost ? "rgba(52,211,153,0.9)" : "#cbd5e1";
      ctx.lineWidth = Math.max(1.6, 0.011 * hd.s);
      ctx.beginPath();
      ctx.moveTo(hd.x, hd.y);
      ctx.quadraticCurveTo(cxp, cyp, ch.x, ch.y);
      ctx.stroke();
      // black rubber grip
      const gx = hd.x + (cxp - hd.x) * 0.0;
      void gx;
      ctx.strokeStyle = ghost ? "rgba(52,211,153,0.95)" : "#111827";
      ctx.lineWidth = Math.max(2.6, 0.022 * hd.s);
      const gripEnd = { x: hd.x + (ch.x - hd.x) * 0.22, y: hd.y + (ch.y - hd.y) * 0.22 };
      ctx.beginPath();
      ctx.moveTo(hd.x, hd.y);
      ctx.lineTo(gripEnd.x, gripEnd.y);
      ctx.stroke();
      // club head
      const s = ch.s;
      if (ghost) {
        ctx.fillStyle = "rgba(52,211,153,0.9)";
        ctx.beginPath();
        ctx.arc(ch.x, ch.y, 0.045 * s, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      if (pose.isDriver) {
        const hg = ctx.createRadialGradient(ch.x - 0.02 * s, ch.y - 0.025 * s, 0.005 * s, ch.x, ch.y, 0.075 * s);
        hg.addColorStop(0, "#9ca3af");
        hg.addColorStop(0.5, "#374151");
        hg.addColorStop(1, "#0b0f14");
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.ellipse(ch.x + 0.012 * s, ch.y + 0.004 * s, 0.075 * s, 0.050 * s, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(226,232,240,0.55)";
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        const hs = project3D(vadd(J.clubHead, [0, 0, -0.04]), pose.rig);
        const ts = project3D(vadd(J.clubHead, [0, 0, 0.05]), pose.rig);
        const up = vmul(vnorm(vsub(J.hands, J.clubHead)), 0.05);
        const hsT = project3D(vadd(vadd(J.clubHead, [0, 0, -0.04]), up), pose.rig);
        const tsT = project3D(vadd(vadd(J.clubHead, [0, 0, 0.05]), up), pose.rig);
        const bg = ctx.createLinearGradient(hs.x, hsT.y, ts.x, ts.y);
        bg.addColorStop(0, "#f8fafc");
        bg.addColorStop(0.5, "#94a3b8");
        bg.addColorStop(1, "#475569");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(hs.x, hs.y);
        ctx.lineTo(ts.x, ts.y);
        ctx.lineTo(tsT.x, tsT.y);
        ctx.lineTo(hsT.x, hsT.y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(15,23,42,0.5)";
        ctx.lineWidth = 1;
        for (let k = 1; k <= 3; k++) {
          const f = k / 4;
          ctx.beginPath();
          ctx.moveTo(lerp(hs.x, hsT.x, f), lerp(hs.y, hsT.y, f));
          ctx.lineTo(lerp(ts.x, tsT.x, f), lerp(ts.y, tsT.y, f));
          ctx.stroke();
        }
      }
    });

    parts.sort((a, b) => a.z - b.z);
    ctx.save();
    ctx.globalAlpha = alpha;
    parts.forEach((p) => p.fn());
    ctx.restore();
  }

  _drawTracerRibbon(ball, u, prof, rig, palette, alphaScale = 1) {
    const ctx = this.ctx;
    const n = 44;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      pts.push(project3D(ballFlightPos(ball, (i / n) * u, prof, this.camera), rig));
    }
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // Outer Toptracer glow ribbon
    for (let i = 1; i < pts.length; i++) {
      const f = i / pts.length;
      const perspW = clamp(pts[i].s / 135, 0.28, 1.3);
      ctx.strokeStyle = palette.glow.replace("A", String((0.12 + 0.36 * f) * alphaScale));
      ctx.lineWidth = (4.2 + 5.0 * f) * perspW;
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }
    // Bright Toptracer core ribbon
    for (let i = 1; i < pts.length; i++) {
      const f = i / pts.length;
      const perspW = clamp(pts[i].s / 135, 0.28, 1.25);
      ctx.strokeStyle = palette.core.replace("A", String((0.28 + 0.70 * f) * alphaScale));
      ctx.lineWidth = (1.4 + 2.4 * f) * perspW;
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }
    // Touchdown landing ring once the ball hits the fairway/green (u >= 0.84)
    if (u >= 0.84 && alphaScale >= 0.8) {
      const landAge = clamp((u - 0.84) / 0.16, 0, 1);
      const lp = project3D(ballFlightPos(ball, 0.84, prof, this.camera), rig);
      const ringR = Math.max(3.0, (0.28 + 0.55 * landAge) * lp.s);
      ctx.strokeStyle = palette.core.replace("A", String(0.78 * (1 - landAge * 0.62)));
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(lp.x, lp.y, ringR, ringR * 0.35, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawBallAndImpact(pose, variant) {
    const ctx = this.ctx;
    const rig = pose.rig;
    const ball = pose.joints3D.ball;
    const prof = computeShotTelemetry(this.clubType, this.missType, variant, this.swingSide);
    const t = this.t;
    const launched = t > 0.665;
    const u = launched ? this._flightProgress() : 0;

    // tee for driver / 1" compression marker for irons
    if (pose.isDriver) {
      const tp = project3D([ball[0], 0, ball[2]], rig);
      const tb = project3D([ball[0], ball[1] - 0.02, ball[2]], rig);
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = Math.max(1.5, 0.01 * tp.s);
      ctx.beginPath();
      ctx.moveTo(tp.x, tp.y);
      ctx.lineTo(tb.x, tb.y);
      ctx.stroke();
    } else if (!launched) {
      const dot = project3D([ball[0] + 0.07, 0.003, ball[2]], rig);
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.ellipse(dot.x, dot.y, 0.016 * dot.s, 0.008 * dot.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const TRACER_COLORS = {
      perfect: { glow: "rgba(34,197,94,A)", core: "rgba(187,247,208,A)" },
      fault: { glow: "rgba(239,68,68,A)", core: "rgba(254,202,202,A)" },
      exaggerate: { glow: "rgba(245,158,11,A)", core: "rgba(254,240,138,A)" },
    };

    // Toptracer ribbon(s) after launch
    if (launched && u > 0.01) {
      // In compare mode, show faint green Perfect reference arc behind the glowing red Miss arc
      if (variant === "fault") {
        const refProf = computeShotTelemetry(this.clubType, this.missType, "perfect", this.swingSide);
        this._drawTracerRibbon(ball, u, refProf, rig, TRACER_COLORS.perfect, 0.32);
      }
      const pal = TRACER_COLORS[variant] || TRACER_COLORS.perfect;
      this._drawTracerRibbon(ball, u, prof, rig, pal, 1.0);
    }

    // The ball itself with true 3D perspective shrinking as it flies down the fairway
    const bPos3D = launched ? ballFlightPos(ball, u, prof, this.camera) : ball;
    const bp = project3D(bPos3D, rig);
    const br = Math.max(2.0, (0.024 + (launched ? 0 : 0.004)) * bp.s);
    if (launched) {
      const gp = project3D([bPos3D[0], 0.0, bPos3D[2]], rig);
      const shadowScale = clamp(1 - bPos3D[1] / 12, 0.35, 1.0);
      ctx.fillStyle = `rgba(0,0,0,${0.28 * shadowScale})`;
      ctx.beginPath();
      ctx.ellipse(gp.x, gp.y, br * 1.35 * shadowScale, Math.max(1, br * 0.45 * shadowScale), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const bg = ctx.createRadialGradient(bp.x - br * 0.35, bp.y - br * 0.35, br * 0.1, bp.x, bp.y, br);
    bg.addColorStop(0, "#ffffff");
    bg.addColorStop(1, "#cbd5e1");
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, br, 0, Math.PI * 2);
    ctx.fill();

    // impact flash + divot particles
    if (t > 0.65 && t < 0.80) {
      const k = (t - 0.65) / 0.15;
      const low = project3D([pose.divotX, 0.02, ball[2]], rig);
      if (k < 0.35) {
        ctx.fillStyle = `rgba(255,244,200,${0.9 * (1 - k / 0.35)})`;
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, (1 + k * 18) * (low.s / 180), 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 12; i++) {
        const a = (i * 2.399) % (Math.PI * 2);
        const sp = 0.25 + ((i * 37) % 10) / 14;
        const px = low.x + Math.cos(a * 0.5) * sp * k * 90 * (low.s / 180);
        const py = low.y - Math.abs(Math.sin(a)) * sp * k * 70 * (low.s / 180) + k * k * 60 * (low.s / 180);
        ctx.fillStyle = i % 3 === 0 ? `rgba(120,86,50,${1 - k})` : `rgba(34,120,60,${1 - k})`;
        ctx.fillRect(px, py, 3.2 * (low.s / 180), 2.2 * (low.s / 180));
      }
    }
  }

  draw() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);
    const isLefty = this.swingSide === "Left";
    const variant = this.mode === "compare" ? "fault" : this.mode === "exaggerate" ? "exaggerate" : "perfect";

    ctx.save();
    if (isLefty) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(this._environment(w, h), 0, 0);

    const perfect = this._pose(this.t, "perfect");
    const main = variant === "perfect" ? perfect : this._pose(this.t, variant);

    this._drawGroundShadow(main, 1);
    if (variant !== "perfect") {
      this._drawTrail("perfect", "rgba(52,211,153,A)", 4.5);
      this._drawGolfer(perfect, "perfect", 0.30, true);
    }
    this._drawTrail(variant, variant === "fault" ? "rgba(248,113,113,A)" : variant === "exaggerate" ? "rgba(251,191,36,A)" : "rgba(52,211,153,A)", 5.5);
    this._drawGolfer(main, variant, 1.0, false);
    this._drawBallAndImpact(main, variant);

    // coaching halo on the focus joint during the downswing
    if (variant !== "perfect" && this.t > 0.42 && this.t < 0.74) {
      const fj = main.faultFocusJoint === "pelvis" ? main.p2d.pelvis : main.p2d.hands;
      const pulse = 0.5 + 0.5 * Math.sin(this.t * 60);
      ctx.strokeStyle = variant === "fault" ? `rgba(248,113,113,${0.4 + 0.5 * pulse})` : `rgba(251,191,36,${0.4 + 0.5 * pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(fj.x, fj.y, (0.12 + 0.03 * pulse) * fj.s, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // ---- un-mirrored crisp HUD ----
    const pill = (x, y, pw, ph, fill, stroke) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x, y, pw, ph, 10) : ctx.rect(x, y, pw, ph);
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    };
    pill(10, 10, 300, this.mode === "perfect" ? 30 : 52, "rgba(5,18,13,0.72)", "rgba(52,211,153,0.6)");
    ctx.font = "bold 14px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = "#34d399";
    ctx.fillText(`🟢 Perfect AIron Brian (${this.swingSide})`, 22, 30);
    if (this.mode === "compare") {
      ctx.fillStyle = "#f87171";
      ctx.fillText(`🔴 Your Miss (${this.missType})`, 22, 50);
    } else if (this.mode === "exaggerate") {
      ctx.fillStyle = "#fbbf24";
      ctx.fillText("🔥 AIron Brian Exaggerate-Cure Feel", 22, 50);
    }

    const phase = getSwingPhaseLabel(this.t);
    const isImp = phase.startsWith("5.");
    pill(w - 200, 10, 190, 30, "rgba(5,18,13,0.78)", isImp ? "#fbbf24" : "#34d399");
    ctx.fillStyle = isImp ? "#fde047" : "#fde68a";
    ctx.font = "bold 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(phase, w - 105, 30);

    const m = main.metrics;
    pill(w - 300, h - 38, 290, 28, "rgba(5,18,13,0.78)", "rgba(52,211,153,0.5)");
    ctx.fillStyle = "#a7f3d0";
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.fillText(`HIPS ${m.hipTurnDeg >= 0 ? "+" : ""}${m.hipTurnDeg.toFixed(0)}° · CHEST ${m.shoulderTurnDeg >= 0 ? "+" : ""}${m.shoulderTurnDeg.toFixed(0)}° · X-FACTOR ${m.xFactorDeg.toFixed(0)}°`, w - 155, h - 19);

    // Toptracer Carry HUD pill after impact
    if (this.t > 0.67) {
      const flightU = this._flightProgress();
      const tel = computeShotTelemetry(this.clubType, this.missType, variant, this.swingSide);
      const liveCarry = Math.round(tel.carryM * clamp(flightU / 0.84, 0, 1));
      const suffix = tel.label.split("·").slice(1).join("·").trim();
      const icon = variant === "fault" ? "🔴" : variant === "exaggerate" ? "🟡" : "🟢";
      const hudTxt = `${icon} ${liveCarry}m · ${suffix}`;
      const strokeCol = variant === "fault" ? "rgba(248,113,113,0.85)" : variant === "exaggerate" ? "rgba(251,191,36,0.85)" : "rgba(52,211,153,0.85)";
      const textCol = variant === "fault" ? "#fecaca" : variant === "exaggerate" ? "#fde68a" : "#86efac";
      pill(10, h - 38, 224, 28, "rgba(5,18,13,0.84)", strokeCol);
      ctx.fillStyle = textCol;
      ctx.font = "bold 13px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(hudTxt, 20, h - 19);
    }

    if (!main.isDriver && this.t <= 0.67) {
      ctx.fillStyle = "#fde68a";
      ctx.font = "bold 12px system-ui, sans-serif";
      ctx.textAlign = "left";
      const bx = isLefty ? w - main.ballX : main.ballX;
      ctx.fillText('👁️ 1" front', bx - 6, Math.min(h - 8, main.ballY + 38));
    }
    ctx.textAlign = "left";
  }
}
