import type { Metadata } from "next";
import { Inter, Nunito } from "next/font/google";
import type { ReactNode } from "react";
import { siteMetadata } from "@/lib/site-metadata";
import "./ds.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["800", "900"] });

export const metadata: Metadata = {
  ...siteMetadata,
  title: "Design system | Fila Saúde",
  description: "Os princípios, os tokens e os componentes da web do Fila Saúde.",
};

/** A vitrine do design system da web (AD-103): uma raiz própria, só com o tema novo (`web.css`). */
export default function DesignSystemLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${nunito.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
