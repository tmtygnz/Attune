import type { Phase } from "./theme";

export type AppThemeMode = "light" | "dark";

export const PHASE_COLORS: Record<Phase, string> = {
  menstrual: "#FF9785",
  follicular: "#83D9CA",
  ovulation: "#FFD36D",
  luteal: "#AAAFFF",
};

export const PHASE_KEY: Record<Phase, "p" | "f" | "o" | "l"> = {
  menstrual: "p",
  follicular: "f",
  ovulation: "o",
  luteal: "l",
};

export type Palette = {
  accent: string;
  bg: string;
  card: string;
  ink: string;
  inkInverted: string;
  muted: string;
  border: string;
  soft: string;
  peachBg: string;
  peachInk: string;
  danger: string;
  dangerText: string;
  track: string;
  backdrop: string;
  navBg: string;
  shadow: string;
};

export const PALETTES: Record<AppThemeMode, Palette> = {
  light: {
    accent: "#284DCA",
    bg: "#F6F7FB",
    card: "#FFFFFF",
    ink: "#141820",
    inkInverted: "#FFFFFF",
    muted: "#535E71",
    border: "#141820",
    soft: "#E5E9F1",
    peachBg: "#FCE3DB",
    peachInk: "#141820",
    danger: "#A3321C",
    dangerText: "#FFFFFF",
    track: "#EDE6DE",
    backdrop: "rgba(38, 31, 54, 0.36)",
    navBg: "#FFFFFF",
    shadow: "#141820",
  },
  dark: {
    accent: "#95BDFF",
    bg: "#0B0E14",
    card: "#191E28",
    ink: "#F4F7FF",
    inkInverted: "#0B0E14",
    muted: "#C4BBD4",
    border: "#F4F7FF",
    soft: "#292F3B",
    peachBg: "#F7D9D0",
    peachInk: "#141820",
    danger: "#FFB4A3",
    dangerText: "#141820",
    track: "#352A4B",
    backdrop: "rgba(10, 6, 18, 0.55)",
    navBg: "#191E28",
    shadow: "#000000",
  },
};

export const FONTS = {
  regular: "Nunito_400Regular",
  semibold: "Nunito_600SemiBold",
  bold: "Nunito_600SemiBold",
  extrabold: "Nunito_700Bold",
  black: "Nunito_800ExtraBold",
} as const;
