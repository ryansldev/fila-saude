import type { Metadata } from "next";
import { Inter, Nunito } from "next/font/google";
import type { ReactNode } from "react";
import { siteMetadata } from "@/lib/site-metadata";
import { devOnly } from "./_shell/dev-only";
import { Header } from "./_shell/header";
import { Sidebar } from "./_shell/sidebar";
import { Toc } from "./_shell/toc";
import "./ds.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["800", "900"] });

export const metadata: Metadata = {
  ...siteMetadata,
  title: "Design system | Fila Saúde",
  description: "Os princípios, os tokens e os componentes da web do Fila Saúde.",
  robots: { index: false, follow: false },
};

/**
 * A vitrine do design system da web (AD-103): uma raiz própria, só com o tema novo (`web.css`).
 * Só existe em desenvolvimento; no build de produção, todo endereço daqui é 404.
 */
export default function DesignSystemLayout({ children }: { children: ReactNode }) {
  devOnly();
  return (
    <html lang="pt-BR" className={`${inter.variable} ${nunito.variable}`}>
      <body className="antialiased">
        <Header />
        <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-10 px-6 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)_200px]">
          <aside className="sticky top-[6.25rem] hidden h-[calc(100vh-6.25rem)] overflow-y-auto py-8 lg:block">
            <Sidebar />
          </aside>
          <main className="min-w-0 py-10">{children}</main>
          <aside className="sticky top-[6.25rem] hidden h-[calc(100vh-6.25rem)] overflow-y-auto py-10 xl:block">
            <Toc />
          </aside>
        </div>
      </body>
    </html>
  );
}
