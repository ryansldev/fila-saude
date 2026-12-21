import { MOTION } from "./tokens.ts";
import { WEB } from "./web.ts";

const px = (n: number) => `${n}px`;

/** As escalas como variáveis `--ds-web-<grupo>-<passo>`, a fonte de todo o resto do tema. */
function scales(): [string, string][] {
  const out: [string, string][] = [];
  for (const [k, v] of Object.entries(WEB.neutral)) out.push([`neutral-${k}`, v]);
  for (const [k, v] of Object.entries(WEB.brand)) out.push([`brand-${k}`, v]);
  for (const s of ["success", "warning", "danger", "info"] as const)
    for (const [k, v] of Object.entries(WEB[s])) out.push([`${s}-${k}`, v]);
  for (const [k, r] of Object.entries(WEB.risk)) out.push([`risk-${k}`, r.solid], [`risk-${k}-text`, r.text]);
  return out;
}

/** As variáveis que os componentes do shadcn leem, ligadas às escalas. */
const SHADCN: [string, string][] = [
  ["background", "neutral-25"],
  ["foreground", "neutral-900"],
  ["card", "neutral-0"],
  ["card-foreground", "neutral-900"],
  ["popover", "neutral-0"],
  ["popover-foreground", "neutral-900"],
  ["primary", "brand-600"],
  ["primary-foreground", "neutral-0"],
  ["secondary", "neutral-0"],
  ["secondary-foreground", "neutral-900"],
  ["muted", "neutral-100"],
  ["muted-foreground", "neutral-600"],
  ["accent", "neutral-100"],
  ["accent-foreground", "neutral-900"],
  ["destructive", "danger-solid"],
  ["border", "neutral-200"],
  ["input", "neutral-300"],
  ["ring", "brand-600"],
  ["chart-1", "brand-600"],
  ["chart-2", "brand-200"],
  ["chart-3", "neutral-500"],
  ["chart-4", "success-solid"],
  ["chart-5", "warning-solid"],
  ["sidebar", "neutral-25"],
  ["sidebar-foreground", "neutral-700"],
  ["sidebar-primary", "brand-600"],
  ["sidebar-primary-foreground", "neutral-0"],
  ["sidebar-accent", "neutral-100"],
  ["sidebar-accent-foreground", "neutral-900"],
  ["sidebar-border", "neutral-200"],
  ["sidebar-ring", "brand-600"],
];

/** O movimento do DS (AD-102 a AD-104): popover, conteúdo que troca e o momento raro, com movimento reduzido. */
function motionCss(): string[] {
  return [
    `.ds-pop { transform-origin: var(--transform-origin); transition: opacity ${MOTION.popIn}ms var(--ds-ease-out), transform ${MOTION.popIn}ms var(--ds-ease-out); }`,
    ".ds-pop[data-starting-style], .ds-pop[data-ending-style] { opacity: 0; transform: scale(0.96); }",
    `.ds-pop[data-ending-style] { transition-duration: ${MOTION.popOut}ms; }`,
    `.ds-enter { animation: ds-enter ${MOTION.enter}ms var(--ds-ease-out) backwards; }`,
    "@keyframes ds-enter { from { opacity: 0; transform: translateY(2px); } }",
    `.ds-moment { animation: ds-moment ${MOTION.moment}ms var(--ds-ease-out) backwards; }`,
    "@keyframes ds-moment { from { opacity: 0; transform: scale(0.96); } }",
    "@keyframes ds-fade { from { opacity: 0; } }",
    "@media (prefers-reduced-motion: reduce) {",
    "  .ds-pop[data-starting-style], .ds-pop[data-ending-style] { transform: none; }",
    "  .ds-enter { animation-name: ds-fade; }",
    "  .ds-moment { animation-name: ds-fade; }",
    "}",
  ];
}

/**
 * O tema da web (AD-104): variáveis do shadcn e as escalas do DS para o Tailwind 4 (`@theme inline`). Importado só
 * por quem já usa o pacote de componentes (`@fila-saude/design/web.css`). Não editar à mão: `npm run design:gen`.
 */
export function generateWebCss(): string {
  const s = scales();
  const l: string[] = ["/* Gerado por packages/design (npm run design:gen). Não edite à mão. */", ":root {"];
  for (const [k, v] of s) l.push(`  --ds-web-${k}: ${v};`);
  for (const [k, v] of SHADCN) l.push(`  --${k}: var(--ds-web-${v});`);
  l.push(
    `  --radius: ${px(WEB.radius.md)};`,
    `  --ds-ease-out: ${MOTION.easeOut};`,
    `  --ds-ease-in-out: ${MOTION.easeInOut};`,
    "}",
  );

  l.push("@theme inline {");
  for (const [k] of SHADCN) l.push(`  --color-${k}: var(--${k});`);
  for (const [k] of s) l.push(`  --color-${k}: var(--ds-web-${k});`);
  l.push(`  --font-sans: ${WEB.font.sans};`, `  --font-brand: ${WEB.font.brand};`, `  --font-mono: ${WEB.font.mono};`);
  for (const [k, [size, line]] of Object.entries(WEB.text))
    l.push(`  --text-${k}: ${px(size)};`, `  --text-${k}--line-height: ${px(line)};`);
  for (const [k, v] of Object.entries(WEB.radius)) l.push(`  --radius-${k}: ${px(v)};`);
  for (const [k, v] of Object.entries(WEB.shadow)) l.push(`  --shadow-${k}: ${v};`);
  l.push("}");

  l.push(
    "@layer base {",
    "  *, ::before, ::after { border-color: var(--border); }",
    "  body { background: var(--background); color: var(--foreground); font-family: var(--font-sans); }",
    "  .ds-num { font-variant-numeric: tabular-nums; }",
    "}",
    ...motionCss(),
  );
  return `${l.join("\n")}\n`;
}
