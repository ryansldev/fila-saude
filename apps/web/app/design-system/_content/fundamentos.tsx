import { contrast, WEB } from "@fila-saude/design";
import { Badge } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@fila-saude/ui/components/card";
import { Input } from "@fila-saude/ui/components/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@fila-saude/ui/components/input-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@fila-saude/ui/components/table";
import { PlusIcon, SearchIcon } from "lucide-react";
import { DocSection, Example } from "../_shell/doc";
import { Segmented, UnitSelect } from "./demos";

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

const SURFACES = [
  ["Equipe (painel)", "Densa e calma: muita informação, pouca cor. Ações onde o olho já está."],
  ["TV da sala de espera", "Lida a 3 m: números grandes, uma informação por vez, contraste máximo."],
  ["Site e docs", "Explica antes de vender: texto curto, exemplos reais, o caminho para começar."],
] as const;

export function Principios() {
  return (
    <>
      <DocSection title="Para quem é cada tela">
        <div className="grid gap-4 sm:grid-cols-3">
          {SURFACES.map(([title, text]) => (
            <Card key={title}>
              <CardHeader>
                <CardTitle className="text-base">{title}</CardTitle>
                <CardDescription className="text-base">{text}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </DocSection>
      <DocSection title="As regras">
        <ol className="grid gap-4 sm:grid-cols-2">
          {PRINCIPLES.map(([title, text], i) => (
            <li key={title}>
              <Card className="h-full">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2.5 text-base">
                    <Badge variant="outline" className="ds-num">
                      {i + 1}
                    </Badge>
                    {title}
                  </CardTitle>
                  <CardDescription className="text-base">{text}</CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ol>
      </DocSection>
    </>
  );
}

function Swatch({ name, value, on }: { name: string; value: string; on: string }) {
  return (
    <Card size="sm" className="gap-0 pt-0">
      <div className="h-16" style={{ background: value }} />
      <CardHeader className="pt-2.5">
        <CardTitle>{name}</CardTitle>
        <CardDescription className="ds-num flex justify-between text-xs">
          <span>{value}</span>
          <span>{contrast(value, on).toFixed(1)}:1</span>
        </CardDescription>
      </CardHeader>
    </Card>
  );
}

export function Cores() {
  return (
    <>
      <DocSection title="Neutros" lead="O contraste ao lado é contra o branco (a partir do 500) ou contra o texto.">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {Object.entries(WEB.neutral).map(([k, v]) => (
            <Swatch key={k} name={`neutral-${k}`} value={v} on={Number(k) >= 500 ? "#ffffff" : WEB.neutral[900]} />
          ))}
        </div>
      </DocSection>
      <DocSection title="Marca" lead="O azul é a ação principal, o link e o foco. Não decora.">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {Object.entries(WEB.brand).map(([k, v]) => (
            <Swatch key={k} name={`brand-${k}`} value={v} on={Number(k) >= 500 ? "#ffffff" : WEB.neutral[900]} />
          ))}
        </div>
      </DocSection>
      <DocSection title="Estados" lead="Fundo suave com texto escuro da mesma cor; a cor cheia só em botão.">
        <div className="grid gap-3 sm:grid-cols-4">
          {(["success", "warning", "danger", "info"] as const).map((s) => (
            <div
              key={s}
              className="rounded-lg border p-4"
              style={{ background: WEB[s].bg, borderColor: WEB[s].border }}
            >
              <div className="font-semibold" style={{ color: WEB[s].ink }}>
                {s}
              </div>
              <div className="ds-num mt-1 text-sm" style={{ color: WEB[s].ink }}>
                texto {contrast(WEB[s].ink, WEB[s].bg).toFixed(1)}:1
              </div>
            </div>
          ))}
        </div>
      </DocSection>
      <DocSection title="Risco (Manchester)" lead="As cinco cores do protocolo, sempre com a palavra.">
        <div className="grid gap-3 sm:grid-cols-5">
          {Object.entries(WEB.risk).map(([k, r]) => (
            <div key={k} className="rounded-lg p-4" style={{ background: r.solid, color: r.text }}>
              <div className="font-semibold">{k}</div>
              <div className="ds-num mt-1 text-sm">{contrast(r.text, r.solid).toFixed(1)}:1</div>
            </div>
          ))}
        </div>
      </DocSection>
    </>
  );
}

export function Tipografia() {
  return (
    <DocSection title="Escala" lead="Tamanho e altura da linha em px. O corpo é o base (14/20).">
      <Card className="gap-0 py-0">
        {Object.entries(WEB.text)
          .reverse()
          .map(([k, [size, line]]) => (
            <div key={k} className="flex items-baseline gap-6 border-b border-border px-5 py-4 last:border-b-0">
              <span className="ds-num w-28 shrink-0 text-sm text-neutral-600">
                {k} · {size}/{line}
              </span>
              <span className="truncate" style={{ fontSize: size, lineHeight: `${line}px` }}>
                A espera média foi de 17 min
              </span>
            </div>
          ))}
      </Card>
    </DocSection>
  );
}

const SIZES = [
  ["Controle", "36 px", "Botão, campo, lista de escolha, abas, segmentado, busca"],
  ["Controle compacto", "32 px", "Barras de ferramentas e tabelas densas"],
  ["Controle grande", "44 px", "A ação única de uma tela (login, chamar na estação)"],
  ["Linha de tabela", "40 px", "Texto de 14 px com 10 px em cima e embaixo"],
] as const;

const RADII = [
  ["6 px", "Pílula, botão só de ícone pequeno, item de menu", "rounded-sm"],
  ["8 px", "Todo controle: botão, campo, abas, segmentado", "rounded-md"],
  ["10 px", "Toda superfície: cartão, aviso, janela, menu, tabela", "rounded-lg"],
] as const;

export function Medidas() {
  return (
    <>
      <DocSection
        title="Mesma altura na mesma linha"
        lead="Tudo o que é controle tem 36 px, o mesmo canto de 8 px e a mesma borda. Lado a lado, as bordas se alinham."
      >
        <Example code={`<InputGroup /> <UnitSelect /> <Segmented /> <Button variant="secondary" /> <Button />`}>
          <InputGroup className="w-32">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput placeholder="Buscar" aria-label="Buscar" />
          </InputGroup>
          <UnitSelect className="w-44" />
          <Segmented />
          <Button variant="secondary" size="icon" icon={PlusIcon} aria-label="Adicionar" />
          <Button>Chamar próximo</Button>
        </Example>
      </DocSection>
      <DocSection title="Alturas">
        <Rules head={["Peça", "Altura", "Onde"]} rows={SIZES} />
      </DocSection>
      <DocSection title="Cantos">
        <Rules head={["Canto", "Onde", "Classe"]} rows={RADII} />
      </DocSection>
      <DocSection
        title="Bordas e sombra"
        lead="Controle: borda neutral-500 (3:1 contra o branco, o fundo e o rodapé) e sombra xs. Superfície: borda neutral-200 e sombra xs; o que flutua (menu, janela) leva sombra md ou lg."
      >
        <Example>
          <Input placeholder="controle" aria-label="Controle" className="w-36" />
          <Card className="h-20 w-40 items-center justify-center">superfície</Card>
          <Card className="h-20 w-40 items-center justify-center bg-popover shadow-lg">flutua</Card>
          <Badge variant="neutral">pílula</Badge>
        </Example>
      </DocSection>
    </>
  );
}

function Rules({ head, rows }: { head: readonly string[]; rows: readonly (readonly string[])[] }) {
  return (
    <Card className="gap-0 py-0">
      <Table>
        <TableHeader>
          <TableRow>
            {head.map((h) => (
              <TableHead key={h}>{h}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r[0]}>
              {r.map((c, i) => (
                <TableCell key={c} className={i === 0 ? "font-medium" : "text-neutral-600 whitespace-normal"}>
                  {c}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
