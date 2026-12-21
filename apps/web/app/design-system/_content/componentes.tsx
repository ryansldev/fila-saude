"use client";

import { Alert, AlertDescription, AlertTitle } from "@fila-saude/ui/components/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@fila-saude/ui/components/alert-dialog";
import { Badge, StatusDot } from "@fila-saude/ui/components/badge";
import { DrLino } from "@fila-saude/ui/components/brand";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@fila-saude/ui/components/breadcrumb";
import { Button } from "@fila-saude/ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardGroup,
  CardHeader,
  CardTitle,
} from "@fila-saude/ui/components/card";
import { Columns } from "@fila-saude/ui/components/chart";
import { Checkbox } from "@fila-saude/ui/components/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@fila-saude/ui/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@fila-saude/ui/components/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@fila-saude/ui/components/empty";
import { Field, FieldDescription, FieldError, FieldLabel } from "@fila-saude/ui/components/field";
import { Input } from "@fila-saude/ui/components/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@fila-saude/ui/components/input-group";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@fila-saude/ui/components/item";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@fila-saude/ui/components/pagination";
import { RadioGroup, RadioGroupItem } from "@fila-saude/ui/components/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@fila-saude/ui/components/select";
import { Separator } from "@fila-saude/ui/components/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@fila-saude/ui/components/sheet";
import { Step, Steps } from "@fila-saude/ui/components/steps";
import { Switch } from "@fila-saude/ui/components/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@fila-saude/ui/components/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@fila-saude/ui/components/tabs";
import { Textarea } from "@fila-saude/ui/components/textarea";
import { Ticket, TicketText } from "@fila-saude/ui/components/ticket";
import { Tooltip, TooltipContent, TooltipTrigger } from "@fila-saude/ui/components/tooltip";
import {
  CircleAlertIcon,
  CircleCheckIcon,
  EllipsisIcon,
  InfoIcon,
  PhoneIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  Trash2Icon,
  TriangleAlertIcon,
} from "lucide-react";
import { DocSection, Example } from "../_shell/doc";
import { DatePicker, Segmented, ToastDemo, UnitSelect } from "./demos";

export function Botoes() {
  return (
    <>
      <DocSection
        title="Variações"
        lead="Principal, secundário e texto; verde e vermelho só para confirmar e encerrar."
      >
        <Example
          code={`<Button icon={PhoneIcon}>Chamar próximo</Button>\n<Button variant="secondary">Chamar de novo</Button>\n<Button variant="text">Ver histórico</Button>`}
        >
          <Button icon={PhoneIcon}>Chamar próximo</Button>
          <Button variant="secondary" icon={RotateCcwIcon}>
            Chamar de novo
          </Button>
          <Button variant="text">Ver histórico</Button>
        </Example>
        <Example
          code={`<Button variant="success">Marcar presente</Button>\n<Button variant="danger">Encerrar fila</Button>\n<Button variant="outlineDanger" icon={Trash2Icon}>Remover</Button>\n<Button variant="dangerText">Não veio</Button>`}
        >
          <Button variant="success">Marcar presente</Button>
          <Button variant="danger">Encerrar fila</Button>
          <Button variant="outlineDanger" icon={Trash2Icon}>
            Remover
          </Button>
          <Button variant="dangerText">Não veio</Button>
        </Example>
      </DocSection>
      <DocSection
        title="Tamanhos"
        lead="Grande (44), padrão (36) e compacto (32); só ícone com o rótulo em aria-label."
      >
        <Example
          code={`<Button size="large">Grande</Button>\n<Button size="compact">Compacto</Button>\n<Button size="icon" variant="secondary" icon={PlusIcon} aria-label="Adicionar" />`}
        >
          <Button size="large">Grande</Button>
          <Button>Padrão</Button>
          <Button size="compact">Compacto</Button>
          <Button size="icon" variant="secondary" icon={PlusIcon} aria-label="Adicionar" />
          <Button size="iconCompact" variant="secondary" icon={PlusIcon} aria-label="Adicionar" />
        </Example>
      </DocSection>
      <DocSection title="Estados" lead="Carregando avisa o leitor de tela e não aceita clique; desabilitado esmaece.">
        <Example code={`<Button loading>Salvar</Button>\n<Button disabled>Salvar</Button>`}>
          <Button loading>Salvar</Button>
          <Button disabled>Salvar</Button>
          <Button variant="secondary" disabled>
            Cancelar
          </Button>
        </Example>
      </DocSection>
    </>
  );
}

const QUEUES = [
  { value: "acolhimento", label: "Acolhimento" },
  { value: "vacina", label: "Vacina" },
  { value: "odontologia", label: "Odontologia" },
];

export function Campos() {
  return (
    <>
      <DocSection title="Texto e lista" lead="Rótulo em cima, ajuda embaixo em cinza.">
        <Example
          className="justify-stretch"
          code={`<Field>\n  <FieldLabel htmlFor="nome">Nome da fila</FieldLabel>\n  <Input id="nome" />\n  <FieldDescription>Aparece no app e na TV.</FieldDescription>\n</Field>`}
        >
          <div className="grid w-full max-w-xl gap-6 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="ds-nome">Nome da fila</FieldLabel>
              <Input id="ds-nome" defaultValue="Acolhimento" />
              <FieldDescription>Aparece no app e na TV.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="ds-fila">Fila</FieldLabel>
              <Select items={QUEUES} defaultValue="acolhimento">
                <SelectTrigger id="ds-fila" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {QUEUES.map((q) => (
                    <SelectItem key={q.value} value={q.value}>
                      {q.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="ds-obs">Observação</FieldLabel>
              <Textarea id="ds-obs" placeholder="Ex.: trazer o cartão do SUS" />
            </Field>
          </div>
        </Example>
      </DocSection>
      <DocSection title="Erro por campo" lead="O erro fica no campo que errou e diz o que fazer.">
        <Example
          code={`<Field data-invalid>\n  <FieldLabel htmlFor="vagas">Vagas por sessão</FieldLabel>\n  <Input id="vagas" aria-invalid />\n  <FieldError>Use pelo menos 1 vaga.</FieldError>\n</Field>`}
        >
          <Field data-invalid className="w-full max-w-xs">
            <FieldLabel htmlFor="ds-vagas">Vagas por sessão</FieldLabel>
            <Input id="ds-vagas" defaultValue="0" aria-invalid inputMode="numeric" />
            <FieldError>Use pelo menos 1 vaga.</FieldError>
          </Field>
        </Example>
      </DocSection>
      <DocSection title="Desabilitado" lead="Fundo cinza-claro e esmaecido, igual ao botão.">
        <Example code={`<Field data-disabled>\n  <Input disabled />\n</Field>`}>
          <Field data-disabled className="w-full max-w-xs">
            <FieldLabel htmlFor="ds-off">Unidade</FieldLabel>
            <Input id="ds-off" defaultValue="UBS Centro" disabled />
          </Field>
        </Example>
      </DocSection>
    </>
  );
}

export function Selecao() {
  return (
    <>
      <DocSection title="Caixa" lead="Para várias escolhas independentes.">
        <Example
          code={`<Field orientation="horizontal">\n  <Checkbox id="prioridade" />\n  <FieldLabel htmlFor="prioridade">Prioridade legal</FieldLabel>\n</Field>`}
        >
          <div className="flex flex-col gap-3">
            <Field orientation="horizontal">
              <Checkbox id="ds-c1" defaultChecked />
              <FieldLabel htmlFor="ds-c1">Prioridade legal</FieldLabel>
            </Field>
            <Field orientation="horizontal">
              <Checkbox id="ds-c2" />
              <FieldLabel htmlFor="ds-c2">Gestante</FieldLabel>
            </Field>
          </div>
        </Example>
      </DocSection>
      <DocSection title="Bolinha" lead="Para uma escolha entre poucas opções, todas à vista.">
        <Example
          code={`<RadioGroup defaultValue="manha" className="w-auto">\n  <Field orientation="horizontal">\n    <RadioGroupItem id="manha" value="manha" />\n    <FieldLabel htmlFor="manha">Manhã</FieldLabel>\n  </Field>\n</RadioGroup>`}
        >
          <RadioGroup defaultValue="manha" className="w-auto">
            <Field orientation="horizontal">
              <RadioGroupItem id="ds-r1" value="manha" />
              <FieldLabel htmlFor="ds-r1">Manhã</FieldLabel>
            </Field>
            <Field orientation="horizontal">
              <RadioGroupItem id="ds-r2" value="tarde" />
              <FieldLabel htmlFor="ds-r2">Tarde</FieldLabel>
            </Field>
          </RadioGroup>
        </Example>
      </DocSection>
      <DocSection title="Chave" lead="Liga e desliga na hora, sem botão de salvar.">
        <Example
          code={`<Field orientation="horizontal">\n  <Switch id="inscricoes" />\n  <FieldLabel htmlFor="inscricoes">Aceitar inscrições pelo app</FieldLabel>\n</Field>`}
        >
          <Field orientation="horizontal" className="w-auto">
            <Switch id="ds-s1" defaultChecked />
            <FieldLabel htmlFor="ds-s1">Aceitar inscrições pelo app</FieldLabel>
          </Field>
        </Example>
      </DocSection>
    </>
  );
}

export function PilulasEAvisos() {
  return (
    <>
      <DocSection title="Pílulas de estado">
        <Example code={`<Badge variant="success">chamando</Badge>`}>
          <Badge>aguardando</Badge>
          <Badge variant="outline">agendado</Badge>
          <Badge variant="info">na unidade</Badge>
          <Badge variant="success">chamando</Badge>
          <Badge variant="warning">sem sala chamando</Badge>
          <Badge variant="danger">saiu da fila</Badge>
        </Example>
      </DocSection>
      <DocSection
        title="Senha e ponto de estado"
        lead="A senha em algarismos de largura fixa; o ponto só onde a palavra já está ao lado."
      >
        <Example code={`<Ticket>C-012</Ticket>\n<StatusDot tone="success" role="img" aria-label="sessão aberta" />`}>
          <Ticket>C-012</Ticket>
          <Ticket size="lg">T-001</Ticket>
          <span className="inline-flex items-center gap-2 text-sm text-neutral-700">
            <StatusDot tone="success" aria-hidden />
            sessão aberta
          </span>
        </Example>
      </DocSection>
      <DocSection title="Passos" lead="Como funciona, em ordem. O aviso final usa o tom de atenção.">
        <Example
          className="justify-start"
          code={`<Steps>\n  <Step mark={1}>…</Step>\n  <Step mark="!" tone="warning">…</Step>\n</Steps>`}
        >
          <Steps>
            <Step mark={1}>A pessoa aponta a câmera para o código.</Step>
            <Step mark={2}>O app confirma a presença na fila.</Step>
            <Step mark="!" tone="warning">
              Sem celular: a recepção marca a presença.
            </Step>
          </Steps>
        </Example>
      </DocSection>
      <DocSection title="Colunas" lead="Comparar poucas faixas lado a lado; a coluna que a frase destaca vem cheia.">
        <Example code={`<Columns items={[{ label: "60+", value: "31%", share: 1, strong: true }]} />`}>
          <Columns
            className="w-72"
            items={[
              { label: "0-17", value: "12%", share: 0.39 },
              { label: "18-39", value: "26%", share: 0.84 },
              { label: "40-59", value: "31%", share: 1 },
              { label: "60+", value: "31%", share: 1, strong: true },
            ]}
          />
        </Example>
      </DocSection>
      <DocSection title="Pílulas de risco">
        <Example code={`<Badge variant="risk-yellow">urgente</Badge>`}>
          <Badge variant="risk-red">emergência</Badge>
          <Badge variant="risk-orange">muito urgente</Badge>
          <Badge variant="risk-yellow">urgente</Badge>
          <Badge variant="risk-green">pouco urgente</Badge>
          <Badge variant="risk-blue">não urgente</Badge>
        </Example>
      </DocSection>
      <DocSection title="Avisos" lead="Título curto com o fato; a descrição diz o que acontece agora.">
        <Example
          className="justify-stretch"
          code={`<Alert variant="warning">\n  <TriangleAlertIcon />\n  <AlertTitle>…</AlertTitle>\n  <AlertDescription>…</AlertDescription>\n</Alert>`}
        >
          <div className="grid w-full gap-3">
            <Alert variant="info">
              <InfoIcon />
              <AlertTitle>A sessão abre às 7h</AlertTitle>
              <AlertDescription>Quem se inscreveu pelo app recebe o aviso para sair de casa.</AlertDescription>
            </Alert>
            <Alert variant="success">
              <CircleCheckIcon />
              <AlertTitle>Fila salva</AlertTitle>
              <AlertDescription>As mudanças valem a partir da próxima sessão.</AlertDescription>
            </Alert>
            <Alert variant="warning">
              <TriangleAlertIcon />
              <AlertTitle>Sem internet há 3 minutos</AlertTitle>
              <AlertDescription>As chamadas seguem pela recepção; o app avisa quando voltar.</AlertDescription>
            </Alert>
            <Alert variant="danger">
              <CircleAlertIcon />
              <AlertTitle>Não deu para encerrar a fila</AlertTitle>
              <AlertDescription>Ainda há 2 pessoas chamadas. Finalize ou marque falta antes.</AlertDescription>
            </Alert>
          </div>
        </Example>
      </DocSection>
    </>
  );
}

export function Cartoes() {
  return (
    <>
      <DocSection
        title="Cartão com rodapé"
        lead="Junta o que é de um assunto só (aqui, uma fila) e as ações sobre ele. Um número solto não pede cartão."
      >
        <Example
          code={`<Card>\n  <CardHeader>\n    <CardTitle>…</CardTitle>\n    <CardDescription>…</CardDescription>\n    <CardAction><Badge variant="success">aberta</Badge></CardAction>\n  </CardHeader>\n  <CardContent>…</CardContent>\n  <CardFooter>…</CardFooter>\n</Card>`}
        >
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Acolhimento</CardTitle>
              <CardDescription>Sessão da manhã, sala 2</CardDescription>
              <CardAction>
                <Badge variant="success">aberta</Badge>
              </CardAction>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <dl className="grid grid-cols-3 divide-x divide-border rounded-md border border-border">
                {[
                  ["Na fila", "12", ""],
                  ["Espera média", "17", "min"],
                  ["Atendidos", "31", ""],
                ].map(([label, value, unit]) => (
                  <div key={label} className="flex flex-col gap-1 px-3 py-2.5">
                    <dt className="text-sm text-neutral-600">{label}</dt>
                    <dd className="ds-num text-xl font-semibold tracking-tight">
                      {value}
                      {unit ? <span className="ml-1 text-sm font-medium text-neutral-600">{unit}</span> : null}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-col gap-1">
                <div className="text-sm font-medium text-neutral-600">Próximos a chamar</div>
                <ItemGroup className="gap-0">
                  {ROWS.map((r) => (
                    <Item
                      key={r.ticket}
                      size="xs"
                      className="rounded-none border-x-0 border-t-0 border-b-border px-0 py-2.5 last:border-b-0"
                    >
                      <ItemMedia>
                        <Badge variant="outline" className="ds-num w-16 justify-center">
                          <TicketText>{r.ticket}</TicketText>
                        </Badge>
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle className="text-base">{r.name}</ItemTitle>
                        <ItemDescription>Na fila há {r.wait}</ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        <Badge variant={r.risk}>{r.riskLabel}</Badge>
                      </ItemActions>
                    </Item>
                  ))}
                </ItemGroup>
              </div>
            </CardContent>
            <CardFooter className="justify-end gap-2">
              <Button variant="secondary">Ver a fila inteira</Button>
              <Button icon={PhoneIcon}>Chamar próximo</Button>
            </CardFooter>
          </Card>
        </Example>
      </DocSection>
      <DocSection
        title="Painéis numa moldura só"
        lead="Assuntos vizinhos de um mesmo grupo (nos Indicadores, a procura por serviço e a antecedência) ficam lado a lado, separados por uma linha, em vez de um cartão para cada."
      >
        <Example
          code={`<CardGroup className="lg:grid-cols-2">\n  <section className="px-5 py-4">…</section>\n  <section className="px-5 py-4">…</section>\n</CardGroup>`}
        >
          <CardGroup className="w-full sm:grid-cols-2">
            {[
              ["Procura por serviço", "Acolhimento leva 72% das pessoas."],
              ["Com quanto tempo se inscrevem", "54% se inscrevem no próprio dia."],
            ].map(([title, text]) => (
              <section key={title} className="px-5 py-4">
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-0.5 text-sm text-muted-foreground">{text}</p>
              </section>
            ))}
          </CardGroup>
        </Example>
      </DocSection>
    </>
  );
}

export function Sobreposicoes() {
  return (
    <>
      <DocSection title="Janela" lead="Uma tarefa curta sem sair da tela.">
        <Example
          code={`<Dialog>\n  <DialogTrigger render={<Button variant="secondary" />}>Editar fila</DialogTrigger>\n  <DialogContent>…</DialogContent>\n</Dialog>`}
        >
          <Dialog>
            <DialogTrigger render={<Button variant="secondary" />}>Editar fila</DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Editar fila</DialogTitle>
                <DialogDescription>As mudanças valem a partir da próxima sessão.</DialogDescription>
              </DialogHeader>
              <Field>
                <FieldLabel htmlFor="ds-dlg-nome">Nome da fila</FieldLabel>
                <Input id="ds-dlg-nome" defaultValue="Acolhimento" />
              </Field>
              <DialogFooter>
                <DialogClose render={<Button variant="secondary" />}>Cancelar</DialogClose>
                <DialogClose render={<Button />}>Salvar</DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Example>
      </DocSection>
      <DocSection title="Confirmação" lead="Só para o que não volta atrás. O botão repete o verbo.">
        <Example
          code={`<AlertDialog>\n  <AlertDialogTrigger render={<Button variant="outlineDanger" />}>Encerrar fila</AlertDialogTrigger>\n  <AlertDialogContent>…</AlertDialogContent>\n</AlertDialog>`}
        >
          <AlertDialog>
            <AlertDialogTrigger render={<Button variant="outlineDanger" />}>Encerrar fila</AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Encerrar a fila de hoje?</AlertDialogTitle>
                <AlertDialogDescription>
                  As 4 pessoas que ainda esperam recebem o aviso de que a fila fechou. Não dá para desfazer.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Voltar</AlertDialogCancel>
                <AlertDialogAction variant="danger">Encerrar fila</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </Example>
      </DocSection>
      <DocSection title="Painel lateral" lead="Detalhes de um item sem perder a lista.">
        <Example
          code={`<Sheet>\n  <SheetTrigger render={<Button variant="secondary" />}>Ver detalhes</SheetTrigger>\n  <SheetContent>…</SheetContent>\n</Sheet>`}
        >
          <Sheet>
            <SheetTrigger render={<Button variant="secondary" />}>Ver detalhes</SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Ana Souza</SheetTitle>
                <SheetDescription>Senha A-014 · Acolhimento</SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-3 px-4 text-base">
                <Badge variant="risk-yellow" className="w-fit">
                  urgente
                </Badge>
                <p className="text-neutral-600">Na fila há 17 minutos. Avisada pelo app às 8h02.</p>
              </div>
            </SheetContent>
          </Sheet>
        </Example>
      </DocSection>
      <DocSection
        title="Menu, data e dica"
        lead="O menu guarda as ações raras; a dica explica um termo, nunca uma ação."
      >
        <Example code={`<DropdownMenu>…</DropdownMenu>\n<DatePicker />\n<Tooltip>…</Tooltip>`}>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="secondary" size="icon" icon={EllipsisIcon} aria-label="Mais ações" />}
            />
            <DropdownMenuContent className="w-48">
              <DropdownMenuItem>Editar fila</DropdownMenuItem>
              <DropdownMenuItem>Duplicar</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">Encerrar fila</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <DatePicker />
          <Tooltip>
            <TooltipTrigger render={<Button variant="text" />}>Espera média</TooltipTrigger>
            <TooltipContent>Da entrada na fila até a chamada, nas últimas 2 horas.</TooltipContent>
          </Tooltip>
        </Example>
      </DocSection>
      <DocSection title="Aviso rápido" lead="Confirma o que acabou de acontecer e some sozinho.">
        <Example code={`toast.success("Fila salva")`}>
          <ToastDemo />
        </Example>
      </DocSection>
    </>
  );
}

export function Navegacao() {
  return (
    <>
      <DocSection
        title="Abas"
        lead="Trocam de assunto dentro da mesma tela. O topo destas páginas usa as mesmas, com um link em cada."
      >
        <Example
          code={`<Tabs defaultValue="fila">\n  <TabsList>\n    <TabsTrigger value="fila">Fila</TabsTrigger>\n  </TabsList>\n</Tabs>`}
        >
          <Tabs defaultValue="fila" className="items-center">
            <TabsList>
              <TabsTrigger value="fila">Fila</TabsTrigger>
              <TabsTrigger value="chamados">Chamados</TabsTrigger>
              <TabsTrigger value="atendidos">Atendidos</TabsTrigger>
            </TabsList>
            <TabsContent value="fila" className="pt-2 text-neutral-600">
              12 pessoas esperando.
            </TabsContent>
            <TabsContent value="chamados" className="pt-2 text-neutral-600">
              2 pessoas chamadas.
            </TabsContent>
            <TabsContent value="atendidos" className="pt-2 text-neutral-600">
              31 atendidos hoje.
            </TabsContent>
          </Tabs>
        </Example>
      </DocSection>
      <DocSection title="Trilha" lead="Mostra onde a página está; o último passo é a página atual, sem link.">
        <Example
          code={`<Breadcrumb>\n  <BreadcrumbList>\n    <BreadcrumbItem>\n      <BreadcrumbLink href="/unidades">Unidades</BreadcrumbLink>\n    </BreadcrumbItem>\n    <BreadcrumbSeparator />\n    <BreadcrumbItem>\n      <BreadcrumbPage>UBS Centro</BreadcrumbPage>\n    </BreadcrumbItem>\n  </BreadcrumbList>\n</Breadcrumb>`}
        >
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="#trilha">Unidades</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="#trilha">UBS Centro</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Acolhimento</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </Example>
      </DocSection>
      <DocSection title="Barra de filtros" lead="Busca primeiro, depois unidade e período. Tudo na mesma altura.">
        <Example
          code={`<InputGroup>…</InputGroup>\n<UnitSelect />\n<ToggleGroup variant="segmented" defaultValue={["hoje"]}>\n  <ToggleGroupItem value="hoje">Hoje</ToggleGroupItem>\n</ToggleGroup>`}
        >
          <InputGroup className="w-60">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput placeholder="Buscar por nome ou senha" aria-label="Buscar" />
          </InputGroup>
          <UnitSelect />
          <Segmented />
        </Example>
      </DocSection>
    </>
  );
}

const ROWS = [
  {
    ticket: "A-014",
    name: "Ana Souza",
    queue: "Acolhimento",
    risk: "risk-yellow",
    riskLabel: "urgente",
    wait: "17 min",
  },
  {
    ticket: "A-015",
    name: "João Pereira",
    queue: "Acolhimento",
    risk: "risk-green",
    riskLabel: "pouco urgente",
    wait: "12 min",
  },
  { ticket: "V-003", name: "Maria Lima", queue: "Vacina", risk: "risk-blue", riskLabel: "não urgente", wait: "8 min" },
] as const;

export function Tabela() {
  return (
    <>
      <DocSection title="Tabela com paginação">
        <Example
          className="flex-col items-stretch"
          code={`<Card className="gap-0 py-0">\n  <Table>…</Table>\n  <CardFooter className="justify-between">\n    <div>Linhas por página <Select>…</Select> · Página 1 de 25</div>\n    <Pagination>\n      <PaginationContent>\n        <PaginationItem><PaginationPrevious href="…" disabled /></PaginationItem>\n        <PaginationItem><PaginationLink href="…" isActive>1</PaginationLink></PaginationItem>\n        <PaginationItem><PaginationLink href="…">2</PaginationLink></PaginationItem>\n        <PaginationItem><PaginationEllipsis /></PaginationItem>\n        <PaginationItem><PaginationLink href="…">25</PaginationLink></PaginationItem>\n        <PaginationItem><PaginationNext href="…" /></PaginationItem>\n      </PaginationContent>\n    </Pagination>\n  </CardFooter>\n</Card>`}
        >
          <Card className="gap-0 py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Senha</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Fila</TableHead>
                  <TableHead>Risco</TableHead>
                  <TableHead className="text-right">Espera</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ROWS.map((r) => (
                  <TableRow key={r.ticket}>
                    <TableCell className="ds-num font-medium">
                      <TicketText>{r.ticket}</TicketText>
                    </TableCell>
                    <TableCell>{r.name}</TableCell>
                    <TableCell className="text-neutral-600">{r.queue}</TableCell>
                    <TableCell>
                      <Badge variant={r.risk}>{r.riskLabel}</Badge>
                    </TableCell>
                    <TableCell className="ds-num text-right">{r.wait}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <CardFooter className="flex-wrap justify-between gap-3 py-2.5">
              <div className="flex items-center gap-3 text-sm text-neutral-600">
                <span className="flex items-center gap-2">
                  <span id="ds-por-pagina">Linhas por página</span>
                  <Select defaultValue="10">
                    <SelectTrigger size="sm" aria-labelledby="ds-por-pagina" className="ds-num">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                    </SelectContent>
                  </Select>
                </span>
                <Separator orientation="vertical" className="h-4" />
                <span className="ds-num">Página 1 de 25</span>
              </div>
              <Pagination>
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious href="#tabela-com-paginacao" disabled />
                  </PaginationItem>
                  <PaginationItem>
                    <PaginationLink href="#tabela-com-paginacao" isActive>
                      1
                    </PaginationLink>
                  </PaginationItem>
                  <PaginationItem>
                    <PaginationLink href="#tabela-com-paginacao">2</PaginationLink>
                  </PaginationItem>
                  <PaginationItem>
                    <PaginationEllipsis />
                  </PaginationItem>
                  <PaginationItem>
                    <PaginationLink href="#tabela-com-paginacao">25</PaginationLink>
                  </PaginationItem>
                  <PaginationItem>
                    <PaginationNext href="#tabela-com-paginacao" />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </CardFooter>
          </Card>
        </Example>
      </DocSection>
      <DocSection title="Estado vazio" lead="Diz por que está vazio e o que acontece a seguir.">
        <Example
          className="items-stretch"
          code={`<Empty>\n  <EmptyHeader>\n    <DrLino className="w-20" />\n    <EmptyTitle>…</EmptyTitle>\n    <EmptyDescription>…</EmptyDescription>\n  </EmptyHeader>\n</Empty>`}
        >
          <Empty className="bg-card">
            <EmptyHeader>
              <DrLino className="mb-2 w-20" />
              <EmptyTitle>Ninguém na fila agora</EmptyTitle>
              <EmptyDescription>Quem se inscrever pelo app ou pela recepção aparece aqui na hora.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </Example>
      </DocSection>
    </>
  );
}
