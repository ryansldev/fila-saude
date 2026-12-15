import type { MyEntry } from "@fila-saude/schemas/queue";
import { router, useLocalSearchParams } from "expo-router";
import { Check, QrCode } from "lucide-react-native";
import { useState } from "react";
import { Text, View } from "react-native";
import { NoticeLine, QueueTicket, TakeAlong, TicketCardOptions, useMyQueue, YourTurn } from "@/components/care";
import { Banner, Button, COLOR, FONT, LinoBubble, Loading, Screen, SoftText, Title } from "@/components/ui";
import { properName } from "@/lib/account";
import { dayPath, queueFooter } from "@/lib/queue";
import { entrySummary, nextStep, type Situation } from "@/lib/texts";

/**
 * Tela da fila de um atendimento (A + C, design de 2026-11-26): o caminho do dia é a estrutura e a etapa de
 * agora é o bilhete da aba "hoje", com a posição e o tempo. As ações raras ficam no "⋯" do bilhete. Consulta a
 * cada ~3 s, como "hoje" (PD-33); a vez abre a tela verde.
 */
export default function QueueScreen() {
  const { entryId } = useLocalSearchParams<{ entryId: string }>();
  const f = useMyQueue();
  const [options, setOptions] = useState<{ en: MyEntry; sit: Situation } | null>(null);
  const item = f.list.find((x) => x.en.entryId === entryId);

  if (f.turn && f.turn.entryId === entryId) {
    return <YourTurn ticket={f.turn.ticket} room={f.turn.room} close={f.turn.dismiss} />;
  }
  if (f.entries === null) {
    return (
      <Screen>
        {f.error ? (
          <Banner
            kind="danger"
            title={f.error.title}
            text={f.error.text}
            action={{ text: "tentar de novo", onPress: () => void f.tryAgain(), loading: f.trying }}
          />
        ) : (
          <Loading text="buscando a sua fila" />
        )}
      </Screen>
    );
  }
  if (!item) {
    // Cancelada agora há pouco (ou de outra conta): a entrada some da lista.
    return (
      <Screen
        actions={
          <Button text="voltar" onPress={() => (router.canGoBack() ? router.back() : router.replace("/inicio"))} />
        }
      >
        <Title>{f.cancelled ? "pronto" : "inscrição não encontrada"}</Title>
        <SoftText>{f.cancelled ?? "ela não está mais na sua lista."}</SoftText>
      </Screen>
    );
  }

  const { en, sit } = item;
  const now = Date.now();
  const path = dayPath(en, sit);
  const actions = f.actionsOf(en, sit);
  const footer = queueFooter(en, sit);
  const readQr = () => router.push("/check-in");

  const primary =
    footer === "qr" ? (
      <Button text="cheguei: ler o QR" icon={QrCode} onPress={readQr} />
    ) : footer === "qr_again" ? (
      <Button text="ler o QR de novo" variant="secondary" icon={QrCode} onPress={readQr} />
    ) : footer === "confirm" ? (
      actions.answer ? (
        <Button text="vou, confirmar" onPress={() => actions.answer?.("confirm")} />
      ) : (
        <Loading />
      )
    ) : null;

  return (
    <Screen actions={primary}>
      <View style={{ gap: 2 }}>
        <Title>{en.queue.toLowerCase()}</Title>
        <SoftText style={{ fontSize: 16, lineHeight: 22 }}>
          {en.unit}
          {en.forMe ? "" : `, para ${properName(en.person)}`}
        </SoftText>
      </View>

      <View accessibilityRole="list" style={{ gap: 12 }}>
        {path.done.map((t) => (
          <View
            key={t}
            accessibilityLabel={`${t}: feito`}
            style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
          >
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 999,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: COLOR.action,
              }}
            >
              <Check size={15} color="#ffffff" strokeWidth={3.5} />
            </View>
            <Text style={{ fontFamily: FONT.bold, fontSize: 17, lineHeight: 23, color: "#3f4647" }}>{t}</Text>
          </View>
        ))}
        {/* O trilho azul liga a etapa de agora (o bilhete) ao caminho. */}
        <View style={{ marginLeft: 12, paddingLeft: 18, borderLeftWidth: 4, borderLeftColor: COLOR.action }}>
          <QueueTicket en={en} sit={sit} onMore={() => setOptions({ en, sit })} />
        </View>
        {path.next.map((p) => (
          <View
            key={p.title}
            accessibilityLabel={`depois: ${p.title}, ${p.detail}`}
            style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}
          >
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 999,
                borderWidth: 3,
                borderStyle: "dashed",
                borderColor: "#9aa3a5",
              }}
            />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONT.extra, fontSize: 17, lineHeight: 23, color: "#3f4647" }}>{p.title}</Text>
              <SoftText style={{ fontSize: 15, lineHeight: 21 }}>{p.detail}</SoftText>
            </View>
          </View>
        ))}
      </View>

      {f.error ? <Banner kind="notice" title={f.error.title} text={f.error.text} /> : null}

      <LinoBubble text={nextStep(en, sit, now)} />

      {sit.kind === "referred_outside" && sit.outside.kind !== "samu" ? <TakeAlong /> : null}

      {entrySummary(en, sit, now).inQueue ? <NoticeLine /> : null}

      <TicketCardOptions target={options} close={() => setOptions(null)} actions={f.actionsOf} onQueueScreen />
      {f.sheet}
    </Screen>
  );
}
