import { Badge } from "@fila-saude/ui/components/badge";
import type { Metadata } from "next";
import { Inter, Nunito } from "next/font/google";
import type { ReactNode } from "react";
import { DocShell } from "@/components/doc-shell/shell";
import type { NavTab } from "@/components/doc-shell/types";
import { siteMetadata } from "@/lib/site-metadata";
import { devOnly } from "./_shell/dev-only";
import { GROUPS } from "./_shell/nav";
import { Search } from "./_shell/search";
import "./ds.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["800", "900"] });

export const metadata: Metadata = {
  ...siteMetadata,
  title: "Design system | Fila Saúde",
  description: "Os princípios, os tokens e os componentes da web do Fila Saúde.",
  robots: { index: false, follow: false },
};

const href = (slug: string) => `/design-system/${slug}`;

// As abas do topo: a capa e um grupo por aba; o menu lateral mostra todos os grupos.
const TABS: NavTab[] = [
  { title: "Visão geral", href: "/design-system", paths: ["/design-system"] },
  ...GROUPS.map((g) => ({ title: g.title, href: href(g.pages[0].slug), paths: g.pages.map((p) => href(p.slug)) })),
];
const NAV = GROUPS.map((g) => ({
  title: g.title,
  items: g.pages.map((p) => ({ title: p.title, href: href(p.slug), icon: <p.icon aria-hidden /> })),
}));

/**
 * A vitrine do design system da web (AD-103): uma raiz própria, só com o tema novo (`web.css`).
 * Só existe em desenvolvimento; no build de produção, todo endereço daqui é 404.
 */
export default function DesignSystemLayout({ children }: { children: ReactNode }) {
  devOnly();
  return (
    <html lang="pt-BR" className={`${inter.variable} ${nunito.variable}`}>
      <body className="antialiased">
        <DocShell
          home="/design-system"
          label="design system"
          search={<Search />}
          actions={<Badge variant="warning">só em dev</Badge>}
          tabs={TABS}
          groups={NAV}
        >
          {children}
        </DocShell>
      </body>
    </html>
  );
}
