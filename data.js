// ===== Default seed data: the routine =====
// This is the structure that gets saved to persistent storage on first run.

// Every step follows the same shape, whether built-in or user-created:
//   title    — name of the move
//   detail   — short instruction text shown in the player
//   type     — 'timer' | 'reps'
//   seconds  — required if type is 'timer'
//   count    — required if type is 'reps'
//   howTo    — search phrase used to look up a demo (never a hardcoded URL/video)
//   progressive — optional, true if seconds should follow TOWEL_PROGRESSION

const DEFAULT_ROUTINES = [
  {
    id: 'r-morning',
    name: 'Before work',
    time: '07:45',
    lengthMin: 8,
    color: 'clay',
    steps: [
      { title: 'Cat-Cow', detail: '10 slow reps', type: 'reps', count: 10, howTo: 'cat cow stretch how to' },
      { title: 'Pelvic Tilts', detail: '10 reps', type: 'reps', count: 10, howTo: 'pelvic tilt exercise how to' },
      { title: 'Shoulder Circles', detail: '10 forward, 10 backward', type: 'reps', count: 20, howTo: 'shoulder circles stretch how to' },
      { title: 'Japanese Towel Method', detail: 'Lie back over the towel and relax', type: 'timer', seconds: 180, progressive: true, howTo: 'japanese towel method how to' },
      { title: 'Stand up slowly', detail: 'Walk around for 30–60 sec before sitting at your desk', type: 'timer', seconds: 45, howTo: null }
    ]
  },
  {
    id: 'r-1000',
    name: '10:00 reset',
    time: '10:00',
    lengthMin: 2,
    color: 'sage',
    steps: [
      { title: 'Chin Tucks', detail: '×10', type: 'reps', count: 10, howTo: 'chin tucks exercise how to' },
      { title: 'Shoulder Blade Squeezes', detail: '×10', type: 'reps', count: 10, howTo: 'shoulder blade squeeze exercise how to' },
      { title: 'Stand & Reach Overhead', detail: '×5', type: 'reps', count: 5, howTo: 'standing overhead reach stretch' },
      { title: 'Gentle Twists', detail: 'Left/right ×5 each', type: 'reps', count: 10, howTo: 'standing spinal twist stretch how to' }
    ]
  },
  {
    id: 'r-lunch',
    name: 'Lunch walk + stretch',
    time: '12:30',
    lengthMin: 8,
    color: 'sage',
    steps: [
      { title: 'Walk', detail: '5–10 minutes if possible', type: 'timer', seconds: 300, howTo: null },
      { title: 'Chest Stretch', detail: 'Against a doorway · hold 30 sec', type: 'timer', seconds: 30, howTo: 'doorway chest stretch how to' },
      { title: 'Hip Flexor Stretch', detail: 'Hold ~30 sec each side', type: 'timer', seconds: 30, howTo: 'hip flexor stretch how to' },
      { title: 'Hamstring Stretch', detail: 'Hold ~30 sec', type: 'timer', seconds: 30, howTo: 'hamstring stretch how to' }
    ]
  },
  {
    id: 'r-1500',
    name: '3:00 posture reset',
    time: '15:00',
    lengthMin: 2,
    color: 'sage',
    steps: [
      { title: 'Stand Up', detail: 'Get fully upright', type: 'timer', seconds: 10, howTo: null },
      { title: 'Reach Toward Ceiling', detail: 'Interlace fingers and stretch up', type: 'timer', seconds: 20, howTo: 'overhead stretch interlace fingers how to' },
      { title: 'Side Bends', detail: 'Gentle, each side', type: 'reps', count: 6, howTo: 'standing side bend stretch how to' },
      { title: 'Shoulder Blade Squeezes', detail: 'Slow and controlled', type: 'reps', count: 8, howTo: 'shoulder blade squeeze exercise how to' }
    ]
  },
  {
    id: 'r-evening',
    name: 'After work',
    time: '17:05',
    lengthMin: 6,
    color: 'clay',
    steps: [
      { title: "Child's Pose", detail: '1 minute', type: 'timer', seconds: 60, howTo: "child's pose yoga how to" },
      { title: 'Knees-to-Chest', detail: '30 sec', type: 'timer', seconds: 30, howTo: 'knees to chest stretch how to' },
      { title: 'Figure Four Stretch', detail: '30 sec each side', type: 'timer', seconds: 30, howTo: 'figure four stretch how to' },
      { title: 'Gentle Cobra', detail: '20 sec × 2', type: 'timer', seconds: 20, howTo: 'cobra pose stretch how to' },
      { title: 'Thoracic Rotation', detail: "Open book — 10 reps each side", type: 'reps', count: 20, howTo: 'open book thoracic rotation stretch how to' }
    ]
  },

  // ===== PADEL: phase-based routines =====
  // Phase-based routines use `phases` instead of a flat `steps` array.
  // Each phase is ONE PAGE in the player — all its moves are checked off together,
  // so a 20-move warm-up is ~6 taps (one per phase) instead of 20.
  // tag 'knee' / 'tournament' phases are toggleable before starting; defaultOn controls
  // whether the toggle starts on or off.
  {
    id: 'r-pre-padel',
    name: 'Pre-Padel Warm-Up',
    time: '18:00',
    lengthMin: 12,
    color: 'clay',
    isPhaseRoutine: true,
    toggles: [
      { tag: 'knee', label: 'Knee protection', sub: 'Add ~2–3 min of stabilizer work', defaultOn: true },
      { tag: 'tournament', label: 'Tournament length', sub: 'Adds footwork drills · ~15 min total', defaultOn: false }
    ],
    phases: [
      {
        title: 'Get Warm', sub: 'Raise body temperature — 2 min', tags: [],
        moves: [
          { title: 'Brisk Walk or Light Jog', detail: 'Around the court', type: 'timer', seconds: 30, howTo: null },
          { title: 'High Knees', detail: '20 seconds', type: 'timer', seconds: 20, howTo: 'high knees drill how to' },
          { title: 'Butt Kicks', detail: '20 seconds', type: 'timer', seconds: 20, howTo: 'butt kicks drill how to' },
          { title: 'Side Shuffle', detail: '20 sec each direction', type: 'timer', seconds: 20, howTo: 'side shuffle drill how to' },
          { title: 'Light Skipping', detail: '30 seconds', type: 'timer', seconds: 30, howTo: 'light skipping warm up how to' }
        ]
      },
      {
        title: 'Joint Mobility', sub: '3 min', tags: [],
        moves: [
          { title: 'Neck Circles', detail: '5 each direction', type: 'reps', count: 10, howTo: 'neck circles stretch how to' },
          { title: 'Large Arm Circles', detail: '10 forward, 10 backward', type: 'reps', count: 20, howTo: 'arm circles warm up how to' },
          { title: 'Thoracic Rotations', detail: 'Stand tall, rotate upper body — 10 each side', type: 'reps', count: 20, howTo: 'standing thoracic rotation how to' },
          { title: 'Hip Circles', detail: '10 each direction', type: 'reps', count: 20, howTo: 'hip circles mobility how to' },
          { title: 'Ankle Circles', detail: '10 each ankle', type: 'reps', count: 20, howTo: 'ankle circles mobility how to' }
        ]
      },
      {
        title: 'Dynamic Stretching', sub: '3 min', tags: [],
        moves: [
          { title: 'Walking Lunges', detail: '10 each leg', type: 'reps', count: 20, howTo: 'walking lunges how to' },
          { title: 'Leg Swings — Front to Back', detail: '15 each leg', type: 'reps', count: 30, howTo: 'leg swings front to back how to' },
          { title: 'Leg Swings — Side to Side', detail: '15 each leg', type: 'reps', count: 30, howTo: 'leg swings side to side how to' },
          { title: 'Bodyweight Squats', detail: '15 slow reps', type: 'reps', count: 15, howTo: 'bodyweight squat how to' },
          { title: "World's Greatest Stretch", detail: '5 each side', type: 'reps', count: 10, howTo: "world's greatest stretch how to" }
        ]
      },
      {
        title: 'Activation', sub: 'Wake up stabilizers — 3 min', tags: [],
        moves: [
          { title: 'Glute Bridges', detail: '15 reps', type: 'reps', count: 15, howTo: 'glute bridge how to' },
          { title: 'Mini Squats', detail: '10 reps', type: 'reps', count: 10, howTo: 'mini squat how to' },
          { title: 'Calf Raises', detail: '20 reps', type: 'reps', count: 20, howTo: 'calf raise how to' },
          { title: 'Single-Leg Balance', detail: '30 sec each side', type: 'timer', seconds: 30, howTo: 'single leg balance exercise how to' },
          { title: 'Lateral Hops', detail: '20 seconds', type: 'timer', seconds: 20, howTo: 'lateral hops drill how to' }
        ]
      },
      {
        title: 'Knee Protection', sub: 'For knee stability — 2–3 min', tags: ['knee'],
        moves: [
          { title: 'Terminal Knee Extensions', detail: 'Band if available — 15 each leg', type: 'reps', count: 30, howTo: 'terminal knee extension band how to' },
          { title: 'Lateral Band Walks', detail: '10 steps each direction', type: 'reps', count: 20, howTo: 'lateral band walk how to' },
          { title: 'Single-Leg Mini Squats', detail: '8 each side', type: 'reps', count: 16, howTo: 'single leg mini squat how to' },
          { title: 'Slow Calf Raises', detail: '15 reps', type: 'reps', count: 15, howTo: 'slow calf raise how to' }
        ]
      },
      {
        title: 'Footwork Drills', sub: 'Tournament length — 2 min', tags: ['tournament'],
        moves: [
          { title: 'Quick Feet', detail: '20 seconds', type: 'timer', seconds: 20, howTo: 'quick feet drill how to' },
          { title: 'Cone/Ladder Steps', detail: 'Or simulate in place — 30 sec', type: 'timer', seconds: 30, howTo: 'agility ladder footwork drill how to' },
          { title: 'Sprint–Stop–Sprint', detail: '×4', type: 'reps', count: 4, howTo: 'sprint stop sprint drill how to' }
        ]
      },
      {
        title: 'Game Mode', sub: 'Right before the match — 2 min', tags: [],
        moves: [
          { title: 'Split-Step Jumps', detail: '×20', type: 'reps', count: 20, howTo: 'split step jump padel how to' },
          { title: 'Quick Side Shuffles', detail: 'Short bursts', type: 'timer', seconds: 15, howTo: 'side shuffle drill how to' },
          { title: 'Shadow Forehands', detail: 'No ball', type: 'reps', count: 10, howTo: 'shadow forehand swing how to' },
          { title: 'Shadow Backhands', detail: 'No ball', type: 'reps', count: 10, howTo: 'shadow backhand swing how to' },
          { title: 'Shadow Volleys', detail: 'No ball', type: 'reps', count: 10, howTo: 'shadow volley padel how to' },
          { title: 'Overhead Smashes', detail: '×3', type: 'reps', count: 3, howTo: 'overhead smash padel how to' },
          { title: 'Explosive Sprints', detail: '10–15 feet, a few reps', type: 'reps', count: 3, howTo: null }
        ]
      }
    ]
  },
  {
    id: 'r-post-padel',
    name: 'Post-Padel Recovery',
    time: '19:30',
    lengthMin: 13,
    color: 'sage',
    isPhaseRoutine: true,
    toggles: [],
    phases: [
      {
        title: 'Cool Down Walk', sub: "Don't sit immediately — 3–5 min", tags: [],
        moves: [
          { title: 'Walk', detail: '3–5 minutes', type: 'timer', seconds: 240, howTo: null }
        ]
      },
      {
        title: 'Lower Body Stretching', sub: '~3 min', tags: [],
        moves: [
          { title: 'Calves', detail: '45 sec each side', type: 'timer', seconds: 45, howTo: 'calf stretch how to' },
          { title: 'Hamstrings', detail: '45 sec each side', type: 'timer', seconds: 45, howTo: 'hamstring stretch how to' },
          { title: 'Hip Flexors', detail: '45 sec each side', type: 'timer', seconds: 45, howTo: 'hip flexor stretch how to' },
          { title: 'Glutes', detail: '45 sec each side', type: 'timer', seconds: 45, howTo: 'glute stretch how to' },
          { title: 'Adductors (Inner Thigh)', detail: '45 seconds', type: 'timer', seconds: 45, howTo: 'adductor inner thigh stretch how to' }
        ]
      },
      {
        title: 'Upper Body Stretching', sub: '~2 min', tags: [],
        moves: [
          { title: 'Chest', detail: '30 seconds', type: 'timer', seconds: 30, howTo: 'chest stretch how to' },
          { title: 'Lats', detail: '30 seconds', type: 'timer', seconds: 30, howTo: 'lat stretch how to' },
          { title: 'Forearms', detail: '30 sec each side', type: 'timer', seconds: 30, howTo: 'forearm stretch how to' },
          { title: 'Wrists', detail: '30 sec each side', type: 'timer', seconds: 30, howTo: 'wrist stretch how to' }
        ]
      },
      {
        title: 'Spine Reset', sub: '~2 min', tags: [],
        moves: [
          { title: 'Cat-Cow', detail: '10 reps', type: 'reps', count: 10, howTo: 'cat cow stretch how to' },
          { title: "Child's Pose", detail: '1 minute', type: 'timer', seconds: 60, howTo: "child's pose yoga how to" },
          { title: 'Thoracic Rotation', detail: '10 each side', type: 'reps', count: 20, howTo: 'thoracic rotation stretch how to' }
        ]
      },
      {
        title: 'Refuel', sub: 'Within the hour', tags: [],
        moves: [
          { title: 'Protein', detail: '20–30 g', type: 'timer', seconds: 5, howTo: null },
          { title: 'Water + Electrolytes', detail: 'If you sweated heavily', type: 'timer', seconds: 5, howTo: null },
          { title: 'Carbohydrates', detail: 'If it was a hard session', type: 'timer', seconds: 5, howTo: null }
        ]
      }
    ]
  }
];

const HOURLY_NUDGE = {
  title: 'Stand. Stretch. Breathe.',
  steps: [
    { title: 'Stand Up', detail: 'Get fully upright', type: 'timer', seconds: 5, howTo: null },
    { title: 'Roll Shoulders Back', detail: '×5', type: 'reps', count: 5, howTo: 'shoulder roll exercise how to' },
    { title: 'One Deep Breath', detail: 'In through the nose, out slow', type: 'timer', seconds: 8, howTo: null }
  ]
};

const TOWEL_PROGRESSION = [
  { week: 1, seconds: 180, label: '3 min' },
  { week: 2, seconds: 240, label: '4 min' },
  { week: 3, seconds: 300, label: '5 min' }
];
