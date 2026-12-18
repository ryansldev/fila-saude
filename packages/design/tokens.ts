/** Cores do Fila Saúde: as mesmas no app e no painel (design system, 2026-11-16). */
export const COLOR = {
  surface: "#ffffff",
  surfaceMuted: "#eff5f5",
  ink: "#111313",
  inkMuted: "#646b6c",
  border: "#bac8ca",
  primary50: "#eaf5f9",
  primary500: "#2e86de",
  action: "#1a73c8",
  actionPressed: "#185b9a",
  primary900: "#0c2e4e",
  warningBg: "#fffae8",
  warningInk: "#66520a",
  successBg: "#eef7f0",
  successInk: "#00530c",
  dangerBg: "#fef2f1",
  dangerInk: "#993029",
  call: "#30833c",
  // Estilo "chunky" (botões e cartões com relevo, borda grossa clara).
  line: "#e1e8ea",
  fieldBackground: "#f6f9fa",
  actionShadow: "#145a9b",
  green: "#2f9e44",
  greenShadow: "#237a34",
  yellow: "#f59f00",
  dangerShadow: "#6e1f1a",
  whiteShadow: "#d9e2e4",
} as const;

/** Nunito nos dois (no painel, números e dados em Geist, `.ds-num`, e texto de 13 px ou menos, `.ds-small`): nomes das famílias do app (expo-google-fonts). */
export const FONT = {
  regular: "Nunito_400Regular",
  semi: "Nunito_600SemiBold",
  bold: "Nunito_700Bold",
  extra: "Nunito_800ExtraBold",
} as const;

export const DISABLED_OPACITY = 0.45;

const EASE_OUT_POINTS = [0.23, 1, 0.32, 1] as const;

/**
 * Movimento (Emil Kowalski, skills `animate` e `animate-expo`): curva ease-out forte para entrar e sair, em CSS
 * (`easeOut`) e em números para o `Easing.bezier` do app (`easeOutPoints`); durações dentro do orçamento de UI
 * (popover 200ms, saída 150ms, conteúdo que troca 250ms, momento raro do app 300ms com a senha 60ms depois).
 */
export const MOTION = {
  easeOut: `cubic-bezier(${EASE_OUT_POINTS.join(", ")})`,
  easeOutPoints: EASE_OUT_POINTS,
  popIn: 200,
  popOut: 150,
  enter: 250,
  moment: 300,
  stagger: 60,
} as const;
