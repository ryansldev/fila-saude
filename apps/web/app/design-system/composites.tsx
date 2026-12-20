"use client";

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
import { Badge } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { Calendar } from "@fila-saude/ui/components/calendar";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@fila-saude/ui/components/card";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@fila-saude/ui/components/combobox";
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
import { Field, FieldLabel } from "@fila-saude/ui/components/field";
import { Input } from "@fila-saude/ui/components/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@fila-saude/ui/components/input-group";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@fila-saude/ui/components/pagination";
import { Popover, PopoverContent, PopoverTrigger } from "@fila-saude/ui/components/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@fila-saude/ui/components/sheet";
import { Toaster } from "@fila-saude/ui/components/sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@fila-saude/ui/components/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@fila-saude/ui/components/tabs";
import { ToggleGroup, ToggleGroupItem } from "@fila-saude/ui/components/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@fila-saude/ui/components/tooltip";
import { CalendarIcon, EllipsisIcon, SearchIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Example, Section } from "./showcase";

const UNITS = ["UBS Centro", "UBS Jardim das Flores", "Policlínica Norte", "UBS Vila Nova"];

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

function DatePicker() {
  const [date, setDate] = useState<Date | undefined>(new Date(2027, 0, 18));
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="secondary" icon={CalendarIcon} className="w-52 justify-start" />}>
        {date ? date.toLocaleDateString("pt-BR") : "Escolha a data"}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="single" selected={date} onSelect={setDate} defaultMonth={date} />
      </PopoverContent>
    </Popover>
  );
}

/** Cartões, sobreposições, navegação, tabela e estado vazio na vitrine. */
export function CompositeSections() {
  return (
    <>
      <Section
        id="cartoes"
        title="Cartões"
        lead="Um cartão agrupa o que se lê junto. Borda fina e sombra quase nula; o rodapé fica para as ações."
      >
        <Example
          title="Cartão com rodapé"
          code={`<Card>\n  <CardHeader>\n    <CardTitle>…</CardTitle>\n    <CardDescription>…</CardDescription>\n  </CardHeader>\n  <CardContent>…</CardContent>\n  <CardFooter>…</CardFooter>\n</Card>`}
        >
          <Card className="w-full max-w-sm">
            <CardHeader>
              <CardTitle>Acolhimento</CardTitle>
              <CardDescription>Sessão da manhã, sala 2</CardDescription>
            </CardHeader>
            <CardContent className="flex gap-8">
              <div>
                <div className="ds-num text-2xl font-semibold">12</div>
                <div className="text-sm text-muted-foreground">na fila</div>
              </div>
              <div>
                <div className="ds-num text-2xl font-semibold">17 min</div>
                <div className="text-sm text-muted-foreground">espera média</div>
              </div>
            </CardContent>
            <CardFooter className="justify-end gap-2">
              <Button variant="text">Ver fila</Button>
              <Button>Chamar próximo</Button>
            </CardFooter>
          </Card>
        </Example>
      </Section>

      <Section
        id="sobreposicoes"
        title="Sobreposições"
        lead="Janela para uma tarefa curta, confirmação só para o que não volta atrás, painel lateral para detalhes."
      >
        <Example
          title="Janela, confirmação e painel lateral"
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

          <Sheet>
            <SheetTrigger render={<Button variant="text" />}>Ver detalhes</SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Ana Souza</SheetTitle>
                <SheetDescription>Senha A-014 · Acolhimento</SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-3 px-4 text-base">
                <Badge variant="risk-yellow" className="w-fit">
                  urgente
                </Badge>
                <p className="text-muted-foreground">Na fila há 17 minutos. Avisada pelo app às 8h02.</p>
              </div>
            </SheetContent>
          </Sheet>
        </Example>

        <Example
          title="Menu, balão, dica e aviso rápido"
          code={`<DropdownMenu>…</DropdownMenu>\n<Tooltip>…</Tooltip>\ntoast.success("Fila salva")`}
        >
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

          <Button variant="secondary" onClick={() => toast.success("Fila salva")}>
            Mostrar aviso rápido
          </Button>
          <Toaster position="bottom-right" />
        </Example>
      </Section>

      <Section
        id="navegacao"
        title="Navegação e filtros"
        lead="Abas trocam de assunto; o segmentado troca a visão do mesmo dado. A busca fica antes dos filtros."
      >
        <Example title="Abas" code={`<Tabs defaultValue="fila">\n  <TabsList>…</TabsList>\n</Tabs>`}>
          <Tabs defaultValue="fila" className="w-full">
            <TabsList>
              <TabsTrigger value="fila">Fila</TabsTrigger>
              <TabsTrigger value="chamados">Chamados</TabsTrigger>
              <TabsTrigger value="atendidos">Atendidos</TabsTrigger>
            </TabsList>
            <TabsContent value="fila" className="pt-2 text-muted-foreground">
              12 pessoas esperando.
            </TabsContent>
            <TabsContent value="chamados" className="pt-2 text-muted-foreground">
              2 pessoas chamadas.
            </TabsContent>
            <TabsContent value="atendidos" className="pt-2 text-muted-foreground">
              31 atendidos hoje.
            </TabsContent>
          </Tabs>
        </Example>

        <Example
          title="Período, unidade e busca"
          code={`<ToggleGroup variant="outline" spacing={0} defaultValue={["hoje"]}>…</ToggleGroup>\n<Combobox items={units}>…</Combobox>`}
        >
          <ToggleGroup variant="outline" spacing={0} defaultValue={["hoje"]} aria-label="Período">
            <ToggleGroupItem value="hoje">Hoje</ToggleGroupItem>
            <ToggleGroupItem value="7d">7 dias</ToggleGroupItem>
            <ToggleGroupItem value="30d">30 dias</ToggleGroupItem>
          </ToggleGroup>

          <Combobox items={UNITS} defaultValue={UNITS[0]}>
            <ComboboxInput placeholder="Escolha a unidade" aria-label="Unidade" className="w-60" />
            <ComboboxContent>
              <ComboboxEmpty>Nenhuma unidade com esse nome.</ComboboxEmpty>
              <ComboboxList>
                {(unit: string) => (
                  <ComboboxItem key={unit} value={unit}>
                    {unit}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>

          <InputGroup className="w-64">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput placeholder="Buscar por nome ou senha" aria-label="Buscar" />
          </InputGroup>
        </Example>
      </Section>

      <Section
        id="tabela"
        title="Tabela e estado vazio"
        lead="Cabeçalho discreto, linhas de 40 px, números alinhados. Sem dado, a tela diz por quê e o que fazer."
      >
        <Example
          title="Tabela com paginação"
          code={`<Table>\n  <TableHeader>…</TableHeader>\n  <TableBody>…</TableBody>\n</Table>`}
        >
          <div className="flex w-full flex-col gap-4">
            <div className="overflow-hidden rounded-lg border border-border">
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
                      <TableCell className="ds-num font-medium">{r.ticket}</TableCell>
                      <TableCell>{r.name}</TableCell>
                      <TableCell className="text-muted-foreground">{r.queue}</TableCell>
                      <TableCell>
                        <Badge variant={r.risk}>{r.riskLabel}</Badge>
                      </TableCell>
                      <TableCell className="ds-num text-right">{r.wait}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious href="#tabela" />
                </PaginationItem>
                <PaginationItem>
                  <PaginationLink href="#tabela" isActive>
                    1
                  </PaginationLink>
                </PaginationItem>
                <PaginationItem>
                  <PaginationLink href="#tabela">2</PaginationLink>
                </PaginationItem>
                <PaginationItem>
                  <PaginationEllipsis />
                </PaginationItem>
                <PaginationItem>
                  <PaginationNext href="#tabela" />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        </Example>

        <Example
          title="Estado vazio"
          code={`<Empty>\n  <EmptyHeader>\n    <EmptyTitle>…</EmptyTitle>\n  </EmptyHeader>\n</Empty>`}
        >
          <Empty>
            <EmptyHeader>
              <EmptyTitle>Ninguém na fila agora</EmptyTitle>
              <EmptyDescription>Quem se inscrever pelo app ou pela recepção aparece aqui na hora.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </Example>
      </Section>
    </>
  );
}
