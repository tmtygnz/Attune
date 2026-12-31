export const PH = {
  p: [
    "Period",
    "#FF8A6E",
    "She may feel crampy or tired.",
    "Bring a heat pack and take one chore off her list.",
    ["Fill a heat pack", "Get her comfort snack", "Handle dinner tonight"],
  ],
  f: [
    "Fresh phase",
    "#8ED9B8",
    "Energy often climbs now.",
    "Plan a date she would love.",
    [
      "Plan a walk or date",
      "Try something new together",
      "Tell her what you appreciate",
    ],
  ],
  o: [
    "Fertile window",
    "#FFCB47",
    "She may feel social and upbeat.",
    "Make time for her. This is not birth control advice.",
    [
      "Set aside an evening",
      "Talk openly about plans",
      "Give a real compliment",
    ],
  ],
  l: [
    "Before period",
    "#BBA8FF",
    "Mood and energy may dip.",
    "Be patient and ask what she needs.",
    ["Restock pads or tampons", "Keep plans easy", "Listen without fixing"],
  ],
} as const;
export const SY = {
  p: [
    "Warm soups and iron-rich food",
    "Gentle walk or stretching",
    "Early night, heat pack",
  ],
  f: [
    "Fresh, protein-rich meals",
    "Try an active date",
    "A good time for plans",
  ],
  o: [
    "Light, colorful meals",
    "Dance, bike or a long walk",
    "Quality time together",
  ],
  l: ["Steady snacks, less salty food", "Easy walk or yoga", "Quiet night in"],
} as const;
export const QA = [
  [
    "How can I help with cramps?",
    "Offer a heat pack and rest. Ask before giving any medicine. Severe pain needs a doctor.",
  ],
  [
    "What should I say?",
    "Try: “What would help right now: company, food, or quiet?”",
  ],
  [
    "Why is her period late?",
    "Stress, sleep and illness can shift it. If pregnancy is possible, she can take a test.",
  ],
] as const;
export const GUIDE = [
  [
    "Cycle basics",
    "How does Attune estimate dates?",
    "It counts days between recorded starts. Until there are two starts, it uses the cycle length in Settings. A date range is an estimate.",
  ],
  [
    "Cycle basics",
    "What do the calendar marks mean?",
    "Solid coral shows logged bleeding. Dots show estimated phases. Select a date to check its details. Never use these estimates for contraception.",
  ],
  ["Cycle basics", ...QA[2]],
  [
    "Emotional support",
    "What if she wants space?",
    "Ask when she’d like you to check in. Respect the answer and leave her free to change her mind.",
  ],
  [
    "Emotional support",
    "How can I support a hard day?",
    "Offer one specific thing you can take off her list. Avoid assuming her cycle explains how she feels.",
  ],
  ["Physical comfort", ...QA[0]],
  [
    "Physical comfort",
    "What if she’s tired?",
    "Offer to handle dinner or reschedule plans. Ask which would actually help.",
  ],
  ["Communication", ...QA[1]],
  [
    "Communication",
    "What should I log?",
    "Only record what she agrees to share. Check before sharing or exporting anything, and delete details if she asks.",
  ],
  [
    "When to get help",
    "When does pain need urgent help?",
    "Seek urgent medical advice for severe or unusually bad period pain that hasn’t improved with pain relief.",
  ],
  [
    "When to get help",
    "When should she book a visit?",
    "Encourage her to contact a clinician if periods become heavier, more painful or irregular, or she misses three periods in a row.",
  ],
] as const;
export const personalCare = {
  p: [
    "Make room for a slower day if you need one.",
    "Set up a comfortable spot",
    "Ask for help with a chore",
  ],
  f: [
    "Pick one thing you’d enjoy doing today.",
    "Make time for a favorite activity",
    "Invite your partner along",
  ],
  o: [
    "Choose company or quiet based on how you feel.",
    "Plan something together",
    "Talk about what you both need",
  ],
  l: [
    "Give yourself permission to change plans.",
    "Leave a little time free",
    "Share one thing that would help",
  ],
} as const;

export const myQuestions = [
  GUIDE[0],
  GUIDE[1],
  [
    "Cycle basics",
    "Why is my period late?",
    "Stress, sleep and illness can shift it. If pregnancy is possible, you can take a test.",
  ],
  [
    "Communication",
    "How do I ask for space?",
    "Try “I need some quiet time. Can we catch up after dinner?”",
  ],
  [
    "Communication",
    "How can I support my partner?",
    "Ask whether they want to talk or do something together. Offer something you have the energy for.",
  ],
  [
    "Communication",
    "What can I share?",
    "In Care, you can edit and copy a message. Your cycle records stay in your account.",
  ],
  GUIDE[9],
  [
    "When to get help",
    "When should I book a visit?",
    "Contact a clinician if periods become heavier, more painful or irregular, or you miss three periods in a row.",
  ],
] as const;
