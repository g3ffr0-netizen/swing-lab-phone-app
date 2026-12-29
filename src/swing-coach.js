/**
 * 5-Second Phone Video Swing Coach (Swing #1 -> #2 Loop) & Offline Saved Swings Locker.
 * Extracts 4 key frames (Setup, Top, Impact, Finish) directly on-device with zero server lag!
 */

const LOCKER_KEY = "swinglab_saved_swings_v1";

export function loadSavedSwings() {
  try {
    const raw = localStorage.getItem(LOCKER_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (_) {
    return [];
  }
}

export function saveSwingToLocker(entry) {
  const list = loadSavedSwings();
  list.unshift(entry);
  const trimmed = list.slice(0, 20);
  try {
    localStorage.setItem(LOCKER_KEY, JSON.stringify(trimmed));
  } catch (_) {}
  return trimmed;
}

export async function extractFourPhaseFrames(videoFile, startSec = null, endSec = null) {
  const url = URL.createObjectURL(videoFile);
  try {
    const video = document.createElement("video");
    video.src = url;
    video.muted = true;
    video.playsInline = true;
    await new Promise((resolve, reject) => {
      video.onloadedmetadata = resolve;
      video.onerror = () => reject(new Error("Could not read video file on this device."));
    });
    const dur = Math.max(0.4, video.duration || 3.0);
    const s0 = startSec !== null ? Math.max(0, Math.min(dur - 0.3, Number(startSec))) : 0;
    const s1 = endSec !== null ? Math.max(s0 + 0.3, Math.min(dur, Number(endSec))) : dur;
    const span = Math.max(0.3, s1 - s0);
    const marks = [
      { label: "1. Setup", t: s0 + span * 0.10 },
      { label: "2. Top", t: s0 + span * 0.40 },
      { label: "3. Impact", t: s0 + span * 0.62 },
      { label: "4. Finish", t: s0 + span * 0.88 },
    ];
    const canvas = document.createElement("canvas");
    const w = 180;
    const h = 240;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    const frames = [];
    for (const m of marks) {
      await new Promise((resolve) => {
        video.onseeked = resolve;
        video.currentTime = Math.min(dur - 0.05, Math.max(0, m.t));
      });
      ctx.drawImage(video, 0, 0, w, h);
      frames.push({ label: m.label, dataUrl: canvas.toDataURL("image/jpeg", 0.65) });
    }
    return frames;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function analyzeSwingPlainEnglish({ club, miss, levelName, notes = "", profile = "", frames = [], apiKey = "" }) {
  if (apiKey && apiKey.trim() && frames.length) {
    const parts = [
      {
        text:
          `You are a plain-English golf coach (zero textbook jargon). Analyze these 4 swing frames (Setup, Top, Impact, Finish) ` +
          `for a ${levelName} golfer (${profile || "Right Swing"}) hitting a ${club} whose usual miss is "${miss}". Notes: "${notes}". ` +
          `Reply in exactly 3 short bold lines:\n**1. Plain-English Fix:** ...\n**2. Finish Feel:** ...\n**3. Next 5-Ball Drill:** ...`,
      },
      ...frames.map((f) => ({
        inline_data: {
          mime_type: "image/jpeg",
          data: f.dataUrl.split(",")[1],
        },
      })),
    ];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts }] }),
    });
    if (!resp.ok) throw new Error(`Gemini Vision HTTP ${resp.status}`);
    const data = await resp.json();
    const txt = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (txt) return { mode: "Gemini AI Vision", text: txt };
  }

  // Instant zero-jargon offline coach fallback
  const fixes = {
    "Slice / Push Right": {
      fix: "Start the downswing by dropping your trail elbow toward your hip instead of throwing your shoulders out over the ball.",
      feel: "Swing out toward right-centre field and hold a tall, balanced finish on your front foot.",
      drill: "Hit 5 half-speed balls trying to start the ball slightly right of a stick and draw it back.",
    },
    "Hook / Pull Left": {
      fix: "Soften your grip pressure to 4/10 and keep your chest turning through impact so your hands don't flip shut.",
      feel: "Keep the clubhead pointing down the target line as long as possible after impact.",
      drill: "Hit 5 punch-finish swings stopping waist-high with your chest facing the target.",
    },
    "Fat / Chunky": {
      fix: "Bump your lead hip 5 cm toward the target BEFORE your hands drop so the bottom of your swing moves in front of the ball.",
      feel: "Hit the ball first, then brush the grass on the target side.",
      drill: "Draw a chalk line (or lay a tee) beside the ball and make 5 swings brushing grass ONLY in front of the line.",
    },
    "Thin / Topped": {
      fix: "Keep your nose steady over the ball through impact — standing up early lifts the club straight into the equator of the ball.",
      feel: "Stay in your posture until your trail shoulder taps your chin on the way through.",
      drill: "Hit 5 smooth 75% swings holding your eyes on the grass spot for a full beat after impact.",
    },
    "Just Checking (No Specific Miss)": {
      fix: "Your baseline checkup: keep a smooth 1-2 tempo, wide trail elbow at the top dropping into your front pocket, and eyes 1 inch in front on irons.",
      feel: "Balanced, unhurried swing finishing tall with your chest facing the target.",
      drill: "Hit 5 crisp 80% swings focusing purely on centre-face contact and a 2-second held finish.",
    },
    "Find My Miss (Not Sure Yet)": {
      fix: "Watch AIron Brian's 🧭 Find My Miss mode below — spot which of the 4 red swings matches your ball flight, then tap 'That's My Miss'!",
      feel: "Notice where your club brushes the turf (behind the ball = fat; missing the grass = thin; cutting across = slice).",
      drill: "Hit 5 balls watching only whether the ball starts left/right and whether you hit grass before or after the ball.",
    },
  };

  const f = fixes[miss] || {
    fix: "Dial swing speed back to 80% smooth tempo and focus on centred contact before adding speed.",
    feel: "Hold your balanced finish with your belt buckle facing the target for 2 full seconds.",
    drill: "Hit 5 rhythm balls counting '1–2' back, '3' through, then film Swing #2 to confirm!",
  };

  return {
    mode: "Offline Plain-English Coach",
    text:
      `**1. Plain-English Fix (${club} · ${miss}):** ${f.fix}\n\n` +
      `**2. Finish Feel:** ${f.feel}\n\n` +
      `**3. Next 5-Ball Drill (Swing #2 Loop):** ${f.drill}`,
  };
}
