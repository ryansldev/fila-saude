import type { Metadata } from "next";

export const SITE_URL = "https://filasaude.com.br";

const description =
  "O paciente pega a senha pelo celular e espera em casa; a TV da unidade chama pela senha na hora certa. Para secretarias municipais de saúde e direções de unidade.";

// Metadados do site (landing e docs, que têm layouts raiz separados).
export const siteMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Fila Saúde: o paciente espera em casa, a unidade chama na hora certa",
    template: "%s | Fila Saúde",
  },
  description,
  applicationName: "Fila Saúde",
  keywords: [
    "fila de espera SUS",
    "fila do posto de saúde",
    "fila remota UBS",
    "entrar na fila de casa",
    "triagem online SUS",
    "UBS",
    "tempo de espera SUS",
    "atendimento público de saúde",
    "posição na fila",
    "saúde pública",
    "open source",
    "código aberto",
    "transparência na saúde",
    "priorização clínica",
  ],
  authors: [{ name: "Fila Saúde", url: "https://github.com/ryansldev/fila-saude" }],
  creator: "Fila Saúde",
  publisher: "Fila Saúde",
  category: "health",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: SITE_URL,
    siteName: "Fila Saúde",
    title: "Fila Saúde: o paciente espera em casa, a unidade chama na hora certa",
    description,
  },
  twitter: {
    card: "summary",
    title: "Fila Saúde: o paciente espera em casa, a unidade chama na hora certa",
    description,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  formatDetection: {
    telephone: false,
  },
};
