"use client";

import { SITE_WAITLIST_ROLES, type SiteWaitlistField } from "@fila-saude/schemas/site-waitlist";
import { Button } from "@fila-saude/ui/components/button";
import { Input } from "@fila-saude/ui/components/input";
import { type FormEvent, useRef, useState } from "react";
import { sendSiteWaitlist } from "@/lib/site-waitlist";

const ORDER: SiteWaitlistField[] = ["name", "role", "city", "email", "phone"];

type Errors = Partial<Record<SiteWaitlistField, string>>;

// AD-094: a inscrição de quem decide pela saúde do município.
export function WaitlistForm({ action }: { action: string }) {
  const form = useRef<HTMLFormElement>(null);
  const doneHeading = useRef<HTMLHeadingElement>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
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
    if (first) (form.current?.elements.namedItem(first) as HTMLElement | null)?.focus();
  }

  function clear(field: string) {
    if (field in errors) setErrors(({ [field as SiteWaitlistField]: _, ...rest }) => rest);
  }

  function fix() {
    setDone(null);
    requestAnimationFrame(() => (form.current?.elements.namedItem("email") as HTMLElement | null)?.focus());
  }

  const field = (name: SiteWaitlistField) => ({
    name,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `e-${name}` : undefined,
  });
  const error = (name: SiteWaitlistField) =>
    errors[name] ? (
      <span className="ferr" id={`e-${name}`}>
        {errors[name]}
      </span>
    ) : null;

  return (
    <form
      ref={form}
      className={done ? "get ok" : "get"}
      noValidate
      onSubmit={submit}
      onInput={(e) => clear((e.target as HTMLInputElement).name)}
    >
      <div className="fields">
        <div className="get-row">
          <div className="field full">
            <label>
              seu nome
              <Input {...field("name")} autoComplete="name" required placeholder="ex.: Ana Souza" />
            </label>
            {error("name")}
          </div>
          <div className="field">
            <label>
              cargo
              <select {...field("role")} required defaultValue="">
                <option value="">escolha</option>
                {SITE_WAITLIST_ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            {error("role")}
          </div>
          <div className="field">
            <label>
              município e UF
              <Input {...field("city")} autoComplete="address-level2" required placeholder="ex.: Areial, PB" />
            </label>
            {error("city")}
          </div>
          <div className="field">
            <label>
              e-mail
              <Input
                {...field("email")}
                type="email"
                spellCheck={false}
                autoComplete="email"
                required
                placeholder="ex.: ana@prefeitura.gov.br"
              />
            </label>
            {error("email")}
          </div>
          <div className="field">
            <label>
              <span>
                WhatsApp <span className="opt">(opcional)</span>
              </span>
              <Input {...field("phone")} type="tel" autoComplete="tel" placeholder="ex.: (83) 99999-0000" />
            </label>
            {error("phone")}
          </div>
        </div>
        <p className="lgpd">Usamos esses dados só para falar com você sobre a Fila Saúde.</p>
        {failure ? (
          <p className="ferr fail" role="alert">
            {failure}
          </p>
        ) : null}
        <Button size="large" className="btn" type="submit" disabled={sending}>
          {sending ? "enviando…" : "entrar na lista de espera"}
        </Button>
      </div>
      <div className="done" role="status">
        {done ? (
          <>
            <div className="tk">{done.city}</div>
            <h3 ref={doneHeading} tabIndex={-1}>
              a sua cidade entrou na lista.
            </h3>
            <p>
              A gente escreve para <b>{done.email}</b> para marcar a conversa.
            </p>
            <p>
              <Button variant="text" className="btn fix" onClick={fix}>
                o e-mail está errado? corrigir
              </Button>
            </p>
          </>
        ) : null}
      </div>
    </form>
  );
}
