/**
 * 🤖 AI Iron Byron — 60 FPS Biomechanical Swing Simulator (100% Offline Canvas)
 * Compares Perfect Iron Byron (emerald ghost + swing arc) vs. Simulated Fault (coral)
 * OR Exaggerated Cure Drill (championship gold) with plain-English coaching cues!
 */

export const BYRON_FAULTS = {
  "Slice / Push Right": {
    faultNote: "Watch the RED clubhead cast outward over the top on the downswing — cutting across the ball from out-to-in creates slice spin.",
    exagNote: "🔥 BYRON EXAGGERATION CURE: Drop your trail elbow WAY down toward your back pocket and swing exaggeratedly out toward right-centre field!",
    cue: "Feel like you're skipping a flat stone out to the right — let the hands drop before the shoulders turn.",
  },
  "Hook / Pull Left": {
    faultNote: "Watch the RED hips stall right before impact while the wrists flip hard shut — snapping the ball dead left.",
    exagNote: "🔥 BYRON EXAGGERATION CURE: Hold the clubface slightly open and keep your chest rotating ALL the way to the target with zero wrist flip!",
    cue: "Keep your lead glove logo pointing at the target long after impact — finish with quiet hands.",
  },
  "Fat / Chunky": {
    faultNote: "Watch the RED weight stay stuck back on the trail foot — the club bottoms out 10 cm BEHIND the ball and chunks the turf.",
    exagNote: "🔥 BYRON EXAGGERATION CURE: Bump your front hip aggressively 8 cm toward the target BEFORE your arms drop — hit ball first, grass second!",
    cue: "Stomp your lead heel to start the downswing so the bottom of your swing arc shifts cleanly in front of the ball.",
  },
  "Thin / Topped": {
    faultNote: "Watch the RED spine stand straight up right before impact — lifting your chest pulls the clubhead up into the top half of the ball.",
    exagNote: "🔥 BYRON EXAGGERATION CURE: Stay exaggeratedly down in your belt-buckle posture until your trail shoulder literally brushes your chin!",
    cue: "Keep your nose steady over the ball through impact — trust the loft of the club to lift it.",
  },
};

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function getSwingPhaseLabel(t) {
  if (t < 0.12) return "1. SETUP";
  if (t < 0.34) return "2. BACKSWING";
  if (t < 0.44) return "3. TOP OF SWING";
  if (t < 0.62) return "4. DOWNSWING SLOT";
  if (t < 0.70) return "5. IMPACT!";
  return "6. BALANCED FINISH";
}

/**
 * Compute articulated 2D golfer joint positions & clubhead for phase t in [0, 1].
 * variant: "perfect" | "fault" | "exaggerate"
 */
export function computeByronPose(t, missType = "Slice / Push Right", variant = "perfect") {
  // Base face-on / 3/4 view coordinates (normalized around canvas 360 x 250)
  const groundY = 212;
  const ballX = 188;
  const ballY = groundY - 4;

  // Weight shift X (- = trail foot right, + = lead foot left)
  let hipShift = 0;
  if (t < 0.40) hipShift = lerp(0, -10, smoothstep(0.05, 0.38, t));
  else hipShift = lerp(-10, 18, smoothstep(0.40, 0.85, t));

  // Spine height (dip/lift)
  let spineLift = 0;
  // Arm/club angle in radians (0 = straight down toward ball, negative = backswing right, positive = follow-through left)
  let armAngle = 0.08;
  let wristCock = 0.0;
  let planeOffset = 0; // visual path deviation (+ = steep/over-the-top out, - = deep inside)

  if (t < 0.40) {
    const p = smoothstep(0.04, 0.38, t);
    armAngle = lerp(0.08, -2.35, p);
    wristCock = lerp(0.0, -1.25, smoothstep(0.14, 0.38, t));
  } else if (t < 0.66) {
    const p = smoothstep(0.40, 0.66, t);
    armAngle = lerp(-2.35, 0.10, p);
    wristCock = lerp(-1.25, -0.05, smoothstep(0.50, 0.66, t));
  } else {
    const p = smoothstep(0.66, 0.96, t);
    armAngle = lerp(0.10, 2.55, p);
    wristCock = lerp(-0.05, 1.15, smoothstep(0.70, 0.94, t));
  }

  // Apply Fault or Exaggerate-Cure Biomechanics during downswing/impact (t: 0.40 -> 0.85)
  const ds = smoothstep(0.40, 0.68, t) * (1 - smoothstep(0.75, 0.98, t));
  const imp = smoothstep(0.50, 0.68, t);

  if (variant === "fault") {
    if (missType === "Slice / Push Right") {
      planeOffset = 22 * ds; // steep outer cast
      wristCock += 0.45 * ds; // early cast release
      hipShift -= 8 * ds;
    } else if (missType === "Hook / Pull Left") {
      hipShift -= 14 * imp; // stalled hips
      wristCock += 0.85 * smoothstep(0.60, 0.78, t); // hard wrist flip shut
      planeOffset = -14 * ds;
    } else if (missType === "Fat / Chunky") {
      hipShift -= 22 * imp; // hanging back on trail foot
      spineLift = 7 * ds; // dipping behind the ball
    } else if (missType === "Thin / Topped") {
      spineLift = -20 * smoothstep(0.50, 0.72, t); // early stand-up!
    }
  } else if (variant === "exaggerate") {
    if (missType === "Slice / Push Right") {
      planeOffset = -20 * ds; // exaggerated deep inside slot!
      wristCock -= 0.35 * ds; // lag retention
      hipShift += 8 * ds;
    } else if (missType === "Hook / Pull Left") {
      hipShift += 12 * imp; // strong hip clearing
      wristCock -= 0.35 * smoothstep(0.58, 0.82, t); // quiet hands hold-off
    } else if (missType === "Fat / Chunky") {
      hipShift += 16 * imp; // exaggerated front-hip bump forward!
    } else if (missType === "Thin / Topped") {
      spineLift = 10 * smoothstep(0.48, 0.78, t); // exaggerated stay-down posture!
    }
  }

  const hipX = 180 + hipShift;
  const hipY = 148 + spineLift;
  const shX = hipX + 4 + (variant === "fault" && missType === "Slice / Push Right" ? 8 * ds : 0);
  const shY = 102 + spineLift;
  const headX = shX + (variant === "fault" && missType === "Fat / Chunky" ? -10 * imp : 0);
  const headY = shY - 22;

  const armLen = 42;
  const handX = shX + Math.sin(armAngle) * armLen + planeOffset * 0.5;
  const handY = shY + Math.cos(armAngle) * armLen - (variant === "fault" && missType === "Thin / Topped" ? 12 * ds : 0);

  const clubLen = 68;
  const clubAngle = armAngle + wristCock;
  const clubX = handX + Math.sin(clubAngle) * clubLen + planeOffset;
  const clubY = handY + Math.cos(clubAngle) * clubLen;

  return {
    groundY,
    ballX,
    ballY,
    leadFoot: { x: 158, y: groundY },
    trailFoot: { x: 204, y: groundY },
    hip: { x: hipX, y: hipY },
    shoulder: { x: shX, y: shY },
    head: { x: headX, y: headY },
    hand: { x: handX, y: handY },
    club: { x: clubX, y: clubY },
  };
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
    this.onTick = null;
    this.lastTs = 0;
    this.rafId = null;
  }

  start() {
    if (this.rafId) return;
    this.lastTs = performance.now();
    const loop = (ts) => {
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      if (this.playing) {
        this.t = (this.t + dt * 0.42 * this.speed) % 1.0;
        if (this.onTick) this.onTick(this.t);
      }
      this.draw();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  _drawTrail(variant, color) {
    const ctx = this.ctx;
    ctx.save();
    ctx.beginPath();
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
      const u = (i / steps) * this.t;
      const p = computeByronPose(u, this.missType, variant);
      if (i === 0) ctx.moveTo(p.club.x, p.club.y);
      else ctx.lineTo(p.club.x, p.club.y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = variant === "perfect" ? 3.5 : 3.0;
    ctx.setLineDash(variant === "perfect" ? [] : [6, 4]);
    ctx.stroke();
    ctx.restore();
  }

  _drawGolfer(pose, color, alpha = 1.0, label = "") {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineCap = "round";
    ctx.lineWidth = 4.5;

    // Legs
    ctx.beginPath();
    ctx.moveTo(pose.leadFoot.x, pose.leadFoot.y);
    ctx.lineTo(pose.hip.x - 6, pose.hip.y);
    ctx.lineTo(pose.trailFoot.x, pose.trailFoot.y);
    ctx.stroke();

    // Spine
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(pose.hip.x, pose.hip.y);
    ctx.lineTo(pose.shoulder.x, pose.shoulder.y);
    ctx.stroke();

    // Head + Robot Visor
    ctx.beginPath();
    ctx.arc(pose.head.x, pose.head.y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#071410";
    ctx.fillRect(pose.head.x - 8, pose.head.y - 3, 16, 4);

    // Arms
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(pose.shoulder.x, pose.shoulder.y + 4);
    ctx.lineTo(pose.hand.x, pose.hand.y);
    ctx.stroke();

    // Golf Club Shaft + Head
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pose.hand.x, pose.hand.y);
    ctx.lineTo(pose.club.x, pose.club.y);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(pose.club.x, pose.club.y, 5.5, 0, Math.PI * 2);
    ctx.fill();

    if (label) {
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.fillText(label, 12, alpha < 0.8 ? 22 : 38);
    }
    ctx.restore();
  }

  draw() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Fairway & Night-Range Backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#061711");
    bg.addColorStop(0.82, "#0b2a1e");
    bg.addColorStop(1, "#123d2b");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Ground & Target Line
    ctx.strokeStyle = "rgba(52, 211, 153, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, 212);
    ctx.lineTo(w - 16, 212);
    ctx.stroke();

    // Mirror golfer + ball + swing trails cleanly when Left Swing is selected!
    const isLefty = this.swingSide === "Left";
    ctx.save();
    if (isLefty) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }

    // Golden "Look 1 Inch in Front of Ball" Iron Compression Target Dot!
    const ballPos = computeByronPose(0, this.missType, "perfect");
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(ballPos.ballX - 13, 211, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Golf Ball (launches after impact t > 0.66!)
    const launched = this.t > 0.66 ? (this.t - 0.66) / 0.34 : 0;
    const bx = ballPos.ballX - launched * 160;
    const by = ballPos.ballY - Math.sin(launched * Math.PI * 0.7) * 95;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Always draw Perfect Iron Byron (ghost in compare/exaggerate modes, solid in perfect mode)
    const perfectPose = computeByronPose(this.t, this.missType, "perfect");
    const ghostAlpha = this.mode === "perfect" ? 1.0 : 0.42;
    this._drawTrail("perfect", "rgba(52, 211, 153, 0.85)");
    this._drawGolfer(perfectPose, "#34d399", ghostAlpha, "");

    if (this.mode === "compare") {
      const faultPose = computeByronPose(this.t, this.missType, "fault");
      this._drawTrail("fault", "rgba(248, 113, 113, 0.9)");
      this._drawGolfer(faultPose, "#f87171", 1.0, "");
    } else if (this.mode === "exaggerate") {
      const exPose = computeByronPose(this.t, this.missType, "exaggerate");
      this._drawTrail("exaggerate", "rgba(251, 191, 36, 0.95)");
      this._drawGolfer(exPose, "#fbbf24", 1.0, "");
    }
    ctx.restore();

    // Un-mirrored crisp text labels
    ctx.font = "bold 9px system-ui, sans-serif";
    ctx.fillStyle = "#fde68a";
    const dotScreenX = isLefty ? w - (ballPos.ballX - 13) : (ballPos.ballX - 13);
    ctx.fillText("👁️ 1\" front", dotScreenX - 24, 228);

    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.fillStyle = "#34d399";
    ctx.fillText(`🟢 Perfect Iron Byron (${this.swingSide})`, 12, 22);
    if (this.mode === "compare") {
      ctx.fillStyle = "#f87171";
      ctx.fillText(`🔴 Your Miss (${this.missType})`, 12, 38);
    } else if (this.mode === "exaggerate") {
      ctx.fillStyle = "#fbbf24";
      ctx.fillText("🔥 Byron Exaggerate-Cure Feel", 12, 38);
    }

    // Phase Badge top-right
    ctx.fillStyle = "rgba(5, 18, 13, 0.85)";
    ctx.fillRect(w - 142, 8, 132, 24);
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 1;
    ctx.strokeRect(w - 142, 8, 132, 24);
    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(getSwingPhaseLabel(this.t), w - 76, 24);
    ctx.textAlign = "left";
  }
}
