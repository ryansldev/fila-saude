import { contrast, WEB } from "@fila-saude/design";
import { Button } from "@fila-saude/ui/components/button";
import { PhoneIcon, PlusIcon, RotateCcwIcon, Trash2Icon } from "lucide-react";
import { CompositeSections } from "./composites";
import { FormSections } from "./forms";
import { Example, Section } from "./showcase";

const SECTIONS = [
  ["principios", "Princípios"],
  ["cores", "Cores"],
  ["tipografia", "Tipografia"],
  ["botoes", "Botões"],
  ["campos", "Campos"],
  ["selecao", "Seleção"],
  ["estados", "Pílulas e avisos"],
  ["cartoes", "Cartões"],
  ["sobreposicoes", "Sobreposições"],
  ["navegacao", "Navegação e filtros"],
  ["tabela", "Tabela e estado vazio"],
] as const;

const PRINCIPLES = [
  [
    "O dado na frente, a ferramenta some.",
    "Bordas de 1 px, sombra quase nula, cantos de 8 a 10 px. Cor forte só onde pede ação ou estado.",
  ],
  ["Um botão principal por área.", "O azul cheio é a ação principal; o resto é secundário (borda) ou texto."],
  ["Estado nunca só pela cor.", "Todo estado tem palavra; as cinco cores do risco também diferem em claridade."],
  ["Contraste AA sempre.", "4,5 em texto, 3 em ícone e borda de controle, conferido em teste. Foco sempre visível."],
  ["Inter na interface, Nunito na marca.", "Números com algarismos de mesma largura; a Nunito só no nome fila saúde."],
  ["Movimento curto e com motivo.", "Só opacidade e transform; com movimento reduzido, só o fade."],
] as const;

function Swatch({ name, value, on = "#ffffff" }: { name: string; value: string; on?: string }) {
  const ratio = contrast(value, on === value ? "#ffffff" : on);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="h-14 rounded-md border border-border" style={{ background: value }} />
      <div className="text-sm font-medium">{name}</div>
      <div className="ds-num text-xs text-muted-foreground">
        {value} · {ratio.toFixed(1)}:1
      </div>
    </div>
  );
}

/** A vitrine do design system da web (AD-103), montada com os componentes reais do `@fila-saude/ui`. */
export default function DesignSystemPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-wrap gap-12 px-6 py-12">
      <nav aria-label="Seções" className="flex w-44 flex-col gap-1 text-sm">
        <div className="mb-4 font-brand text-xl font-black text-foreground">fila saúde</div>
        {SECTIONS.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            className="rounded-md px-2 py-1.5 text-neutral-700 hover:bg-muted hover:text-foreground"
          >
            {label}
          </a>
        ))}
      </nav>
      <main className="min-w-0 flex-[999_1_560px]">
        <h1 className="text-3xl font-semibold tracking-tight">Design system</h1>
        <p className="mt-2 mb-12 max-w-2xl text-lg text-muted-foreground">
          Os princípios, os tokens e os componentes do painel, da TV e do site. Tudo aqui é o componente real do pacote
          <code className="mx-1 rounded bg-muted px-1.5 py-0.5 text-sm">@fila-saude/ui</code>.
        </p>

        <Section id="principios" title="Princípios" lead="O que vale antes de qualquer componente.">
          <div className="grid gap-4 sm:grid-cols-2">
            {PRINCIPLES.map(([title, text]) => (
              <div key={title} className="rounded-lg border border-border bg-card p-4 shadow-xs">
                <div className="font-medium">{title}</div>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section
          id="cores"
          title="Cores"
          lead="O contraste ao lado de cada cor é contra o branco (ou contra o texto que vai sobre ela)."
        >
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-6">
            {Object.entries(WEB.neutral).map(([k, v]) => (
              <Swatch key={k} name={`neutral-${k}`} value={v} on={Number(k) >= 500 ? "#ffffff" : WEB.neutral[900]} />
            ))}
          </div>
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-6">
            {Object.entries(WEB.brand).map(([k, v]) => (
              <Swatch key={k} name={`brand-${k}`} value={v} on={Number(k) >= 500 ? "#ffffff" : WEB.neutral[900]} />
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-4">
            {(["success", "warning", "danger", "info"] as const).map((s) => (
              <div
                key={s}
                className="rounded-md border p-3"
                style={{ background: WEB[s].bg, borderColor: WEB[s].border }}
              >
                <div className="font-medium" style={{ color: WEB[s].ink }}>
                  {s}
                </div>
                <div className="ds-num text-xs" style={{ color: WEB[s].ink }}>
                  texto {contrast(WEB[s].ink, WEB[s].bg).toFixed(1)}:1
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(WEB.risk).map(([k, r]) => (
              <span
                key={k}
                className="rounded-md px-2.5 py-1 text-sm font-medium"
                style={{ background: r.solid, color: r.text }}
              >
                risco {k} · {contrast(r.text, r.solid).toFixed(1)}:1
              </span>
            ))}
          </div>
        </Section>

        <Section
          id="tipografia"
          title="Tipografia"
          lead="Inter em toda a interface; corpo de 14 px. Números com algarismos de mesma largura (ds-num)."
        >
          <div className="flex flex-col gap-3">
            {Object.entries(WEB.text)
              .reverse()
              .map(([k, [size, line]]) => (
                <div key={k} className="flex items-baseline gap-6">
                  <span className="ds-num w-24 shrink-0 text-xs text-muted-foreground">
                    {k} · {size}/{line}
                  </span>
                  <span style={{ fontSize: size, lineHeight: `${line}px` }}>A espera média foi de 17 min</span>
                </div>
              ))}
          </div>
        </Section>

        <Section
          id="botoes"
          title="Botões"
          lead="Cheio só na ação principal; o resto com borda fina ou só texto. Um botão principal por área."
        >
          <Example
            title="Variações"
            code={`<Button>Chamar próximo</Button>\n<Button variant="secondary">Chamar de novo</Button>\n<Button variant="text">Ver histórico</Button>`}
          >
            <Button icon={PhoneIcon}>Chamar próximo</Button>
            <Button variant="secondary" icon={RotateCcwIcon}>
              Chamar de novo
            </Button>
            <Button variant="success">Marcar presente</Button>
            <Button variant="danger">Encerrar fila</Button>
            <Button variant="outlineDanger" icon={Trash2Icon}>
              Remover
            </Button>
            <Button variant="text">Ver histórico</Button>
            <Button variant="dangerText">Não veio</Button>
          </Example>
          <Example
            title="Tamanhos"
            code={`<Button size="compact">…</Button>\n<Button size="icon" icon={PlusIcon} aria-label="Adicionar" />`}
          >
            <Button size="large">Grande</Button>
            <Button>Padrão</Button>
            <Button size="compact">Compacto</Button>
            <Button size="icon" variant="secondary" icon={PlusIcon} aria-label="Adicionar" />
            <Button size="iconSmall" variant="text" icon={PlusIcon} aria-label="Adicionar" />
          </Example>
          <Example title="Estados" code={`<Button loading>Salvar</Button>\n<Button disabled>Salvar</Button>`}>
            <Button loading>Salvar</Button>
            <Button disabled>Salvar</Button>
            <Button variant="secondary" disabled>
              Cancelar
            </Button>
          </Example>
        </Section>
        <FormSections />
        <CompositeSections />
      </main>
    </div>
  );
}
