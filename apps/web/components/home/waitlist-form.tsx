"use client";

import { SITE_WAITLIST_ROLES, type SiteWaitlistField } from "@fila-saude/schemas/site-waitlist";
import { Button } from "@fila-saude/ui/components/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@fila-saude/ui/components/field";
import { Input } from "@fila-saude/ui/components/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@fila-saude/ui/components/select";
import { type FormEvent, useRef, useState } from "react";
import { sendSiteWaitlist } from "@/lib/site-waitlist";

const ORDER: SiteWaitlistField[] = ["name", "role", "city", "email", "phone"];

type Errors = Partial<Record<SiteWaitlistField, string>>;

// AD-094: a inscrição de quem decide pela saúde do município.
export function WaitlistForm({ action }: { action: string }) {
  const doneHeading = useRef<HTMLHeadingElement>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [role, setRole] = useState("");
  const [done, setDone] = useState<{ city: string; email: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setSending(true);
    setFailure(null);
    const result = await sendSiteWaitlist(data, action);
    setSending(false);
    if (result.kind === "ok") {
      setErrors({});
      setDone({ city: result.city, email: result.email });
      requestAnimationFrame(() => doneHeading.current?.focus());
      return;
    }
    if (result.kind === "failed") {
      setFailure(result.message);
      return;
    }
    setErrors(result.fields);
    const first = ORDER.find((field) => result.fields[field]);
    if (first) document.getElementById(`f-${first}`)?.focus();
  }

  function clear(field: string) {
    if (field in errors) setErrors(({ [field as SiteWaitlistField]: _, ...rest }) => rest);
  }

  function fix() {
    setDone(null);
    requestAnimationFrame(() => document.getElementById("f-email")?.focus());
  }

  const field = (name: SiteWaitlistField) => ({
    id: `f-${name}`,
    name,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `e-${name}` : undefined,
  });
  const error = (name: SiteWaitlistField) => <FieldError id={`e-${name}`}>{errors[name]}</FieldError>;

  return (
    <>
      {done ? (
        <div className="rounded-xl border border-border bg-card p-6 shadow-xs" role="status">
          <p className="text-sm text-muted-foreground">{done.city}</p>
          <h3 ref={doneHeading} tabIndex={-1} className="mt-1 text-2xl font-semibold tracking-tight outline-none">
            A sua cidade entrou na lista.
          </h3>
          <p className="mt-2">
            A gente escreve para <b className="font-semibold">{done.email}</b> para marcar a conversa.
          </p>
          <Button variant="text" className="mt-3 -ml-3.5" onClick={fix}>
            O e-mail está errado? Corrigir
          </Button>
        </div>
      ) : null}
      <form
        hidden={done !== null}
        className="rounded-xl border border-border bg-card p-6 shadow-xs"
        noValidate
        onSubmit={submit}
        onInput={(e) => clear((e.target as HTMLInputElement).name)}
      >
        <FieldGroup className="grid gap-5 sm:grid-cols-2">
          <Field className="sm:col-span-2" data-invalid={errors.name ? true : undefined}>
            <FieldLabel htmlFor="f-name">Seu nome</FieldLabel>
            <Input {...field("name")} autoComplete="name" required placeholder="Ana Souza" />
            {error("name")}
          </Field>
          <Field data-invalid={errors.role ? true : undefined}>
            <FieldLabel htmlFor="f-role">Cargo</FieldLabel>
            <Select
              name="role"
              value={role || null}
              onValueChange={(v) => {
                setRole(typeof v === "string" ? v : "");
                clear("role");
              }}
              items={SITE_WAITLIST_ROLES.map((r) => ({ value: r.value, label: r.label }))}
            >
              <SelectTrigger
                id="f-role"
                className="w-full"
                aria-invalid={errors.role ? true : undefined}
                aria-describedby={errors.role ? "e-role" : undefined}
              >
                <SelectValue placeholder="Escolha" />
              </SelectTrigger>
              <SelectContent>
                {SITE_WAITLIST_ROLES.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {error("role")}
          </Field>
          <Field data-invalid={errors.city ? true : undefined}>
            <FieldLabel htmlFor="f-city">Município e UF</FieldLabel>
            <Input {...field("city")} autoComplete="address-level2" required placeholder="Areial, PB" />
            {error("city")}
          </Field>
          <Field data-invalid={errors.email ? true : undefined}>
            <FieldLabel htmlFor="f-email">E-mail</FieldLabel>
            <Input
              {...field("email")}
              type="email"
              spellCheck={false}
              autoComplete="email"
              required
              placeholder="ana@prefeitura.gov.br"
            />
            {error("email")}
          </Field>
          <Field data-invalid={errors.phone ? true : undefined}>
            <FieldLabel htmlFor="f-phone">
              WhatsApp <span className="font-normal text-muted-foreground">(opcional)</span>
            </FieldLabel>
            <Input {...field("phone")} type="tel" autoComplete="tel" placeholder="(83) 99999-0000" />
            {error("phone")}
          </Field>
        </FieldGroup>
        <p className="mt-5 text-sm text-muted-foreground">
          Usamos esses dados só para falar com você sobre a Fila Saúde.
        </p>
        {failure ? (
          <p className="mt-3 text-sm text-destructive" role="alert">
            {failure}
          </p>
        ) : null}
        <Button size="large" className="mt-5 w-full sm:w-auto" type="submit" disabled={sending}>
          {sending ? "Enviando…" : "Entrar na lista de espera"}
        </Button>
      </form>
    </>
  );
}
