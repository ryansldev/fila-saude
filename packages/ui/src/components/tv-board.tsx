import { Logo } from "@fila-saude/ui/components/brand";
import { TicketText } from "@fila-saude/ui/components/ticket";
import { cn } from "@fila-saude/ui/lib/utils";
import { ArrowRightIcon, FootprintsIcon, UsersIcon } from "lucide-react";

type Call = { id: string; ticket: string; destination: string };

// A TV é lida a 3 m: tudo em `cqw` (1% da largura da grade), que na TV é a tela inteira e na vitrine, a moldura.
const CARD = "rounded-[1cqw] border-[0.12cqw] border-border bg-card shadow-xs";
const LABEL = "text-[1.2cqw] font-semibold tracking-[0.1em] text-neutral-600 uppercase";

/**
 * A grade da TV (RN-TV-02/03/05): no topo, a marca, a unidade e a hora; a chamada grande (azul cheio só enquanto
 * anuncia; a senha nova entra com `.ds-moment`), as últimas chamadas, os serviços com quem espera e quem está a
 * caminho, e o QR de entrada. Os nomes de serviço e de sala vêm em minúsculas, como no resto da TV.
 */
function TvBoard({
  unit,
  hour,
  careStarted,
  current,
  last,
  queues,
  qrSvg,
  className,
}: {
  unit: string;
  hour: string;
  careStarted: boolean;
  current: Call | null;
  last: Call[];
  queues: { name: string; waiting: number; onTheWay: number }[];
  /** O SVG do QR (`styledQr` de `@fila-saude/ui/lib/qr`, memorizado por quem usa: a TV redesenha a cada segundo). */
  qrSvg: string | null;
  className?: string;
}) {
  return (
    <div
      data-slot="tv-board"
      className={cn("flex h-screen flex-col bg-background text-foreground [container-type:inline-size]", className)}
    >
      <header className="grid grid-cols-3 items-center px-[2.6cqw] pt-[1.8cqw]">
        <span className="flex items-center gap-[0.6cqw] font-brand text-[1.9cqw] font-black lowercase">
          <Logo className="size-[2.3cqw]" />
          fila saúde
        </span>
        <span className="truncate text-center text-[1.6cqw] font-semibold">{unit}</span>
        <span className="ds-num text-right text-[2.2cqw] font-semibold">{hour}</span>
      </header>
      <div className="grid min-h-0 flex-1 grid-cols-[2fr_1fr] grid-rows-[minmax(0,1.5fr)_minmax(0,1fr)] gap-[1.4cqw] px-[2.6cqw] pt-[1.4cqw] pb-[2.6cqw]">
        <section
          aria-label="chamando agora"
          aria-live="assertive"
          className={cn(
            CARD,
            // O azul entra em 200 ms em vez de piscar.
            "flex min-w-0 flex-col items-center justify-center gap-[0.8cqw] px-[2cqw] transition-colors duration-200 ease-(--ds-ease-out)",
            current && "border-primary bg-primary text-primary-foreground",
          )}
        >
          <p className={cn(LABEL, current && "text-brand-100")}>chamando agora</p>
          {current ? (
            // A cada chamada (e rechamada: outro id) a senha e a sala entram de novo.
            <div key={current.id} className="ds-moment flex max-w-full flex-col items-center gap-[0.8cqw]">
              <p className="ds-num max-w-full truncate text-[11cqw] leading-none font-bold tracking-wide">
                <TicketText>{current.ticket}</TicketText>
              </p>
              <p className="flex max-w-full items-center gap-[1cqw] text-[3.6cqw] font-semibold">
                <ArrowRightIcon className="size-[3.4cqw] shrink-0" aria-hidden />
                <span className="truncate">{current.destination.toLowerCase()}</span>
              </p>
            </div>
          ) : (
            <>
              <p className="text-[3.6cqw] font-semibold">
                {careStarted ? "aguarde a sua senha" : "atendimento ainda não começou"}
              </p>
              <p className="text-[1.6cqw] text-neutral-600">a senha aparece aqui quando chamarem</p>
            </>
          )}
        </section>
        <section aria-label="últimas chamadas" className={cn(CARD, "min-h-0 overflow-hidden p-[1.6cqw]")}>
          <p className={cn(LABEL, "mb-[0.6cqw]")}>últimas chamadas</p>
          <ul>
            {last.map((c) => (
              <li
                key={c.id}
                className="ds-enter flex items-baseline justify-between gap-[1cqw] border-t-[0.1cqw] border-border py-[0.9cqw] first:border-t-0"
              >
                <span className="ds-num text-[2.1cqw] font-bold">
                  <TicketText>{c.ticket}</TicketText>
                </span>
                <span className="truncate text-[1.5cqw] text-neutral-600">{c.destination.toLowerCase()}</span>
              </li>
            ))}
          </ul>
        </section>
        <ul className="flex min-h-0 flex-col justify-center gap-[1cqw] overflow-hidden">
          {queues.map((s) => (
            <li
              key={s.name}
              aria-label={s.name.toLowerCase()}
              className="flex items-center justify-between gap-[1cqw] rounded-[1cqw] bg-neutral-100 px-[1.4cqw] py-[1cqw]"
            >
              <span className="truncate text-[1.8cqw] font-semibold">{s.name.toLowerCase()}</span>
              <span className="flex shrink-0 gap-[2cqw] text-[1.3cqw] text-neutral-600">
                <span className="flex items-center gap-[0.5cqw]">
                  <UsersIcon className="size-[1.7cqw] text-success-solid" aria-hidden />
                  <strong className="ds-num text-[2.3cqw] font-bold text-foreground">{s.waiting}</strong>
                  <span>aguardando</span>
                </span>
                <span className="flex items-center gap-[0.5cqw]">
                  <FootprintsIcon className="size-[1.7cqw] text-primary" aria-hidden />
                  <strong className="ds-num text-[2.3cqw] font-bold text-foreground">{s.onTheWay}</strong>
                  <span>a caminho</span>
                </span>
              </span>
            </li>
          ))}
        </ul>
        <section
          aria-label="QR de entrada"
          className={cn(CARD, "flex min-h-0 flex-col items-center justify-center gap-[0.6cqw] p-[1cqw]")}
        >
          {qrSvg ? (
            <>
              <div
                className="aspect-square min-h-0 flex-1 [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
                // biome-ignore lint/security/noDangerouslySetInnerHtml: SVG gerado localmente pelo app.
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
              <p className="text-[1.7cqw] font-semibold">chegou? leia o QR</p>
            </>
          ) : (
            <p className="px-[1cqw] text-center text-[1.6cqw] text-neutral-600">
              o QR aparece quando o atendimento abrir
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

export { TvBoard };
