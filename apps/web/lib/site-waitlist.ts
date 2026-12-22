import {
  type SiteWaitlistField,
  siteWaitlistErrors,
  siteWaitlistSignupSchema,
} from "@fila-saude/schemas/site-waitlist";

// AD-094: o envio do formulário da lista de espera do site para a API.

export const SEND_FAILED = "Não deu para enviar agora. Tente de novo em alguns minutos.";

export type SendResult =
  | { kind: "ok"; city: string; email: string }
  | { kind: "invalid"; fields: Partial<Record<SiteWaitlistField, string>> }
  | { kind: "failed"; message: string };

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export async function sendSiteWaitlist(input: unknown, url: string, fetcher: Fetch = fetch): Promise<SendResult> {
  const parsed = siteWaitlistSignupSchema.safeParse(input);
  if (!parsed.success) return { kind: "invalid", fields: siteWaitlistErrors(input) };
  try {
    const response = await fetcher(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    if (response.ok) return { kind: "ok", city: parsed.data.city, email: parsed.data.email };
    const body = (await response.json().catch(() => ({}))) as { message?: string; fields?: Record<string, string[]> };
    if (response.status === 400 && body.fields) {
      const fields = Object.fromEntries(Object.entries(body.fields).map(([field, messages]) => [field, messages[0]]));
      return { kind: "invalid", fields };
    }
    return { kind: "failed", message: response.status === 429 && body.message ? body.message : SEND_FAILED };
  } catch {
    return { kind: "failed", message: SEND_FAILED };
  }
}
