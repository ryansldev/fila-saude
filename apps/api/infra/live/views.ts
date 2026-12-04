/** Um trecho de caminho: id (uuid) ou slug. Sem ponto, para nenhum `..` subir para outra rota. */
const SEGMENT = "[A-Za-z0-9_-]+";

/**
 * Tempo real: as telas que o canal `/v1/live` transmite, todas leituras (GET) que mudam com a fila: a estação,
 * os atendimentos do dia, a faixa de sinal, a TV e o "meus" do app. Caminho exato, sem query.
 */
const VIEWS = [
  `/v1/panel/stations/${SEGMENT}/operation`,
  `/v1/panel/units/${SEGMENT}/today-list`,
  `/v1/panel/units/${SEGMENT}/signal-alerts`,
  "/v1/tv/screen",
  `/v1/municipalities/(${SEGMENT})/mine`,
].map((v) => new RegExp(`^${v}$`));

export function watchable(path: string): boolean {
  return VIEWS.some((v) => v.test(path));
}

/** O município da tela do app (no caminho); a do painel e a da TV vêm do Host (`null`). */
export function watchedSlug(path: string): string | null {
  return /^\/v1\/municipalities\/([A-Za-z0-9_-]+)\//.exec(path)?.[1] ?? null;
}

/**
 * Remontagem própria da tela, além dos avisos de mudança e do ping (25 s): daqui a quanto tempo. Só a TV:
 * - pareada, quando o QR de entrada vence (troca a cada 30 s, e o paciente precisa do QR da janela atual), meio
 *   segundo depois, para cair na janela nova; no mínimo 1 s (o relógio já passou da hora: sem laço apertado). Sem
 *   QR, nada: o QR que aparece vem com o aviso da abertura da sessão;
 * - esperando o pareamento, a cada 5 s: parear não passa pelo aviso de mudança (a TV ainda não tem unidade), e a
 *   TV pareada sai logo da tela do código; o código vencido também é trocado nesse passo.
 */
export function nextRefreshMs(path: string, body: unknown, now: number): number | null {
  if (path !== "/v1/tv/screen" || body === null || typeof body !== "object") return null;
  const b = body as { state?: unknown; qr?: { expiresAt?: unknown } | null };
  if (b.state === "waiting") return 5_000;
  const at = b.qr?.expiresAt;
  if (typeof at !== "string") return null;
  return Math.max(1_000, Date.parse(at) - now + 500);
}
