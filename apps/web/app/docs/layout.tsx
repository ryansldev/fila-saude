import { WEB } from "@fila-saude/design";
import { RootProvider } from "fumadocs-ui/provider/next";
import type { Metadata } from "next";
import { Inter, Nunito } from "next/font/google";
import type { CSSProperties, ReactNode } from "react";
import { DocShell } from "@/components/doc-shell/shell";
import { DocsSearch } from "@/components/docs/search";
import { CURRENT_API_VERSION } from "@/lib/api-versions";
import { PT_BR, PT_BR_API } from "@/lib/docs-i18n";
import { docsTabs } from "@/lib/docs-nav";
import { DocsActions } from "@/lib/layout.shared";
import { siteMetadata } from "@/lib/site-metadata";
import "./docs.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["800", "900"] });

const description = "Como integrar com a API do Fila Saúde: municípios, paciente, painel e TV.";

export const metadata: Metadata = {
  ...siteMetadata,
  title: { default: "Docs", template: "%s | Fila Saúde docs" },
  description,
  alternates: { canonical: "/docs" },
  openGraph: { ...siteMetadata.openGraph, url: "/docs", title: "Fila Saúde docs", description },
};

// Cores do design system da web (AD-104, `packages/design/web.ts`) nas variáveis do Fumadocs; só o modo claro.
const theme = {
  "--color-fd-background": WEB.neutral[0],
  "--color-fd-foreground": WEB.neutral[900],
  "--color-fd-muted": WEB.neutral[100],
  "--color-fd-muted-foreground": WEB.neutral[600],
  "--color-fd-popover": WEB.neutral[0],
  "--color-fd-popover-foreground": WEB.neutral[900],
  "--color-fd-card": WEB.neutral[50],
  "--color-fd-card-foreground": WEB.neutral[900],
  "--color-fd-border": WEB.neutral[200],
  "--color-fd-primary": WEB.brand[600],
  "--color-fd-primary-foreground": WEB.neutral[0],
  "--color-fd-secondary": WEB.neutral[100],
  "--color-fd-secondary-foreground": WEB.neutral[900],
  "--color-fd-accent": WEB.neutral[100],
  "--color-fd-accent-foreground": WEB.neutral[900],
  "--color-fd-ring": WEB.brand[600],
} as CSSProperties;

// DOC1: as docs têm o próprio layout raiz, com a mesma casca da vitrine do design system (`components/doc-shell`) (o CSS do Fumadocs não entra na landing; a troca entre os
// dois recarrega a página, ver route-groups do Next).
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${nunito.variable}`} style={theme} suppressHydrationWarning>
      <body className="antialiased">
        <RootProvider
          theme={{ forcedTheme: "light" }}
          search={{ options: { api: "/api/search" } }}
          i18n={{ locale: "pt-BR", translations: { ...PT_BR, ...PT_BR_API } }}
        >
          <DocShell
            home="/docs"
            label={CURRENT_API_VERSION}
            search={<DocsSearch />}
            actions={<DocsActions />}
            tabs={docsTabs()}
          >
            {children}
          </DocShell>
        </RootProvider>
      </body>
    </html>
  );
}
