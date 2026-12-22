import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ComponentType } from "react";
import {
  Botoes,
  Campos,
  Cartoes,
  Navegacao,
  PilulasEAvisos,
  Selecao,
  Sobreposicoes,
  Tabela,
} from "../_content/componentes";
import { Cores, Medidas, Principios, Tipografia } from "../_content/fundamentos";
import { Casca, FormularioELista, NumerosEGraficos, PecasDoDominio } from "../_content/padroes";
import { devOnly, IS_DEV } from "../_shell/dev-only";
import { DocPage } from "../_shell/doc";
import { findPage, PAGES } from "../_shell/nav";

const CONTENT: Record<string, ComponentType> = {
  principios: Principios,
  cores: Cores,
  tipografia: Tipografia,
  medidas: Medidas,
  botoes: Botoes,
  campos: Campos,
  selecao: Selecao,
  "pilulas-e-avisos": PilulasEAvisos,
  cartoes: Cartoes,
  sobreposicoes: Sobreposicoes,
  "navegacao-e-filtros": Navegacao,
  "tabela-e-estado-vazio": Tabela,
  "casca-e-cabecalho": Casca,
  "numeros-e-graficos": NumerosEGraficos,
  "formulario-e-lista": FormularioELista,
  "pecas-do-dominio": PecasDoDominio,
};

export function generateStaticParams() {
  return IS_DEV ? PAGES.map((p) => ({ slug: p.slug })) : [];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  devOnly();
  const { slug } = await params;
  const found = findPage(slug);
  return found ? { title: `${found.page.title} | Design system | Fila Saúde` } : {};
}

/** Uma página da vitrine: um assunto, com os exemplos reais do `@fila-saude/ui`. */
export default async function DesignSystemTopic({ params }: { params: Promise<{ slug: string }> }) {
  devOnly();
  const { slug } = await params;
  const Content = CONTENT[slug];
  if (!Content) notFound();
  return (
    <DocPage slug={slug}>
      <Content />
    </DocPage>
  );
}
