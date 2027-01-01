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

export const BEGINNER_COACH_GUIDE = [
  {
    id: "roadmap",
    title: "🎯 The PGA Secret: Learn From the Hole Backward",
    badge: "Modern Coach's Approach (Green-to-Tee Method)",
    bullets: [
      "<strong>Don't start on a 400 m tee with a Driver!</strong> Top PGA coaches build beginners from the green backward: Putting → Chipping → 7-Iron at the Driving Range → Quiet Par-3 or Twilight 9-Hole Course.",
      "<strong>Why it works:</strong> You learn real scoring touch and confidence on Day 1 instead of losing 12 balls in the bushes.",
      "<strong>Day-1 Mindset:</strong> Even PGA Tour pros miss greens every round. Judge your shot by your <em>routine and balance</em>, never perfection!",
    ],
    jumpTab: null,
    jumpLabel: "",
  },
  {
    id: "grip",
    title: "🤝 Step 1 · The 30-Second Grip & Athletic Posture",
    badge: "Your Only Connection to the Club",
    bullets: [
      "<strong>Lead Hand (Top):</strong> Lay the handle diagonally across the <em>base of your fingers</em> (not across your palm!). Look down — you should see <strong>2 knuckles</strong>.",
      "<strong>Trail Hand (Bottom):</strong> Wraps snugly over your lead thumb. The 'V' between thumb and index finger points toward your trail shoulder.",
      "<strong>Grip Pressure (4 out of 10):</strong> Hold it like an <strong>open tube of toothpaste</strong> without squeezing any out — death-grip forearms kill speed and cause slices.",
      "<strong>Athletic Posture:</strong> Feet shoulder-width, toes flared slightly outward (protects knees!), soft knee flex, <strong>hinge forward from the hips</strong> (straight back), arms hanging loose straight under your shoulders.",
    ],
    jumpTab: null,
    jumpLabel: "",
  },
  {
    id: "chip_putt",
    title: "⛳ Step 2 · First On-Grass Drill: Chip & Putt Gatekeeper",
    badge: "Do This Before Full Swings — Works Straight With Short Game Tab",
    bullets: [
      "<strong>10-Ball Lag Putt:</strong> Eyes straight over the ball, rock your <em>shoulders like a grandfather clock</em> (zero wrist flick!). Roll 10 putts into a 1-metre circle around the cup — control distance with backswing length, not jabbing.",
      "<strong>10-Ball Bump-and-Run Chip:</strong> Grab a <strong>9-iron or Pitching Wedge</strong>, narrow stance, ball slightly back, <strong>70% weight on your front foot</strong>, and make a simple putting stroke so it lands on the green and rolls like a putt.",
      "<strong>Course Ready Check:</strong> Once you can comfortably get 6 out of 10 chips & putts close, you're already ahead of half the weekend players!",
    ],
    jumpTab: "tab-short",
    jumpLabel: "Open ⛳ Short Game Drills →",
  },
  {
    id: "full_swing",
    title: "🏌️ Step 3 · Range First + Bare-Minimum 4-Step Swing",
    badge: "2–3 Relaxed Range Sessions Before Your First Course Round",
    bullets: [
      "<strong>Why Driving Range First:</strong> Flat mat, zero pressure, nobody waiting behind you. Bring just a <strong>7-iron, Pitching Wedge & Putter</strong> at first (leave the Driver in the bag until contact feels natural!).",
      "<strong>1. Setup &amp; Safe Aim:</strong> Light grip + athletic hip hinge, and always aim for the <strong>biggest safe zone (centre of the green — never sucker pins!)</strong>. On irons, rest your eyes 1 inch in front of the ball.",
      "<strong>2. Coil (Feel the Stretch):</strong> Turn your chest back smoothly with a wide arc and a bit of trail-arm separation at the top — if you don't feel a slight stretch in your coil, you rushed it!",
      "<strong>3. Gravity Drop &amp; Turn Through:</strong> Zero hand manipulation — start turning back toward the target, let gravity drop your hands &amp; trail elbow into the pocket, and centrifugal force whips the clubhead right through the ball.",
      "<strong>4. Finish &amp; Hold:</strong> Let the ball simply get in the way on your trip to a tall, balanced finish — trail heel up, chest facing the target, and <strong>Hold</strong> for 2 seconds!",
    ],
    jumpTab: "tab-swing",
    jumpMode: "perfect",
    jumpLabel: "Watch 🤖 AIron Brian (Just Checking Mode) →",
  },
  {
    id: "mind_day1",
    title: "🧠 Step 4 · Day-1 Mind Coaching (Build Pro Habits Early)",
    badge: "Combine Physical + Mental From Shot #1",
    bullets: [
      "<strong>Build Your Own 3-Word Swing Anchor:</strong> Never juggle 10 mechanics — pick <strong>ONE</strong> simple rhythm from training (like <em>'Coil → Finish → Hold'</em>) so everything stays calm and golf stays fun!",
      "<strong>The 3-Step Routine:</strong> Decide behind the ball (<strong>Plan Zone</strong>) → Trust and swing over the ball (<strong>Swing Zone</strong>) → Reset in 10 seconds when the club clicks back in the bag (<strong>Reset Zone</strong>).",
      "<strong>4-4-4-4 Box Breathing for Nerves:</strong> Nervous on the 1st tee or in front of strangers? Do 2 slow box breaths behind the ball — drops heart rate and softens tight hands in under 30 seconds!",
    ],
    jumpTab: "tab-mind",
    jumpLabel: "Build My 3-Step Routine in 🧠 Mind Coach →",
  },
  {
    id: "etiquette",
    title: "🎩 Step 5 · 6 Golden Rules of Golf Etiquette (Zero Awkwardness)",
    badge: "Nobody Cares If You're New — Everyone Loves Friendly, Ready Players!",
    bullets: [
      "<strong>1. Safety First:</strong> Stay 2 club-lengths back when anyone swings. If your ball flies anywhere near another group, yell <strong>'FORE!'</strong> loud and clear.",
      "<strong>2. Play 'Ready Golf' & Pick Up at Double-Par:</strong> Hit when ready. If a hole gets messy, happily pick up at double-par (e.g., 8 on a Par 4) and drop on the green to putt — keeping pace makes you everyone's favourite playing partner!",
      "<strong>3. Quiet & Still:</strong> Stand still, out of the hitter's direct line of sight, and keep phones silent while someone swings or putts.",
      "<strong>4. Respect the Putting Line:</strong> Never walk directly between another player's ball and the hole on the green — step cleanly around it.",
      "<strong>5. Leave the Course Neat:</strong> Fill fairway divots with sand (or replace turf), fix ball marks on greens, and rake bunkers smooth when exiting.",
      "<strong>6. Smart First Course Round:</strong> Book a quiet <strong>Par-3 course or twilight 9 holes</strong> (even teeing off from 50–100 m out if you like!) instead of a packed Saturday morning comp.",
    ],
    jumpTab: null,
    jumpLabel: "",
  },
  {
    id: "use_app",
    title: "📱 Step 6 · How to Pair This Guide With Swing Lab Each Week",
    badge: "Your Simple Weekly Improvement Loop",
    bullets: [
      "<strong>Range Day:</strong> Watch <strong>🤖 AIron Brian</strong> (<em>Just Checking</em> or <em>Find My Miss</em>), film 1 short swing on <strong>🎯 Swing</strong>, hit 5 balls with your 1 fix, and film Swing #2.",
      "<strong>Green-Side Warm-Up:</strong> Run the 20-ball Chip & Putt drills inside <strong>⛳ Short Game</strong>.",
      "<strong>On the Course:</strong> Use <strong>📍 Caddy</strong> for Plays-Like club selection &amp; 1-line lie cues (with 1-tap jumps to the full 3-rule <strong>⛰️ Tricky Lies</strong> guide in <strong>📊 Practice</strong>), tap your hole-by-hole adherence in <strong>🧠 Mind</strong>, and log your round to watch scores drop!",
    ],
    jumpTab: "tab-practice",
    jumpLabel: "Open 📊 Practice Proof Tracker →",
  },
];
