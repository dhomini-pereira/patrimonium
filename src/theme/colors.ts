import { useTheme } from "@/theme/ThemeProvider";

const lightColors = {
  primary: "#153E75",
  action: "#2563EB",
  primaryContainer: "#EAF2FC",
  background: "#F7F9FC",
  surface: "#FFFFFF",
  surfaceSubtle: "#F7F9FC",
  text: "#101D2C",
  textSubtle: "#3D4855",
  muted: "#545F6D",
  border: "#E2E8F0",
  success: "#006C49",
  successContainer: "#E6F6EF",
  error: "#BA1A1A",
  errorContainer: "#FFEDEB",
  gold: "#C9A96E",
  goldContainer: "#FFEFD6",
  onGoldContainer: "#5A4312",
  onPrimary: "#FFFFFF",
  onAction: "#FFFFFF",
};

const darkColors = {
  primary: "#8AACEA",
  action: "#618BFF",
  primaryContainer: "#20467E",
  background: "#101D2C",
  surface: "#1B2C3E",
  surfaceSubtle: "#27313E",
  text: "#F7F9FC",
  textSubtle: "#D8E3F4",
  muted: "#A1ACBC",
  border: "#304155",
  success: "#51BE8F",
  successContainer: "#003824",
  error: "#FF8986",
  errorContainer: "#660511",
  gold: "#E4C285",
  goldContainer: "#412D00",
  onGoldContainer: "#E4C285",
  onPrimary: "#001B3E",
  onAction: "#00174B",
};

export function useAppColors() {
  return useTheme().dark ? darkColors : lightColors;
}

export type AppColors = ReturnType<typeof useAppColors>;
