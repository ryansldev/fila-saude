import { COLOR } from "./tokens.ts";

/**
 * Tokens da web (painel, TV e site), direção B "Sóbrio" (AD-104): Inter na interface, Nunito só na marca, bordas de
 * 1 px, sombra quase nula, cantos de 8 a 10 px. Fonte única: o CSS que o shadcn e o Tailwind leem é gerado daqui
 * (`npm run design:gen`). O app continua com `COLOR` e `FONT` (tokens.ts).
 */
export const WEB = {
  neutral: {
    0: "#ffffff",
    25: "#fafafa",
    50: "#f5f6f7",
    100: "#eceef1",
    200: "#e6e8eb",
    300: "#dcdfe4",
    400: "#aab1bb",
    500: "#868f9b",
    600: "#5d6876",
    700: "#4a5563",
    800: "#2b3440",
    900: "#18212b",
  },
  /**
   * O azul do Fila Saúde (AD-105), o mesmo `COLOR` do app e do painel: 500 é a marca (logo, ícone), 600 a ação
   * (botão, link, foco), 700 o pressionado. 100, 200 e 800 são os passos entre eles.
   */
  brand: {
    50: COLOR.primary50,
    100: "#d3e7f7",
    200: "#a9cdef",
    500: COLOR.primary500,
    600: COLOR.action,
    700: COLOR.actionPressed,
    800: "#12446f",
    900: COLOR.primary900,
  },
  /** Estados: fundo suave, borda, texto e a cor cheia (com texto branco). O fundo e o texto são os do app (`COLOR`). */
  success: { bg: COLOR.successBg, border: "#b7e3c6", ink: COLOR.successInk, solid: "#1d7a3e" },
  warning: { bg: COLOR.warningBg, border: "#f5d48a", ink: COLOR.warningInk, solid: "#975a00" },
  danger: { bg: COLOR.dangerBg, border: "#f5c2bd", ink: COLOR.dangerInk, solid: "#c0262d" },
  info: { bg: COLOR.primary50, border: "#a9cdef", ink: COLOR.actionPressed, solid: COLOR.action },
  /** As cinco cores do Manchester (AD-058), com o texto que passa AA sobre cada uma. */
  risk: {
    red: { solid: "#c0262d", text: "#ffffff" },
    orange: { solid: "#f08c1f", text: "#3d1d00" },
    yellow: { solid: "#f5c518", text: "#3b2f00" },
    green: { solid: "#1d7a3e", text: "#ffffff" },
    blue: { solid: "#0f4c9c", text: "#ffffff" },
  },
  font: {
    sans: "var(--font-inter), Inter, system-ui, sans-serif",
    brand: "var(--font-nunito), Nunito, system-ui, sans-serif",
    mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
  },
  /** Escala de texto: [tamanho, altura da linha] em px. */
  text: {
    xs: [12, 16],
    sm: [13, 20],
    base: [14, 20],
    md: [15, 24],
    lg: [16, 24],
    xl: [18, 28],
    "2xl": [24, 32],
    "3xl": [28, 36],
    display: [40, 48],
  },
  radius: { sm: 6, md: 8, lg: 10, xl: 14 },
  shadow: {
    xs: "0 1px 2px rgba(16, 24, 40, 0.05)",
    sm: "0 1px 3px rgba(16, 24, 40, 0.08), 0 1px 2px rgba(16, 24, 40, 0.04)",
    md: "0 4px 12px rgba(16, 24, 40, 0.08), 0 2px 4px rgba(16, 24, 40, 0.04)",
    lg: "0 12px 32px rgba(16, 24, 40, 0.12), 0 4px 8px rgba(16, 24, 40, 0.04)",
  },
} as const;

/** Os pares de cor que o DS usa com texto ou ícone por cima: o teste exige o contraste mínimo de cada um. */
export const READABLE: { name: string; text: string; on: string; min: number }[] = [
  { name: "texto", text: WEB.neutral[900], on: WEB.neutral[0], min: 4.5 },
  { name: "texto no fundo da página", text: WEB.neutral[900], on: WEB.neutral[25], min: 4.5 },
  { name: "texto de apoio", text: WEB.neutral[600], on: WEB.neutral[0], min: 4.5 },
  { name: "texto de apoio no fundo suave", text: WEB.neutral[600], on: WEB.neutral[100], min: 4.5 },
  { name: "botão principal", text: "#ffffff", on: WEB.brand[600], min: 4.5 },
  { name: "botão principal com o mouse", text: "#ffffff", on: WEB.brand[700], min: 4.5 },
  { name: "link", text: WEB.brand[600], on: WEB.neutral[0], min: 4.5 },
  { name: "borda do controle", text: WEB.neutral[500], on: WEB.neutral[0], min: 3 },
  { name: "borda do controle no fundo da página", text: WEB.neutral[500], on: WEB.neutral[25], min: 3 },
  { name: "borda do controle no rodapé", text: WEB.neutral[500], on: WEB.neutral[50], min: 3 },
  { name: "anel de foco", text: WEB.brand[600], on: WEB.neutral[0], min: 3 },
  ...(["success", "warning", "danger", "info"] as const).flatMap((s) => [
    { name: `${s}: texto no fundo suave`, text: WEB[s].ink, on: WEB[s].bg, min: 4.5 },
    { name: `${s}: texto branco na cor cheia`, text: "#ffffff", on: WEB[s].solid, min: 4.5 },
  ]),
  ...Object.entries(WEB.risk).map(([k, r]) => ({ name: `risco ${k}`, text: r.text, on: r.solid, min: 4.5 })),
];

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** A razão de contraste da WCAG 2.1 entre duas cores `#rrggbb` (1 a 21). */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
