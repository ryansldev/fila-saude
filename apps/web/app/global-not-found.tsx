import { BrandMark } from "@fila-saude/ui/components/brand";
import { buttonVariants } from "@fila-saude/ui/components/button";
import type { Metadata } from "next";
import { Inter, Nunito } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["800", "900"] });

export const metadata: Metadata = {
  title: "Página não encontrada | Fila Saúde",
  description: "A página que você procura não existe.",
};

// Endereço que não é da landing nem das docs (os dois têm layouts raiz próprios).
export default function GlobalNotFound() {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${nunito.variable} antialiased`}>
      <body className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 text-center">
        <BrandMark />
        <h1 className="text-2xl font-semibold">página não encontrada</h1>
        <p className="max-w-sm text-muted-foreground">A página que você procura não existe ou mudou de endereço.</p>
        <Link href="/" className={buttonVariants()}>
          Voltar ao início
        </Link>
      </body>
    </html>
  );
}
