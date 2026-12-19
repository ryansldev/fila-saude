import { Alert, AlertDescription, AlertTitle } from "@fila-saude/ui/components/alert";
import { Badge } from "@fila-saude/ui/components/badge";
import { Checkbox } from "@fila-saude/ui/components/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@fila-saude/ui/components/field";
import { Input } from "@fila-saude/ui/components/input";
import { RadioGroup, RadioGroupItem } from "@fila-saude/ui/components/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@fila-saude/ui/components/select";
import { Switch } from "@fila-saude/ui/components/switch";
import { Textarea } from "@fila-saude/ui/components/textarea";
import { CircleAlertIcon, CircleCheckIcon, InfoIcon, TriangleAlertIcon } from "lucide-react";
import { Example, Section } from "./showcase";

const QUEUES = [
  { value: "acolhimento", label: "Acolhimento" },
  { value: "vacina", label: "Vacina" },
  { value: "odontologia", label: "Odontologia" },
];

/** Campos, seleção, pílulas e avisos na vitrine. */
export function FormSections() {
  return (
    <>
      <Section
        id="campos"
        title="Campos"
        lead="O rótulo em cima, a ajuda embaixo; o erro diz o que fazer e fica no campo que errou."
      >
        <Example
          title="Texto, número e erro por campo"
          code={`<Field>\n  <FieldLabel htmlFor="vagas">Vagas por sessão</FieldLabel>\n  <Input id="vagas" aria-invalid />\n  <FieldError>Use pelo menos 1 vaga.</FieldError>\n</Field>`}
        >
          <div className="grid w-full gap-6 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="ds-nome">Nome da fila</FieldLabel>
              <Input id="ds-nome" defaultValue="Acolhimento" />
              <FieldDescription>Aparece no app e na TV.</FieldDescription>
            </Field>
            <Field data-invalid>
              <FieldLabel htmlFor="ds-vagas">Vagas por sessão</FieldLabel>
              <Input id="ds-vagas" defaultValue="0" aria-invalid inputMode="numeric" />
              <FieldError>Use pelo menos 1 vaga.</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="ds-obs">Observação</FieldLabel>
              <Textarea id="ds-obs" placeholder="Ex.: trazer o cartão do SUS" />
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
            <Field data-disabled>
              <FieldLabel htmlFor="ds-off">Unidade</FieldLabel>
              <Input id="ds-off" defaultValue="UBS Centro" disabled />
            </Field>
          </div>
        </Example>
      </Section>

      <Section
        id="selecao"
        title="Seleção"
        lead="Caixa para várias escolhas, bolinha para uma, chave para ligar e desligar na hora."
      >
        <Example
          title="Caixa, bolinha e chave"
          code={`<Checkbox id="x" />\n<RadioGroup defaultValue="a">…</RadioGroup>\n<Switch id="y" />`}
        >
          <div className="flex flex-col gap-3">
            <label htmlFor="ds-c1" className="flex items-center gap-2 text-base">
              <Checkbox id="ds-c1" defaultChecked /> Prioridade legal
            </label>
            <label htmlFor="ds-c2" className="flex items-center gap-2 text-base">
              <Checkbox id="ds-c2" /> Gestante
            </label>
          </div>
          <RadioGroup defaultValue="manha" className="ml-8">
            <label htmlFor="ds-r1" className="flex items-center gap-2 text-base">
              <RadioGroupItem id="ds-r1" value="manha" /> Manhã
            </label>
            <label htmlFor="ds-r2" className="flex items-center gap-2 text-base">
              <RadioGroupItem id="ds-r2" value="tarde" /> Tarde
            </label>
          </RadioGroup>
          <label htmlFor="ds-s1" className="ml-8 flex items-center gap-2 text-base">
            <Switch id="ds-s1" defaultChecked /> Aceitar inscrições pelo app
          </label>
        </Example>
      </Section>

      <Section
        id="estados"
        title="Pílulas e avisos"
        lead="O estado sempre escrito; a cor só reforça. O risco usa as cinco cores do Manchester."
      >
        <Example
          title="Pílulas"
          code={`<Badge variant="success">chamando</Badge>\n<Badge variant="risk-yellow">urgente</Badge>`}
        >
          <Badge>aguardando</Badge>
          <Badge variant="outline">agendado</Badge>
          <Badge variant="info">na unidade</Badge>
          <Badge variant="success">chamando</Badge>
          <Badge variant="warning">sem sala chamando</Badge>
          <Badge variant="danger">saiu da fila</Badge>
          <span className="w-4" />
          <Badge variant="risk-red">emergência</Badge>
          <Badge variant="risk-orange">muito urgente</Badge>
          <Badge variant="risk-yellow">urgente</Badge>
          <Badge variant="risk-green">pouco urgente</Badge>
          <Badge variant="risk-blue">não urgente</Badge>
        </Example>
        <Example
          title="Avisos"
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
      </Section>
    </>
  );
}
