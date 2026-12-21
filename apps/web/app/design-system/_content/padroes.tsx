"use client";

import { AgendaEvent } from "@fila-saude/ui/components/agenda-event";
import { Alert, AlertDescription, AlertTitle } from "@fila-saude/ui/components/alert";
import { Badge } from "@fila-saude/ui/components/badge";
import { BrandMark, DrLino } from "@fila-saude/ui/components/brand";
import { Button } from "@fila-saude/ui/components/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@fila-saude/ui/components/card";
import { Meter, Ring, Trend } from "@fila-saude/ui/components/chart";
import { EntryQr } from "@fila-saude/ui/components/entry-qr";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@fila-saude/ui/components/field";
import { Input } from "@fila-saude/ui/components/input";
import {
  ItemButton,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@fila-saude/ui/components/item";
import { type RiskColor, RiskPicker } from "@fila-saude/ui/components/risk-picker";
import { RoomCard } from "@fila-saude/ui/components/room-card";
import {
  NavGroup,
  NavItem,
  NavMenu,
  PageHeader,
  Shell,
  ShellMain,
  ShellSidebar,
  ShellUser,
} from "@fila-saude/ui/components/shell";
import { Stat, StatGroup } from "@fila-saude/ui/components/stat";
import { TvBoard } from "@fila-saude/ui/components/tv-board";
import { styledQr } from "@fila-saude/ui/lib/qr";
import {
  BarChart3Icon,
  CalendarDaysIcon,
  DoorOpenIcon,
  ListOrderedIcon,
  LogOutIcon,
  MonitorIcon,
  PanelLeftIcon,
  PlusIcon,
  UsersIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { DocSection, Example } from "../_shell/doc";

const RISKS: { color: RiskColor; label: string }[] = [
  { color: "red", label: "Vermelho" },
  { color: "orange", label: "Laranja" },
  { color: "yellow", label: "Amarelo" },
  { color: "green", label: "Verde" },
  { color: "blue", label: "Azul" },
];

const HOURS = ["07h", "08h", "09h", "10h", "11h", "12h", "13h", "14h", "15h", "16h"];
const series = (values: (number | null)[]) => values.map((value, i) => ({ label: HOURS[i], value }));

export function Casca() {
  return (
    <>
      <DocSection
        title="Menu lateral e conteúdo"
        lead="O menu fica parado à esquerda, no branco, um nível acima do conteúdo: a marca, a unidade, as páginas por grupo e, no pé, a pessoa e o sair. O botão ao lado da marca recolhe o menu numa coluna de ícones. O conteúdo fica num quadro cinza-claro de cantos redondos, que rola sozinho, e os cartões brancos se destacam nele. A página aberta fica em cinza, sem cor forte."
      >
        <Example
          className="block p-0"
          code={`<Shell>\n  <ShellSidebar>\n    <NavMenu aria-label="Menu do painel">\n      <NavGroup title="Gestão">\n        <NavItem render={<Link href="/indicadores" />} current>…</NavItem>\n      </NavGroup>\n    </NavMenu>\n    <ShellUser name="Ana Souza" detail="ana.souza" action={…} />\n  </ShellSidebar>\n  <ShellMain>…</ShellMain>\n</Shell>`}
        >
          <Shell className="h-auto">
            <ShellSidebar className="h-auto">
              <div className="flex items-center justify-between pr-3 pl-5">
                <BrandMark />
                <Button variant="text" size="iconCompact" icon={PanelLeftIcon} aria-label="Recolher o menu" />
              </div>
              <NavMenu aria-label="Menu de exemplo" className="flex-1 px-3">
                <NavGroup title="Gestão">
                  <NavItem href="#" current>
                    <BarChart3Icon aria-hidden />
                    Indicadores
                  </NavItem>
                </NavGroup>
                <NavGroup title="Atendimento">
                  <NavItem href="#">
                    <ListOrderedIcon aria-hidden />
                    Filas
                  </NavItem>
                  <NavItem href="#">
                    <CalendarDaysIcon aria-hidden />
                    Agendamento
                  </NavItem>
                  <NavItem href="#">
                    <DoorOpenIcon aria-hidden />
                    Salas
                  </NavItem>
                </NavGroup>
                <NavGroup title="Configuração">
                  <NavItem href="#">
                    <UsersIcon aria-hidden />
                    Equipe
                  </NavItem>
                  <NavItem href="#">
                    <MonitorIcon aria-hidden />
                    TVs
                  </NavItem>
                </NavGroup>
              </NavMenu>
              <ShellUser
                name="Ana Souza"
                detail="ana.souza"
                action={<Button variant="text" size="iconCompact" icon={LogOutIcon} aria-label="Sair" />}
              />
            </ShellSidebar>
            <ShellMain>
              <PageHeader
                title="Filas"
                description="As filas de cada serviço da unidade e quem cuida de cada uma."
                actions={<Button icon={PlusIcon}>Adicionar fila</Button>}
              />
              <div className="h-40 rounded-lg border border-dashed border-neutral-300" />
            </ShellMain>
          </Shell>
        </Example>
      </DocSection>
      <DocSection
        title="Cabeçalho da página"
        lead="O nome da tela, uma linha dizendo para que ela serve e, à direita, as ações. No máximo um botão cheio."
      >
        <Example
          className="justify-stretch"
          code={`<PageHeader\n  title="Unidades"\n  description="…"\n  actions={<Button icon={PlusIcon}>Adicionar unidade</Button>}\n/>`}
        >
          <PageHeader
            className="mx-0 w-full px-0 pt-0"
            title="Unidades"
            description="As UBS e policlínicas do município, com o horário de cada uma."
            actions={
              <>
                <Button variant="secondary">Exportar</Button>
                <Button icon={PlusIcon}>Adicionar unidade</Button>
              </>
            }
          />
        </Example>
      </DocSection>
    </>
  );
}

export function NumerosEGraficos() {
  return (
    <>
      <DocSection
        title="Cartão de número"
        lead="O nome, o valor grande com a unidade menor e a variação contra o período anterior: verde se melhorou, vermelha se piorou. Sem medida, escreve “sem medida”, nunca zero."
      >
        <Example
          className="block"
          code={`<StatGroup>\n  <Stat label="Espera média" value={17} unit="min"\n    delta={{ text: "−3 min", tone: "good", versus: "que ontem" }}>\n    <Trend small label="Espera média" unit=" min" points={…} />\n  </Stat>\n</StatGroup>`}
        >
          <StatGroup>
            <Stat label="Atendidos" value={142} delta={{ text: "+12%", tone: "good", versus: "que ontem" }}>
              <Trend small shape="bars" label="Atendidos" points={series([4, 18, 22, 19, 16, 9, 14, 17, 15, 8])} />
            </Stat>
            <Stat
              label="Espera média"
              value={17}
              unit="min"
              delta={{ text: "−3 min", tone: "good", versus: "que ontem" }}
            >
              <Trend small label="Espera média" unit=" min" points={series([8, 14, 22, 26, 21, 15, 12, 16, 19, 14])} />
            </Stat>
            <Stat label="Não vieram" value={9} delta={{ text: "+4", tone: "bad", versus: "que ontem" }}>
              <Trend small shape="bars" label="Não vieram" points={series([0, 1, 2, 1, 0, 1, 2, 1, 1, 0])} />
            </Stat>
            <Stat label="Tempo até chamar" value={null}>
              <Trend small label="Tempo até chamar" points={series(HOURS.map(() => null))} />
            </Stat>
          </StatGroup>
        </Example>
      </DocSection>
      <DocSection
        title="Gráfico de tendência"
        lead="Uma série, sem legenda, na cor da marca. Linha com área para o que é contínuo (espera), barras para o que se conta (atendidos). A hora sem medida fica vazia. O número exato aparece ao passar o mouse e numa tabela para o leitor de tela."
      >
        <Example
          className="grid gap-8 sm:grid-cols-2"
          code={`<Trend label="Espera média" unit=" min" points={[{ label: "07h", value: 8 }, …]} />\n<Trend shape="bars" label="Atendidos" points={…} />`}
        >
          <div className="w-full">
            <p className="text-sm font-medium text-neutral-600">Espera média, por hora</p>
            <Trend label="Espera média" unit=" min" points={series([8, 14, 22, 26, null, null, 12, 16, 19, 14])} />
          </div>
          <div className="w-full">
            <p className="text-sm font-medium text-neutral-600">Atendidos, por hora</p>
            <Trend shape="bars" label="Atendidos" points={series([4, 18, 22, 19, 16, 9, 14, 17, 15, 8])} />
          </div>
        </Example>
      </DocSection>
      <DocSection
        title="Parte do todo"
        lead="Uma barra fina por linha, com o número escrito ao lado: a barra só ajuda a comparar."
      >
        <Example code={`<Meter value={0.62} />`}>
          <ul className="flex w-full max-w-md flex-col gap-3">
            {[
              ["Acolhimento", 62],
              ["Clínico geral", 41],
              ["Odontologia", 18],
              ["Vacina", 9],
            ].map(([name, n]) => (
              <li key={name} className="flex flex-col gap-1.5">
                <span className="flex justify-between text-sm">
                  <span>{name}</span>
                  <span className="ds-num text-neutral-600">{n} pessoas</span>
                </span>
                <Meter value={Number(n) / 62} />
              </li>
            ))}
          </ul>
        </Example>
      </DocSection>
      <DocSection
        title="Anel"
        lead="Uma parte do todo com o número no meio, quando ela é a resposta (nos Indicadores, quantos de quem entrou foram atendidos). A legenda fica ao lado, na mesma cor."
      >
        <Example code={`<Ring value={0.85} tone="success" label="85%" />`}>
          <div className="flex items-center gap-5">
            <Ring value={0.85} tone="success" label="85%" />
            <p className="text-sm text-neutral-600">
              <b className="ds-num text-foreground">93</b> atendidos de <b className="ds-num text-foreground">109</b>{" "}
              que entraram
            </p>
          </div>
        </Example>
      </DocSection>
    </>
  );
}

function FormDemo() {
  const [name, setName] = useState("");
  const [slots, setSlots] = useState("0");
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const errors = {
    name: name.trim() ? null : "Escreva o nome da fila.",
    slots: Number(slots) >= 1 ? null : "Use pelo menos 1 vaga.",
  };
  const invalid = tried && (errors.name || errors.slots);
  return (
    <Card className="w-full max-w-lg">
      <form
        noValidate
        className="contents"
        onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          if (errors.name || errors.slots) return;
          setSaving(true);
          setTimeout(() => setSaving(false), 1500);
        }}
      >
        <CardHeader>
          <CardTitle>Nova fila</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {invalid ? (
            <Alert variant="danger">
              <AlertTitle>
                {[errors.name, errors.slots].filter(Boolean).length === 2 ? "Faltam dois ajustes" : "Falta um ajuste"}
              </AlertTitle>
              <AlertDescription>Corrija os campos marcados e salve de novo.</AlertDescription>
            </Alert>
          ) : null}
          <FieldGroup>
            <Field data-invalid={(tried && errors.name !== null) || undefined}>
              <FieldLabel htmlFor="pd-nome">Nome da fila</FieldLabel>
              <Input
                id="pd-nome"
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={(tried && errors.name !== null) || undefined}
              />
              {tried && errors.name ? (
                <FieldError>{errors.name}</FieldError>
              ) : (
                <FieldDescription>Aparece no app e na TV.</FieldDescription>
              )}
            </Field>
            <Field data-invalid={(tried && errors.slots !== null) || undefined}>
              <FieldLabel htmlFor="pd-vagas">Vagas por sessão</FieldLabel>
              <Input
                id="pd-vagas"
                inputMode="numeric"
                value={slots}
                onChange={(e) => setSlots(e.target.value)}
                aria-invalid={(tried && errors.slots !== null) || undefined}
              />
              {tried && errors.slots ? <FieldError>{errors.slots}</FieldError> : null}
            </Field>
          </FieldGroup>
        </CardContent>
        <CardFooter className="justify-end gap-2">
          <Button type="button" variant="secondary">
            Cancelar
          </Button>
          <Button type="submit" loading={saving}>
            Salvar fila
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

const SESSIONS = [
  { id: "1", title: "Clínico geral, manhã", when: "Seg, 22/12, 07h às 11h", state: "aberta" },
  { id: "2", title: "Odontologia, tarde", when: "Seg, 22/12, 13h às 17h", state: "planejada" },
  { id: "3", title: "Vacina, manhã", when: "Ter, 23/12, 08h às 12h", state: "planejada" },
];

export function FormularioELista() {
  const [chosen, setChosen] = useState("1");
  return (
    <>
      <DocSection
        title="Formulário"
        lead="Um campo por linha, o rótulo em cima. O erro só aparece depois de tentar salvar, no campo que errou, e um aviso no topo diz quantos. Salvando, o botão espera e não aceita outro clique. Tente salvar vazio."
      >
        <Example
          code={`<form noValidate onSubmit={…}>\n  <FieldGroup>\n    <Field data-invalid>\n      <FieldLabel htmlFor="nome">Nome da fila</FieldLabel>\n      <Input id="nome" aria-invalid />\n      <FieldError>Escreva o nome da fila.</FieldError>\n    </Field>\n  </FieldGroup>\n  <Button type="submit" loading={saving}>Salvar fila</Button>\n</form>`}
        >
          <FormDemo />
        </Example>
      </DocSection>
      <DocSection
        title="Item de lista que se escolhe"
        lead="Uma linha por item, com o título e uma linha de apoio. O escolhido fica em azul claro e com aria-current; o resto reage ao mouse."
      >
        <Example
          code={`<ItemButton variant="outline" aria-current={escolhido || undefined} onClick={…}>\n  <ItemContent>\n    <ItemTitle>…</ItemTitle>\n    <ItemDescription>…</ItemDescription>\n  </ItemContent>\n</ItemButton>`}
        >
          <ItemGroup className="w-full max-w-md gap-2">
            {SESSIONS.map((s) => (
              <ItemButton
                key={s.id}
                variant="outline"
                onClick={() => setChosen(s.id)}
                aria-current={chosen === s.id || undefined}
              >
                <ItemMedia variant="icon">
                  <CalendarDaysIcon aria-hidden />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle className="text-base">{s.title}</ItemTitle>
                  <ItemDescription>{s.when}</ItemDescription>
                </ItemContent>
                <Badge variant={s.state === "aberta" ? "success" : "neutral"}>{s.state}</Badge>
              </ItemButton>
            ))}
          </ItemGroup>
        </Example>
      </DocSection>
    </>
  );
}

const QR = "filasaude://check-in?u=exemplo&t=demo123";

export function PecasDoDominio() {
  const [risk, setRisk] = useState<RiskColor | null>("yellow");
  const [room, setRoom] = useState("2");
  const tvQr = useMemo(() => styledQr(QR), []);
  return (
    <>
      <DocSection
        title="Evento da agenda"
        lead="Uma sessão na agenda da semana de Sessões, como no Google Agenda: a barra e o fundo na cor do serviço, o nome e as linhas de apoio. Encerrada fica apagada; cancelada, riscada."
      >
        <Example
          code={`<AgendaEvent tone={0} title="Acolhimento" lines={["07:00–12:00", "13 de 20 vagas"]} style={{ top, height, left, width }} />`}
        >
          <div className="relative h-36 w-full max-w-xl">
            <AgendaEvent
              tone={0}
              title="Acolhimento"
              lines={["07:00–12:00", "13 de 20 vagas"]}
              style={{ top: 0, height: 140, left: 0, width: "31%" }}
            />
            <AgendaEvent
              tone={2}
              title="Odontologia"
              lines={["13:00–17:00", "1 de 4 vagas"]}
              style={{ top: 0, height: 140, left: "34%", width: "31%" }}
            />
            <AgendaEvent
              tone={1}
              muted
              struck
              title="Curativo"
              lines={["14:00–18:00", "cancelada"]}
              disabled
              style={{ top: 0, height: 140, left: "68%", width: "31%" }}
            />
          </div>
        </Example>
      </DocSection>
      <DocSection
        title="Cor do risco"
        lead="Na triagem, uma pílula por cor do Manchester. A escolhida pinta inteira; a que o app sugeriu leva o celular. Na lista, o risco aparece com a pílula clara (página Pílulas e avisos)."
      >
        <Example code={`<RiskPicker options={RISKS} value={cor} suggested="yellow" onChange={setCor} />`}>
          <RiskPicker options={RISKS} value={risk} suggested="yellow" onChange={setRisk} />
        </Example>
      </DocSection>
      <DocSection
        title="Cartão de sala"
        lead="Na escolha da sala: a atual com a borda azul; a de outra pessoa apagada, com o cadeado e o motivo, e o “assumir” embaixo quando ela está parada."
      >
        <Example
          className="grid items-start gap-3 sm:grid-cols-3"
          code={`<RoomCard name="Consultório 2" queue="Clínico geral" lines={["07h às 11h"]} current />\n<RoomCard name="Sala de vacina" locked={{ pill: "Com Ana", reason: "Parada há 35 min." }} />`}
        >
          <RoomCard
            name="Consultório 1"
            queue="Clínico geral"
            lines={["07h às 11h"]}
            current={room === "1"}
            onClick={() => setRoom("1")}
          />
          <RoomCard
            name="Consultório 2"
            queue="Odontologia"
            lines={["13h às 17h"]}
            current={room === "2"}
            onClick={() => setRoom("2")}
          />
          <div className="flex flex-col gap-2">
            <RoomCard name="Sala de vacina" locked={{ pill: "Com Ana Souza", reason: "Parada há 35 min." }} />
            <Button variant="secondary" size="compact" className="self-start">
              Assumir mesmo assim
            </Button>
          </div>
        </Example>
      </DocSection>
      <DocSection
        title="QR de entrada"
        lead="Pontos pretos e o coração da marca no meio, numa moldura branca. A barrinha mostra quanto falta para o código trocar."
      >
        <Example code={`<EntryQr content={conteudo} remaining={0.6} />`}>
          <EntryQr content={QR} remaining={0.6} />
        </Example>
      </DocSection>
      <DocSection
        title="Dr. Lino"
        lead="O mascote entra nos estados vazios e nas boas-vindas, sempre sobre fundo branco ou cinza-claro (o jaleco é transparente). Nunca em fundo colorido ou escuro."
      >
        <Example className="bg-card bg-none" code={`<DrLino className="w-28" />`}>
          <DrLino className="w-28" />
        </Example>
      </DocSection>
      <DocSection
        title="Grade da TV"
        lead="Lida a 3 m: a chamada grande (azul cheio só enquanto anuncia), as últimas chamadas, quem espera em cada serviço e o QR. Só senhas, nunca nomes. Aqui, numa moldura de 16:9."
      >
        <Example
          className="block p-0"
          code={`<TvBoard unit="UBS Centro" hour="09:41" careStarted current={…} last={…} queues={…} qrSvg={svg} />`}
        >
          <div className="aspect-video w-full overflow-hidden">
            <TvBoard
              className="h-full"
              unit="UBS Centro"
              hour="09:41"
              careStarted
              current={{ id: "c1", ticket: "C-012", destination: "Consultório 2" }}
              last={[
                { id: "a", ticket: "A-031", destination: "Acolhimento" },
                { id: "b", ticket: "V-007", destination: "Sala de vacina" },
                { id: "d", ticket: "C-011", destination: "Consultório 1" },
              ]}
              queues={[
                { name: "Clínico geral", waiting: 12, onTheWay: 3 },
                { name: "Odontologia", waiting: 5, onTheWay: 1 },
              ]}
              qrSvg={tvQr}
            />
          </div>
        </Example>
      </DocSection>
    </>
  );
}
