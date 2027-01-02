/**
 * 🎯 Swing Lab Overhead Tap-to-Laser Hole Radar (100% Offline Canvas, Zero Dependencies)
 * Orients the active hole tee-at-bottom -> green-at-top, draws bunkers, water, yardage rings,
 * live blue player GPS dot, and lets you tap ANY spot to measure Player -> Spot + Spot -> Green!
 */

import { computeGpsDistanceM } from "./caddy.js";

export const OFF_COURSE_THRESHOLD_M = 700;

/**
 * Compute laser split distances when tapping a target spot on the hole:
 * - toSpotM: distance from player to tapped layup/hazard spot
 * - toGreenM: distance remaining from tapped spot to green centre
 * - totalDirectM: direct distance from player to green centre
 */
export function computeLaserSplit(playerPos, tapPos, greenCenter) {
  if (!playerPos || !tapPos || !greenCenter) return null;
  const toSpotM = computeGpsDistanceM(playerPos, tapPos);
  const toGreenM = computeGpsDistanceM(tapPos, greenCenter);
  const totalDirectM = computeGpsDistanceM(playerPos, greenCenter);
  if (![toSpotM, toGreenM, totalDirectM].every(Number.isFinite)) return null;
  return { toSpotM, toGreenM, totalDirectM };
}

/**
 * Build a tee-to-green local coordinate frame (metres) for a hole.
 * Origin = player/tee anchor at bottom; +Y_hole = straight toward green centre; +X_hole = right of fairway.
 */
export function buildHoleFrame(anchorPos, greenCenter, width = 360, height = 380) {
  const latRad = (Number(greenCenter.lat) * Math.PI) / 180;
  const mPerDegLat = 111132.95;
  const mPerDegLon = 111319.49 * Math.cos(latRad);

  const toLocal = (p) => ({
    e: (Number(p.lon) - Number(anchorPos.lon)) * mPerDegLon,
    n: (Number(p.lat) - Number(anchorPos.lat)) * mPerDegLat,
  });

  const gVec = toLocal(greenCenter);
  const spanM = Math.max(40, Math.hypot(gVec.e, gVec.n));
  // Unit vector from anchor -> green
  const ux = gVec.e / spanM;
  const uy = gVec.n / spanM;
  // Right perpendicular vector (+X on canvas)
  const rx = uy;
  const ry = -ux;

  const padTop = 58;
  const padBot = 52;
  const usableH = Math.max(120, height - padTop - padBot);
  const pxPerM = usableH / spanM;
  const originX = width * 0.5;
  const originY = height - padBot;

  return {
    anchorPos,
    greenCenter,
    width,
    height,
    mPerDegLat,
    mPerDegLon,
    spanM,
    ux,
    uy,
    rx,
    ry,
    pxPerM,
    originX,
    originY,
  };
}

export function projectHolePointToCanvas(gpsPt, frame) {
  const e = (Number(gpsPt.lon) - Number(frame.anchorPos.lon)) * frame.mPerDegLon;
  const n = (Number(gpsPt.lat) - Number(frame.anchorPos.lat)) * frame.mPerDegLat;
  const along = e * frame.ux + n * frame.uy;
  const across = e * frame.rx + n * frame.ry;
  return {
    x: frame.originX + across * frame.pxPerM,
    y: frame.originY - along * frame.pxPerM,
  };
}

export function canvasPointToGps(cx, cy, frame) {
  const along = (frame.originY - cy) / frame.pxPerM;
  const across = (cx - frame.originX) / frame.pxPerM;
  const e = along * frame.ux + across * frame.rx;
  const n = along * frame.uy + across * frame.ry;
  return {
    lat: Number((Number(frame.anchorPos.lat) + n / frame.mPerDegLat).toFixed(6)),
    lon: Number((Number(frame.anchorPos.lon) + e / frame.mPerDegLon).toFixed(6)),
  };
}

export class HoleRadarView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.hole = null;
    this.playerPos = null;
    this.tapPos = null;
    this.frame = null;
  }

  setState({ hole, playerPos, tapPos = undefined }) {
    this.hole = hole || null;
    this.playerPos = playerPos || null;
    if (tapPos !== undefined) this.tapPos = tapPos;
    this.draw();
  }

  _resolveAnchor() {
    if (!this.hole || !this.hole.center) return { anchor: null, onCourse: false };
    const pDist = this.playerPos ? (computeGpsDistanceM(this.playerPos, this.hole.center) ?? Infinity) : Infinity;
    const onCourse = Number.isFinite(pDist) && pDist >= 15 && pDist <= OFF_COURSE_THRESHOLD_M;
    if (onCourse) return { anchor: this.playerPos, onCourse: true };
    if (this.hole.tee && (computeGpsDistanceM(this.hole.tee, this.hole.center) ?? 0) >= 15) {
      return { anchor: this.hole.tee, onCourse: false };
    }
    const approxLen = this.hole.lengthM || (this.hole.par === 3 ? 155 : 340);
    return {
      anchor: {
        lat: Number(this.hole.center.lat) - approxLen / 111133,
        lon: Number(this.hole.center.lon),
      },
      onCourse: false,
    };
  }

  handleCanvasTap(cx, cy) {
    if (!this.frame || !this.hole?.center) return null;
    const gps = canvasPointToGps(cx, cy, this.frame);
    this.tapPos = gps;
    this.draw();
    const { anchor } = this._resolveAnchor();
    return { tapPos: gps, split: computeLaserSplit(anchor || this.frame.anchorPos, gps, this.hole.center) };
  }

  draw() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Dark-emerald rough backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#082419");
    bg.addColorStop(1, "#05140e");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    if (!this.hole || !this.hole.center) {
      ctx.fillStyle = "#94a3b8";
      ctx.font = "bold 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Load a course or tap Demo Hole to view Overhead Radar", w / 2, h / 2);
      return;
    }

    // Off-course guard (>700m away): preview cleanly from hole Tee instead of stretching 3 km to the couch!
    const { anchor, onCourse } = this._resolveAnchor();

    const frame = buildHoleFrame(anchor, this.hole.center, w, h);
    this.frame = frame;
    const pAnchor = projectHolePointToCanvas(anchor, frame);
    const pGreen = projectHolePointToCanvas(this.hole.center, frame);

    // Fairway ribbon
    ctx.save();
    ctx.fillStyle = "rgba(22, 101, 52, 0.55)";
    ctx.beginPath();
    ctx.ellipse(
      (pAnchor.x + pGreen.x) / 2,
      (pAnchor.y + pGreen.y) / 2,
      Math.max(24, Math.min(w * 0.24, 24 * frame.pxPerM)),
      Math.max(40, Math.abs(pAnchor.y - pGreen.y) * 0.54),
      0, 0, Math.PI * 2
    );
    ctx.fill();

    // Concentric yardage arcs around green (50m, 100m, 150m, 200m)
    ctx.strokeStyle = "rgba(167, 243, 208, 0.16)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.fillStyle = "rgba(167, 243, 208, 0.55)";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.textAlign = "left";
    for (const ringM of [50, 100, 150, 200]) {
      if (ringM >= frame.spanM + 20) continue;
      const rPx = ringM * frame.pxPerM;
      ctx.beginPath();
      ctx.arc(pGreen.x, pGreen.y, rPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillText(`${ringM}m`, pGreen.x + 6, pGreen.y + rPx - 3);
    }
    ctx.setLineDash([]);

    // Hazards (bunkers & water)
    for (const hz of this.hole.hazards || []) {
      const pt = projectHolePointToCanvas(hz, frame);
      if (pt.x < -20 || pt.x > w + 20 || pt.y < -20 || pt.y > h + 20) continue;
      if (hz.type === "water") {
        ctx.fillStyle = "rgba(14, 165, 233, 0.72)";
        ctx.strokeStyle = "#7dd3fc";
      } else {
        ctx.fillStyle = "#e9d8a6";
        ctx.strokeStyle = "#ca8a04";
      }
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, Math.max(8, 9 * frame.pxPerM), Math.max(5, 6 * frame.pxPerM), 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Green surface (true OSM polygon in Detailed mode, or crisp oval in Basic)
    ctx.fillStyle = "#22c55e";
    ctx.strokeStyle = "#bbf7d0";
    ctx.lineWidth = 2;
    if (Array.isArray(this.hole.polygon) && this.hole.polygon.length >= 3) {
      ctx.beginPath();
      this.hole.polygon.forEach((pt, idx) => {
        const cp = projectHolePointToCanvas(pt, frame);
        if (idx === 0) ctx.moveTo(cp.x, cp.y);
        else ctx.lineTo(cp.x, cp.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(pGreen.x, pGreen.y, Math.max(14, 12 * frame.pxPerM), Math.max(12, 10 * frame.pxPerM), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Flagstick at green centre
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pGreen.x, pGreen.y);
    ctx.lineTo(pGreen.x, pGreen.y - 18);
    ctx.stroke();
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.moveTo(pGreen.x, pGreen.y - 18);
    ctx.lineTo(pGreen.x + 11, pGreen.y - 14);
    ctx.lineTo(pGreen.x, pGreen.y - 10);
    ctx.closePath();
    ctx.fill();

    // Direct dashed target line OR 2-leg Tap-to-Laser line
    if (this.tapPos) {
      const pTap = projectHolePointToCanvas(this.tapPos, frame);
      const split = computeLaserSplit(anchor, this.tapPos, this.hole.center);

      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(pAnchor.x, pAnchor.y);
      ctx.lineTo(pTap.x, pTap.y);
      ctx.lineTo(pGreen.x, pGreen.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Target reticle
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(pTap.x, pTap.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pTap.x, pTap.y, 11, 0, Math.PI * 2);
      ctx.stroke();

      if (split) {
        const pill = (tx, ty, txt, col) => {
          ctx.font = "bold 11.5px system-ui, sans-serif";
          const tw = Math.max(54, txt.length * 7.2 + 12);
          ctx.fillStyle = "rgba(5, 18, 13, 0.88)";
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(tx - tw / 2, ty - 11, tw, 22, 7) : ctx.rect(tx - tw / 2, ty - 11, tw, 22);
          ctx.fill();
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.textAlign = "center";
          ctx.fillText(txt, tx, ty + 4);
        };
        pill((pAnchor.x + pTap.x) / 2, (pAnchor.y + pTap.y) / 2, `🎯 ${split.toSpotM}m`, "#fde68a");
        pill((pTap.x + pGreen.x) / 2, (pTap.y + pGreen.y) / 2, `⛳ ${split.toGreenM}m`, "#86efac");
      }
    } else {
      ctx.strokeStyle = "rgba(134, 239, 172, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(pAnchor.x, pAnchor.y);
      ctx.lineTo(pGreen.x, pGreen.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Player / Tee blue GPS dot
    ctx.fillStyle = "rgba(56, 189, 248, 0.28)";
    ctx.beginPath();
    ctx.arc(pAnchor.x, pAnchor.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#38bdf8";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pAnchor.x, pAnchor.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Top HUD caption
    ctx.fillStyle = "rgba(5, 18, 13, 0.78)";
    ctx.fillRect(0, 0, w, 28);
    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`H${this.hole.hole} · Par ${this.hole.par || 4} · ${Math.round(frame.spanM)}m`, 10, 18);
    ctx.fillStyle = "#94a3b8";
    ctx.textAlign = "right";
    ctx.fillText(onCourse ? "📡 Live GPS · Tap to laser" : "🏠 Tee Preview · Tap to laser", w - 10, 18);
    ctx.restore();
  }
}
