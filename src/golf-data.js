/**
 * Swing Lab — Plain-English Golf Coach Data
 * Clean universal branding (zero personal names, zero local course references),
 * super-basic 3-step Tricky Lies for beginners, and Practice-to-Single-Figures reality benchmarks.
 */

export const SKILL_LEVELS = [
  {
    id: 0,
    short: "L0 · Noob",
    name: "Level 0 · First-Timer",
    cue: "Grip it relaxed, swing 75% smooth, and hold your balanced finish for 2 seconds.",
    practiceGoalMin: 30,
  },
  {
    id: 1,
    short: "L1 · 95–110",
    name: "Level 1 · Breaking 95",
    cue: "Hit the ball then the grass. Keep your chest over the ball — no trying to scoop it up!",
    practiceGoalMin: 45,
  },
  {
    id: 2,
    short: "L2 · Break 85",
    name: "Level 2 · Breaking 85",
    cue: "One pre-shot cue only. Spend 50% of practice inside 50 metres (chipping & putting).",
    practiceGoalMin: 60,
  },
  {
    id: 3,
    short: "L3 · Single Fig",
    name: "Level 3 · Single-Figure Push",
    cue: "Own your stock shot shape, zero 3-putts, and log 3 focused practice sessions every week.",
    practiceGoalMin: 90,
  },
];

/**
 * Super-Basic Tricky Lies (3 dead-simple rules per lie — zero intimidating jargon!)
 */
export const SIMPLE_TRICKY_LIES = [
  {
    id: "above",
    emoji: "⛰️",
    title: "Ball Above Feet",
    subtitle: "Ball will curve LEFT",
    setup: "Grip down 2–3 cm on the handle and stand a touch taller so you don't chunk the hill.",
    aim: "Aim slightly RIGHT of the target (for right-handers) because the slope naturally turns the ball left.",
    feel: "Make a smooth 3/4 baseball-style swing and stay balanced — don't fall back on your heels!",
  },
  {
    id: "below",
    emoji: "⬇️",
    title: "Ball Below Feet",
    subtitle: "Ball will curve RIGHT",
    setup: "Bend your knees a bit more and get your chest closer to the ball so the club reaches down.",
    aim: "Aim slightly LEFT of the target (for right-handers) because the slope pushes the ball right.",
    feel: "Keep your knee bend all the way through impact — stand up early and you'll top it!",
  },
  {
    id: "uphill",
    emoji: "⬆️",
    title: "Uphill Lie",
    subtitle: "Ball goes HIGHER & SHORTER",
    setup: "Tilt your shoulders to match the uphill slope (front shoulder higher than back shoulder).",
    aim: "Take 1 EXTRA club (e.g. 7-iron instead of 8-iron) because the hill adds loft and kills distance.",
    feel: "Swing UP the hill with the slope and finish high — let the slope lift the ball for you!",
  },
  {
    id: "downhill",
    emoji: "⏬",
    title: "Downhill Lie",
    subtitle: "Ball goes LOWER & ROLLS FAR",
    setup: "Tilt your shoulders to match the downhill slope and put the ball slightly back in your stance.",
    aim: "Take 1 LESS club (e.g. 9-iron instead of 8-iron) and allow for extra roll when it lands.",
    feel: "Chase the clubhead DOWN the slope after impact — never try to scoop or lift it!",
  },
  {
    id: "rough",
    emoji: "🌿",
    title: "Thick Rough",
    subtitle: "Grass grabs the club",
    setup: "Grip slightly firmer with your lead hand and play the ball in the middle of your stance.",
    aim: "Take a lofted club (8-iron, 9-iron, or Wedge) and play back to the fairway — no hero 3-woods!",
    feel: "Chop down slightly steeper on the back of the ball to get it out cleanly onto short grass.",
  },
  {
    id: "bunker",
    emoji: "🏖️",
    title: "Greenside Bunker",
    subtitle: "Splash the sand, not the ball",
    setup: "Dig your feet into the sand, open the clubface slightly, and put 60% of your weight on your front foot.",
    aim: "Draw a mental line 4 cm BEHIND the ball — that line is your real target!",
    feel: "Splash that patch of sand onto the green and finish high — NEVER decelerate in sand!",
  },
];

export const SHORT_GAME_DRILLS = [
  {
    tab: "chipping",
    title: "⛳ Bump & Run (The Safest Shot in Golf)",
    when: "When you have green to work with and no bunker in the way.",
    steps: [
      "Grab an 8-iron or 9-iron (not your lob wedge!).",
      "Stand narrow, lean 60% of your weight on your front foot, hands slightly ahead.",
      "Use a simple putting stroke — land it 2 metres onto the green and let it roll like a putt!",
    ],
  },
  {
    tab: "chipping",
    title: "🎯 10-Ball Up-and-Down Challenge",
    when: "10 minutes before your round or twice a week at the practice green.",
    steps: [
      "Drop 10 balls around the edge of the practice green (different lies).",
      "Try to get at least 6 of them inside a 2-metre circle.",
      "This single 10-minute drill shaves 4–6 strokes off a weekend round faster than hitting 100 drivers!",
    ],
  },
  {
    tab: "putting",
    title: "🕳️ 3-Foot Circle of Confidence (Zero Yips)",
    when: "Every single practice session (takes 5 minutes).",
    steps: [
      "Place 4 balls around the hole at 1 putter-length (3 feet) — North, South, East, West.",
      "Make all 4 in a row before moving on. Keep your head still until you HEAR it drop!",
      "Hearing the ball rattle into the cup builds automatic confidence on the course.",
    ],
  },
  {
    tab: "putting",
    title: "📏 Lag Putting to the Fringe (Stop 3-Putting)",
    when: "5 minutes before teeing off on Hole 1.",
    steps: [
      "Pick a long 10-metre putt and try to stop 3 balls right on the edge of the fringe (don't even putt at a hole!).",
      "Your eyes automatically calibrate the green speed for the day.",
      "Eliminating 3-putts is the #1 fastest path from 90s into the 80s and single figures.",
    ],
  },
];

export const PRACTICE_REALITY_TIERS = [
  {
    tier: "Cold / No Practice (0 min/wk)",
    typical: "Stuck in the 90s–105+",
    why: "Your first 6 holes are just warming up, and short-game touch disappears.",
  },
  {
    tier: "Light Focused Practice (2 × 20 min/wk)",
    typical: "Consistently Breaking 85–90",
    why: "15m chipping/putting + 25m on 1 swing cue locks in reliable contact.",
  },
  {
    tier: "Serious Practice (3 × 30+ min/wk)",
    typical: "Single-Figure Territory (72–81)",
    why: "Muscle memory holds under pressure, 3-putts vanish, and misses stay playable!",
  },
];
