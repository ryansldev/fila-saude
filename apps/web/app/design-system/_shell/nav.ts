import {
  BellIcon,
  ChartLineIcon,
  CompassIcon,
  FormInputIcon,
  HeartPulseIcon,
  LayersIcon,
  ListChecksIcon,
  type LucideIcon,
  MousePointerClickIcon,
  PaletteIcon,
  PanelLeftIcon,
  PanelsTopLeftIcon,
  RulerIcon,
  SparklesIcon,
  SquareCheckIcon,
  TableIcon,
  TypeIcon,
} from "lucide-react";

export type DocPage = { slug: string; title: string; lead: string; icon: LucideIcon };
export type DocGroup = { id: string; title: string; pages: DocPage[] };

/** As páginas da vitrine (AD-103), na ordem do menu: dos fundamentos aos padrões de página. */
export const GROUPS: DocGroup[] = [
  {
    id: "fundamentos",
    title: "Fundamentos",
    pages: [
      {
        slug: "principios",
        title: "Princípios",
        lead: "O que vale antes de qualquer componente: para quem é cada tela e como ela fala.",
        icon: SparklesIcon,
      },
      {
        slug: "cores",
        title: "Cores",
        lead: "Neutros em escala, uma cor de marca, quatro estados e as cinco cores do risco. Tudo com o contraste conferido em teste.",
        icon: PaletteIcon,
      },
      {
        slug: "tipografia",
        title: "Tipografia",
        lead: "Inter em toda a interface, corpo de 14 px; a Nunito só no nome fila saúde.",
        icon: TypeIcon,
      },
      {
        slug: "medidas",
        title: "Medidas",
        lead: "Uma altura, um canto e uma borda para cada tipo de peça. É o que faz a tela parecer uma só.",
        icon: RulerIcon,
      },
    ],
  },
  {
    id: "componentes",
    title: "Componentes",
    pages: [
      {
        slug: "botoes",
        title: "Botões",
        lead: "Com o relevo do app, que afunda ao clicar. Cheio só na ação principal; o resto branco ou só texto.",
        icon: MousePointerClickIcon,
      },
      {
        slug: "campos",
        title: "Campos",
        lead: "O rótulo em cima, a ajuda embaixo; o erro diz o que fazer e fica no campo que errou.",
        icon: FormInputIcon,
      },
      {
        slug: "selecao",
        title: "Seleção",
        lead: "Caixa para várias escolhas, bolinha para uma, chave para ligar e desligar na hora.",
        icon: SquareCheckIcon,
      },
      {
        slug: "pilulas-e-avisos",
        title: "Pílulas e avisos",
        lead: "O estado sempre escrito; a cor só reforça. O risco usa as cinco cores do Manchester.",
        icon: BellIcon,
      },
      {
        slug: "cartoes",
        title: "Cartões",
        lead: "Um cartão agrupa o que se lê junto. Borda fina e sombra quase nula; o rodapé fica para as ações.",
        icon: PanelsTopLeftIcon,
      },
      {
        slug: "sobreposicoes",
        title: "Sobreposições",
        lead: "Janela para uma tarefa curta, confirmação só para o que não volta atrás, painel lateral para detalhes.",
        icon: LayersIcon,
      },
      {
        slug: "navegacao-e-filtros",
        title: "Navegação e filtros",
        lead: "Abas trocam de assunto; o segmentado troca a visão do mesmo dado. A busca vem antes dos filtros.",
        icon: CompassIcon,
      },
      {
        slug: "tabela-e-estado-vazio",
        title: "Tabela e estado vazio",
        lead: "Cabeçalho discreto, linhas de 40 px, números alinhados. Sem dado, a tela diz por quê e o que fazer.",
        icon: TableIcon,
      },
    ],
  },
  {
    id: "padroes",
    title: "Padrões",
    pages: [
      {
        slug: "casca-e-cabecalho",
        title: "Casca e cabeçalho",
        lead: "O menu lateral fixo, o conteúdo ao lado e, no topo de cada tela, o nome, para que ela serve e as ações.",
        icon: PanelLeftIcon,
      },
      {
        slug: "numeros-e-graficos",
        title: "Números e gráficos",
        lead: "O número grande com a variação, uma série por gráfico na cor da marca e o número exato sempre ao alcance.",
        icon: ChartLineIcon,
      },
      {
        slug: "formulario-e-lista",
        title: "Formulário e lista",
        lead: "Um campo por linha, o erro no campo que errou; na lista, o escolhido em azul claro.",
        icon: ListChecksIcon,
      },
      {
        slug: "pecas-do-dominio",
        title: "Peças do domínio",
        lead: "O que é só do Fila Saúde, montado sobre o kit: a cor do risco, a sala, o QR de entrada, o Dr. Lino e a TV.",
        icon: HeartPulseIcon,
      },
    ],
  },
];

export const PAGES = GROUPS.flatMap((g) => g.pages.map((p) => ({ ...p, group: g })));

export function findPage(slug: string) {
  const i = PAGES.findIndex((p) => p.slug === slug);
  return i < 0 ? null : { page: PAGES[i], prev: PAGES[i - 1] ?? null, next: PAGES[i + 1] ?? null };
}
