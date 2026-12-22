import type { TvState } from "@fila-saude/schemas/tv";
import { TvBoard } from "@fila-saude/ui/components/tv-board";

type Call = { id: string; ticket: string; destination: string };

// No fuso da unidade: aparelhos de TV costumam vir em UTC.
const hour = (now: number, timeZone: string) =>
  new Date(now).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone });

/** A tela da TV pareada (RN-TV-02/03/05): a grade da TV do kit com o estado que a API manda. */
export function TvPanel({
  state,
  current,
  last,
  svg,
  now,
}: {
  state: Extract<TvState, { state: "paired" }>;
  current: Call | null;
  last: Call[];
  svg: string | null;
  now: number;
}) {
  return (
    <TvBoard
      unit={state.unit.name}
      hour={hour(now, state.timeZone)}
      careStarted={state.careStarted}
      current={current}
      last={last}
      queues={state.queues}
      qrSvg={svg}
    />
  );
}
