import type { Metadata } from "next";
import { Inter, Nunito } from "next/font/google";
import "./globals.css";
import { ApiClientProvider } from "@/components/api-provider";
import { cn } from "@/lib/utils";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Painel · Fila Saúde",
    template: "%s | Painel Fila Saúde",
  },
  applicationName: "Fila Saúde",
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={cn("h-full antialiased font-sans", inter.variable, nunito.variable)}>
      <body className="min-h-full flex flex-col bg-white">
        <ApiClientProvider>{children}</ApiClientProvider>
      </body>
    </html>
  );
}
