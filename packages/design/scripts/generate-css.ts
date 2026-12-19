import { writeFileSync } from "node:fs";
import { generateCss } from "../css.ts";
import { generateWebCss } from "../web-css.ts";

for (const [file, css] of [
  ["../tokens.css", generateCss()],
  ["../web.css", generateWebCss()],
] as const) {
  const destination = new URL(file, import.meta.url);
  writeFileSync(destination, css);
  console.log(`gerado: ${destination.pathname}`);
}
