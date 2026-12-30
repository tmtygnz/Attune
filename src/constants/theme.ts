export type Phase = "menstrual" | "follicular" | "ovulation" | "luteal";

export const SYMPTOM_TAGS = [
  "Cramps",
  "Fatigue",
  "Bloating",
  "Cravings",
  "Headache",
  "Calm",
  "Energetic",
] as const;

export type SymptomTag = (typeof SYMPTOM_TAGS)[number];

export type PhaseTheme = {
  label: string;
  short: string;
  accent: string;
  softLight: string;
  softDark: string;
  inkLight: string;
  inkDark: string;
  energyLevel: number; // 1..4
  energyLabel: string;
  energySub: string;
  explanation: string;
  partner: {
    moodHeadsUp: string;
    tips: string[];
    gesture: string;
  };
  sync: {
    energy: string;
    nutrition: string;
    movement: string;
  };
};

export const PHASE_META: Record<Phase, PhaseTheme> = {
  menstrual: {
    label: "Menstrual",
    short: "Period",
    accent: "#C85547",
    softLight: "#F7EAE7",
    softDark: "#2A1B18",
    inkLight: "#872F25",
    inkDark: "#F0ACA3",
    energyLevel: 1,
    energyLabel: "Low",
    energySub: "Rest & Recharge",
    explanation:
      "The uterine lining sheds. Bleeding typically lasts 3 to 7 days and marks Day 1 of a new cycle.",
    partner: {
      moodHeadsUp: "Often lower energy, cramps, or a stronger need for downtime.",
      tips: [
        "Take one recurring chore off her plate without being asked.",
        "Keep plans flexible so staying in feels effortless.",
      ],
      gesture: "Warm tea, heating pad, or her favorite comfort dinner.",
    },
    sync: {
      energy: "Lowest point of the cycle. Prioritize sleep and slower mornings.",
      nutrition: "Warm, iron-rich meals, ginger tea, and plenty of water.",
      movement: "Gentle walking, stretching, or full rest days.",
    },
  },
  follicular: {
    label: "Follicular",
    short: "Follicular",
    accent: "#2E7D60",
    softLight: "#E7F2ED",
    softDark: "#15261F",
    inkLight: "#1E5943",
    inkDark: "#96D6BC",
    energyLevel: 3,
    energyLabel: "Rising",
    energySub: "Build & Plan",
    explanation:
      "Estrogen rises after bleeding ends as the body prepares to release an egg. Focus and mood often lift.",
    partner: {
      moodHeadsUp: "Typically steadier, lighter, and more open to novelty.",
      tips: [
        "Float ideas for weekend plans or something new you can try together.",
        "Ask what project or goal has her attention this week.",
      ],
      gesture: "Morning coffee walk or booking a spot she mentioned.",
    },
    sync: {
      energy: "Steadily climbing. Strong window for creative or demanding tasks.",
      nutrition: "Fresh greens, lean protein, fermented foods, and light meals.",
      movement: "Moderate cardio, strength training, or learning a new skill.",
    },
  },
  ovulation: {
    label: "Ovulation",
    short: "Ovulation",
    accent: "#C98C22",
    softLight: "#FAF0DC",
    softDark: "#2A2112",
    inkLight: "#80570E",
    inkDark: "#F2CE85",
    energyLevel: 4,
    energyLabel: "Peak",
    energySub: "Connect & Social",
    explanation:
      "Estimated fertile window around egg release. Timing can shift by a few days from cycle to cycle.",
    partner: {
      moodHeadsUp: "Often the most social, expressive, and high-energy days.",
      tips: [
        "Make room for unhurried conversation over dinner.",
        "Stay respectful and check in rather than assuming how she feels.",
      ],
      gesture: "Plan a relaxed date night with phones put away.",
    },
    sync: {
      energy: "Highest baseline energy and social bandwidth of the month.",
      nutrition: "Fiber, berries, colorful veggies, and steady hydration.",
      movement: "Higher-intensity workouts, group classes, or heavier lifts.",
    },
  },
  luteal: {
    label: "Luteal",
    short: "Luteal",
    accent: "#5D67B0",
    softLight: "#ECEEF8",
    softDark: "#1B1E2E",
    inkLight: "#3B4380",
    inkDark: "#B8BFF0",
    energyLevel: 2,
    energyLabel: "Winding Down",
    energySub: "Pace & Simplify",
    explanation:
      "Progesterone rises after ovulation and drops before the next period. PMS symptoms may show up in week two.",
    partner: {
      moodHeadsUp: "Patience may run thinner and fatigue or cravings can pick up.",
      tips: [
        "Listen first before jumping into fixing mode.",
        "Keep the calendar lighter and avoid unnecessary friction.",
      ],
      gesture: "Stock her go-to snacks and handle small logistics quietly.",
    },
    sync: {
      energy: "Tapers gradually. Favor finishing tasks over starting new ones.",
      nutrition: "Complex carbs, magnesium-rich foods, and regular meals.",
      movement: "Pilates, steady-state strength, or easy outdoor walks.",
    },
  },
};

export const NEUTRALS = {
  light: {
    bg: "#F7F6F2",
    surface: "#FFFFFF",
    tonal: "#EFECE6",
    hairline: "rgba(28, 25, 23, 0.08)",
    ink: "#1C1917",
    muted: "#6B655E",
    ctaBg: "#1C1917",
    ctaText: "#F7F6F2",
    tabBg: "#F7F6F2",
    tabBorder: "rgba(28, 25, 23, 0.09)",
  },
  dark: {
    bg: "#121210",
    surface: "#1B1B18",
    tonal: "#242420",
    hairline: "rgba(245, 245, 244, 0.09)",
    ink: "#F5F5F4",
    muted: "#9A968E",
    ctaBg: "#F5F5F4",
    ctaText: "#1C1917",
    tabBg: "#161613",
    tabBorder: "rgba(245, 245, 244, 0.10)",
  },
};

export const MONO_FONT = {
  fontVariant: ["tabular-nums" as const],
  letterSpacing: 0.3,
};
