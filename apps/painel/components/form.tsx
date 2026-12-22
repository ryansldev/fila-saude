"use client";

import { Button } from "@fila-saude/ui/components/button";
import { CardContent, CardHeader, CardTitle, Card as KitCard } from "@fila-saude/ui/components/card";
import { Checkbox } from "@fila-saude/ui/components/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@fila-saude/ui/components/field";
import { Input } from "@fila-saude/ui/components/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@fila-saude/ui/components/input-group";
import { RadioGroup, RadioGroupItem } from "@fila-saude/ui/components/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@fila-saude/ui/components/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@fila-saude/ui/components/sheet";
import { Switch } from "@fila-saude/ui/components/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@fila-saude/ui/components/table";
import { CircleAlertIcon, EyeIcon, EyeOffIcon, PlusIcon } from "lucide-react";
import { createContext, type ReactNode, useContext, useId, useState } from "react";
import { cn } from "@/lib/utils";

// Kit de formulário do painel sobre o shadcn (base-nova). As telas usam só estes componentes:
// nada de <input>/<select> nativos. `Campo` liga o rótulo ao controle e marca o erro.

const CurrentField = createContext<{ id: string; invalid: boolean } | null>(null);

export function FormField({
  label,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  /** Largura em filtros de linha (ex.: "sm:w-72"); sem isso ocupa a linha toda. */
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <CurrentField.Provider value={{ id, invalid: Boolean(error) }}>
      <Field data-invalid={error ? true : undefined} className={cn("gap-2", className)}>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {children}
        {hint ? <FieldDescription>{hint}</FieldDescription> : null}
        {error ? <FieldError>{error}</FieldError> : null}
      </Field>
    </CurrentField.Provider>
  );
}

/** Campo de texto. `mask` formata enquanto digita (CPF, CEP...); `onChange` recebe o valor final. */
export function Text({
  value,
  onChange,
  mask,
  suffix,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange"> & {
  value: string;
  onChange: (v: string) => void;
  mask?: (v: string) => string;
  /** Um texto curto dentro do campo, à direita (ex.: o contador "8/40"). */
  suffix?: string;
}) {
  const field = useContext(CurrentField);
  const input = (
    <Input
      id={field?.id}
      aria-invalid={field?.invalid || undefined}
      value={value}
      onChange={(e) => onChange(mask ? mask(e.target.value) : e.target.value)}
      {...props}
    />
  );
  if (!suffix) return input;
  return (
    <InputGroup>
      <InputGroupInput
        id={field?.id}
        aria-invalid={field?.invalid || undefined}
        value={value}
        onChange={(e) => onChange(mask ? mask(e.target.value) : e.target.value)}
        {...props}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupText className="ds-num text-xs">{suffix}</InputGroupText>
      </InputGroupAddon>
    </InputGroup>
  );
}

export type Option = { value: string; label: string };

/** Lista de escolha (Select do shadcn). Valor vazio = nada escolhido, mostra o `placeholder`. */
export function Selection({
  label,
  value,
  onChange,
  options,
  placeholder = "Escolha",
  disabled,
  className,
}: {
  /** O nome para o leitor de tela, quando não há um `FormField` em volta (um filtro). */
  label?: string;
  value: string;
  onChange: (v: string) => void;
  options: Option[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const field = useContext(CurrentField);
  return (
    <Select
      value={value || null}
      onValueChange={(v) => onChange(typeof v === "string" ? v : "")}
      items={options.map((o) => ({ value: o.value, label: o.label }))}
      disabled={disabled ?? false}
    >
      <SelectTrigger
        id={field?.id}
        aria-label={label}
        aria-invalid={field?.invalid || undefined}
        className={className ?? "w-full"}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Caixa de marcar com o rótulo ao lado (clicar no texto também marca). */
export function Box({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <Field orientation="horizontal" className="items-center gap-2">
      <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} disabled={disabled ?? false} />
      <FieldLabel htmlFor={id} className="font-normal">
        {label}
      </FieldLabel>
    </Field>
  );
}

/**
 * O erro no lugar onde a pessoa agiu (AD-087, regra B): embaixo do formulário, do botão ou da linha. Sucesso e
 * informação não vêm aqui: vão para o toast (`notify`, do kit).
 */
export function Notice({ text, className }: { text: string | null; className?: string }) {
  if (!text) return null;
  return (
    <p role="alert" className={cn("flex items-start gap-1.5 text-sm font-medium text-danger-ink", className)}>
      <CircleAlertIcon className="mt-0.5 size-4 shrink-0" strokeWidth={2.4} aria-hidden />
      <span>{text}</span>
    </p>
  );
}

/** O erro de uma ação da tabela (liberar, arquivar, remover…), na linha logo abaixo da que a pessoa tocou. */
export function ErrorRow({ text, colSpan }: { text: string | null; colSpan: number }) {
  if (!text) return null;
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={colSpan} className="bg-danger-bg py-2">
        <Notice text={text} />
      </TableCell>
    </TableRow>
  );
}

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <KitCard>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
    </KitCard>
  );
}

/** Tabela do shadcn; as linhas usam `TableRow`/`TableCell` (ou <tr>/<td> com as mesmas classes). */
export function DataTable({ header, children }: { header: string[]; children: ReactNode }) {
  return (
    <KitCard className="gap-0 py-0">
      <Table>
        <TableHeader>
          <TableRow>
            {header.map((c, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: cabeçalhos podem ser vazios e repetidos.
              <TableHead key={i}>{c}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>{children}</TableBody>
      </Table>
    </KitCard>
  );
}

/**
 * Padrão dos painéis laterais (Sheet) de cadastro e edição: botões de ação alinhados à direita,
 * o principal (primary) na ponta e "Cancelar" (ghost) antes dele.
 * Largura dos painéis laterais (Sheet) de cadastro e edição. Precisa do mesmo prefixo
 * `data-[side=right]` da classe padrão do shadcn para vencer o `sm:max-w-sm`.
 */
export const SIDE_PANEL_WIDTH =
  "gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl data-[side=right]:lg:max-w-3xl";

// ---------------------------------------------------------------------------------------------
// Formulários em painel lateral (revisão de UX, 2026-11-13): seções com título e explicação,
// escolhas em cartões com descrição, interruptor para sim/não, número com unidade, e o rodapé
// sempre visível com "Cancelar" e a ação principal à direita.

/** Bloco do formulário: título curto, uma linha de explicação e os campos. */
export function Section({
  title,
  description,
  aside,
  children,
}: {
  title: string;
  description?: string;
  /** Um texto curto à direita do título (ex.: "2 de 50"). */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <FieldSet className="gap-5 border-b border-border pb-8 last:border-b-0 last:pb-0">
      <div className="flex flex-col gap-0.5">
        <div className="flex items-baseline justify-between gap-3">
          <FieldLegend className="mb-0">{title}</FieldLegend>
          {aside ? <FieldDescription className="ds-num">{aside}</FieldDescription> : null}
        </div>
        {description ? <FieldDescription>{description}</FieldDescription> : null}
      </div>
      {children}
    </FieldSet>
  );
}

export type OptionWithDescription = { value: string; label: string; description?: string; disabled?: boolean };

/** Uma escolha entre poucas opções, em cartões com descrição (no lugar de uma lista fechada). */
export function Choice({
  value,
  onChange,
  options,
  columns = 2,
}: {
  value: string;
  onChange: (v: string) => void;
  options: OptionWithDescription[];
  columns?: 1 | 2 | 3 | 4;
}) {
  const field = useContext(CurrentField);
  const grid = { 1: "", 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" }[columns];
  return (
    <RadioGroup
      id={field?.id}
      value={value}
      onValueChange={(v) => onChange(String(v))}
      className={cn("grid gap-2", grid)}
      aria-invalid={field?.invalid || undefined}
    >
      {options.map((o) => {
        const id = `${field?.id ?? "choice"}-${o.value}`;
        return (
          <FieldLabel key={o.value} htmlFor={id}>
            <Field orientation="horizontal" data-disabled={o.disabled || undefined}>
              <RadioGroupItem id={id} value={o.value} disabled={o.disabled ?? false} />
              <FieldContent>
                <FieldTitle>{o.label}</FieldTitle>
                {o.description ? <FieldDescription>{o.description}</FieldDescription> : null}
              </FieldContent>
            </Field>
          </FieldLabel>
        );
      })}
    </RadioGroup>
  );
}

/** Sim/não com explicação ao lado (no lugar de uma caixinha solta). */
export function SwitchField({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <FieldLabel htmlFor={id}>
      <Field orientation="horizontal" data-disabled={disabled || undefined}>
        <FieldContent>
          <FieldTitle>{label}</FieldTitle>
          {description ? <FieldDescription>{description}</FieldDescription> : null}
        </FieldContent>
        <Switch id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} disabled={disabled ?? false} />
      </Field>
    </FieldLabel>
  );
}

/** Número inteiro com a unidade ao lado ("min", "vagas"); só aceita dígitos. */
export function NumberField({
  value,
  onChange,
  suffix,
  placeholder,
  maxDigits = 4,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  suffix?: string;
  placeholder?: string;
  maxDigits?: number;
  disabled?: boolean;
}) {
  const field = useContext(CurrentField);
  return (
    <InputGroup className="sm:w-44">
      <InputGroupInput
        id={field?.id}
        aria-invalid={field?.invalid || undefined}
        inputMode="numeric"
        value={value}
        placeholder={placeholder}
        disabled={disabled ?? false}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, maxDigits))}
        className="ds-num"
      />
      {suffix ? (
        <InputGroupAddon align="inline-end">
          <InputGroupText>{suffix}</InputGroupText>
        </InputGroupAddon>
      ) : null}
    </InputGroup>
  );
}

/**
 * Painel lateral de cadastro ou edição. Com `onSubmit`, o corpo é um formulário e o rodapé fixo
 * traz "Cancelar" e a ação principal (`acao`) à direita; `perigo` é um botão vermelho discreto
 * à esquerda (ex.: "Cancelar sessão").
 */
export function SidePanel({
  open,
  onClose,
  title,
  description,
  onSend,
  action = "Salvar",
  sending = false,
  danger,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  onSend?: () => void;
  action?: string;
  sending?: boolean;
  danger?: { label: string; onClick: () => void };
  children: ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className={SIDE_PANEL_WIDTH}>
        <SheetHeader className="border-b border-border px-6 py-5">
          <SheetTitle>{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : null}
        </SheetHeader>
        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            onSend?.();
          }}
        >
          <div className="flex flex-1 flex-col gap-8 overflow-y-auto px-6 py-7">{children}</div>
          {onSend || danger ? (
            <SheetFooter className="flex-row items-center border-t border-border px-6 py-4">
              {danger ? (
                <Button type="button" variant="dangerText" onClick={danger.onClick}>
                  {danger.label}
                </Button>
              ) : null}
              <div className="flex-1" />
              <Button type="button" variant="text" onClick={onClose}>
                Cancelar
              </Button>
              {onSend ? (
                <Button type="submit" disabled={sending}>
                  {action}
                </Button>
              ) : null}
            </SheetFooter>
          ) : null}
        </form>
      </SheetContent>
    </Sheet>
  );
}

/**
 * Acrescentar uma linha a uma lista do formulário (ocupação, função, intervalo): bloco tracejado de
 * largura total, no lugar onde a nova linha vai aparecer.
 */
export function ButtonAddRow({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <Button variant="secondary" icon={PlusIcon} onClick={onClick} disabled={disabled} className="w-full">
      {label}
    </Button>
  );
}

/** Senha com o botão de mostrar/esconder dentro do campo (olho). */
export function Password({
  value,
  onChange,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "type"> & {
  value: string;
  onChange: (v: string) => void;
}) {
  const [see, setSee] = useState(false);
  const field = useContext(CurrentField);
  return (
    <InputGroup>
      <InputGroupInput
        id={field?.id}
        aria-invalid={field?.invalid || undefined}
        type={see ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...props}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-xs"
          icon={see ? EyeOffIcon : EyeIcon}
          onClick={() => setSee(!see)}
          aria-label={see ? "Esconder senha" : "Mostrar senha"}
          title={see ? "Esconder senha" : "Mostrar senha"}
        />
      </InputGroupAddon>
    </InputGroup>
  );
}
