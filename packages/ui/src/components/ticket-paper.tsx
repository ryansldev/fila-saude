import { DrLino, Logo } from "@fila-saude/ui/components/brand";
import { TicketText } from "@fila-saude/ui/components/ticket";
import { cn } from "@fila-saude/ui/lib/utils";
import { DoorOpenIcon, type LucideIcon, MessageCircleQuestionIcon, TvIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * O papel da senha de quem está sem o app. As medidas vêm da largura da folha (`--u`): o mesmo desenho enche a bobina
 * de 80 mm e cabe em uma folha A4. Só preto no branco, e sem o nome da pessoa, como na TV (AD-012).
 */
function TicketPaper({
  unit,
  service,
  ticket,
  arrival,
  code,
  bringDocument,
  className,
}: {
  unit: string;
  service: string;
  ticket: string;
  /** O dia e a hora em que entrou na fila, já escritos. */
  arrival: { date: string; time: string };
  /** O ID de atendimento, para achar o cadastro depois. */
  code: string;
  bringDocument: boolean;
  className?: string;
}) {
  return (
    <div className={cn("@container w-full bg-white text-left text-black", className)}>
      <div className="flex flex-col [--u:1cqw] @min-[120mm]:[--u:0.72cqw] gap-[calc(4.5*var(--u))] px-[calc(6*var(--u))] py-[calc(5.5*var(--u))] text-[calc(5*var(--u))] leading-[1.28]">
        <div className="flex items-center gap-[calc(2.5*var(--u))]">
          <Logo className="size-[calc(9*var(--u))] text-black" />
          <p className="min-w-0 flex-1 text-[calc(5.6*var(--u))] leading-tight font-bold text-balance">{unit}</p>
          {/* Na bobina, os tons do desenho viram manchas. */}
          <DrLino className="hidden w-[calc(17*var(--u))] grayscale @min-[120mm]:my-[calc(-2*var(--u))] @min-[120mm]:block" />
        </div>
        <div>
          <p className="font-semibold">Sua senha</p>
          {/* A senha tem de 5 a 7 letras e números: a mais longa também cabe. */}
          <p
            className={cn(
              "ds-num font-extrabold tracking-[-0.045em] whitespace-nowrap",
              ticket.length > 6 ? "text-[19.5cqw] leading-[1.05]" : "text-[23cqw] leading-[1.02]",
            )}
          >
            <TicketText>{ticket}</TicketText>
          </p>
          <p className="text-[calc(6.4*var(--u))] leading-tight font-bold">{service}</p>
          <p className="ds-num mt-[calc(1*var(--u))]">
            {arrival.date}, às {arrival.time}. Vale só hoje.
          </p>
        </div>
        <ul className="flex flex-col gap-[calc(3*var(--u))]">
          <Step icon={TvIcon}>
            Espere perto da <b>TV</b>. Ela mostra a senha e a sala.
          </Step>
          <Step icon={DoorOpenIcon}>
            Apareceu a sua senha? <b>Vá até a sala.</b>
          </Step>
          <Step icon={MessageCircleQuestionIcon}>
            Piorou, tem dúvida ou precisa sair? <b>Fale com a recepção.</b>
          </Step>
        </ul>
        <p className="text-[calc(4.4*var(--u))]">
          Uma senha maior que a sua pode ser chamada antes: urgências e prioridades da lei passam na frente.
        </p>
        {bringDocument ? <p className="font-bold">Quando puder, traga um documento com foto e este papel.</p> : null}
        <p>
          ID de atendimento: <b className="ds-num whitespace-nowrap">{code}</b>
        </p>
      </div>
    </div>
  );
}

function Step({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <li className="flex items-center gap-[calc(3.5*var(--u))]">
      <Icon aria-hidden className="size-[calc(9*var(--u))] shrink-0" strokeWidth={1.9} />
      <span className="min-w-0 flex-1 text-pretty">{children}</span>
    </li>
  );
}

export { TicketPaper };
