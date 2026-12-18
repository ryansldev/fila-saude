import { MOTION } from "@fila-saude/design";
import type { CheckIn, MyEntry, PublicUnit } from "@fila-saude/schemas/queue";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router, useLocalSearchParams } from "expo-router";
import { Camera, ChevronLeft, Eye, House, IdCard, Navigation, QrCode, Ticket } from "lucide-react-native";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, Text, View } from "react-native";
import { ArrivedTicket, RAISED, TODAY_BACKGROUND } from "@/components/care";
import { Appear, Banner, Button, COLOR, FONT, Mascot, Screen, SoftText, TappableArea } from "@/components/ui";
import { checkInView, fromParameters, type ReadQr, readQr } from "@/lib/check-in";
import { hour } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { entrySituation, errorMessage } from "@/lib/texts";
import { rowFor } from "@/lib/today";

type State =
  | { kind: "reading" }
  | { kind: "sending" }
  | { kind: "end"; results: CheckIn; mine: MyEntry[]; qrUnitId: string; qrUnitName: string | null }
  | { kind: "error"; text: string };

const white = { color: "#ffffff" };

/**
 * RN-PRES-01: "estou na unidade" (design de 2026-11-26). Abre pelo link do QR (câmera do celular) ou pelo
 * leitor do app; depois de ler, diz na hora a senha, a posição e o que fazer, ou o que falta.
 */
export default function CheckInByQr() {
  const params = useLocalSearchParams<{ m?: string; u?: string; t?: string }>();
  const s = useSession();
  const [permission, requestPermission] = useCameraPermissions();
  const [state, setState] = useState<State>({ kind: "reading" });
  const [cannotRead, setCannotRead] = useState(false);
  const read = useRef(false);
  // O link do QR (câmera do celular) é usado uma vez; depois, "ler de novo" abre a câmera.
  const usedLink = useRef(false);

  const send = useCallback(
    async (qr: ReadQr) => {
      if (read.current) return;
      read.current = true;
      setState({ kind: "sending" });
      try {
        const m = `/v1/municipalities/${qr.municipality}`;
        const results = await s.api.post<CheckIn>(`${m}/check-in`, { unitId: qr.unitId, tokens: qr.tokens });
        // Só troca de município quando o check-in achou alguma senha da conta naquele município.
        if (results.length > 0 && s.municipality !== qr.municipality) await s.chooseMunicipality(qr.municipality);
        // A fila de agora (posição depois da chegada) e o nome da unidade do QR; sem eles, a tela diz menos.
        const [mine, units] = await Promise.all([
          s.api.get<MyEntry[]>(`${m}/mine`).catch(() => [] as MyEntry[]),
          s.api.get<PublicUnit[]>(`${m}/units`).catch(() => [] as PublicUnit[]),
        ]);
        const qrUnitName = units.find((u) => u.id === qr.unitId)?.name ?? null;
        setState({ kind: "end", results, mine, qrUnitId: qr.unitId, qrUnitName });
      } catch (err) {
        setState({ kind: "error", text: errorMessage(err) });
      }
    },
    [s],
  );

  useEffect(() => {
    if (!s.ready || !s.token || usedLink.current) return;
    const fromLink = fromParameters(params);
    if (fromLink) {
      usedLink.current = true;
      void send(fromLink);
    }
  }, [s.ready, s.token, params, send]);

  const again = () => {
    read.current = false;
    setState({ kind: "reading" });
  };
  const seeQueue = (entryIds: string[] = []) =>
    entryIds.length === 1 && entryIds[0]
      ? router.replace({ pathname: "/fila/[entryId]", params: { entryId: entryIds[0] } })
      : router.replace("/inicio");

  if (s.ready && !s.token)
    return (
      <Screen
        back={false}
        actions={
          <>
            <Button text="entrar" onPress={() => router.replace("/entrar")} />
            <Button variant="text" text="criar conta" onPress={() => router.replace("/boas-vindas")} />
          </>
        }
      >
        <Banner
          kind="notice"
          title="entre na sua conta"
          text="para confirmar a chegada, entre no app e leia o QR da TV de novo."
          style={{ marginTop: 8 }}
        />
      </Screen>
    );

  if (state.kind === "error")
    return (
      <Result
        title="não deu certo"
        lines={[state.text, "se continuar, peça ajuda na recepção: eles marcam a sua presença."]}
        actions={
          <>
            <Button text="ler de novo" icon={QrCode} onPress={again} />
            <Button text="ver minha fila" variant="secondary" onPress={() => seeQueue()} />
          </>
        }
      />
    );

  if (state.kind === "end") {
    const now = Date.now();
    // Calculado aqui, e não no envio: pelo link do QR, a conta (o nome) pode chegar depois da leitura.
    const v = checkInView({ ...state, account: s.account?.name ?? null, now });
    if (v.kind === "arrived") {
      const entries = v.entryIds.flatMap((id) => state.mine.filter((e) => e.entryId === id && e.ticket));
      return (
        <Result
          celebrate
          title={v.title}
          lines={v.lines}
          actions={<Button text="ver minha fila" icon={House} onPress={() => seeQueue(v.entryIds)} />}
        >
          {entries.map((en) => (
            <ArrivedTicket key={en.entryId} en={en} now={now} />
          ))}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              padding: 12,
              borderRadius: 14,
              borderWidth: 2,
              borderColor: "#c9ddf1",
              backgroundColor: COLOR.primary50,
            }}
          >
            <Eye size={18} color={COLOR.primary900} strokeWidth={2.4} />
            <Text style={{ flex: 1, fontFamily: FONT.extra, fontSize: 16, lineHeight: 22, color: COLOR.primary900 }}>
              quando a senha aparecer na TV, é a sua vez. avisamos aqui também.
            </Text>
          </View>
        </Result>
      );
    }
    if (v.kind === "reception") {
      return (
        <Result
          celebrate
          title="passe na recepção"
          lines={[
            "é só na primeira vez.",
            "nas próximas, basta ler o QR.",
            ...(v.others ? ["os outros já entraram na fila."] : []),
          ]}
          actions={<Button text="ver minha fila" icon={House} onPress={() => seeQueue()} />}
        >
          <View style={[RAISED, { padding: 18, gap: 10 }]}>
            <Text style={{ fontFamily: FONT.extra, fontSize: 19, lineHeight: 25, color: COLOR.ink }}>
              leve para mostrar
            </Text>
            {v.bring.map((t, i) => {
              const Icon = i === v.bring.length - 1 ? Ticket : IdCard;
              return (
                <View key={t} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Icon size={18} color={COLOR.action} strokeWidth={2.4} />
                  <Text style={{ flex: 1, fontFamily: FONT.regular, fontSize: 18, lineHeight: 24, color: COLOR.ink }}>
                    {t}
                  </Text>
                </View>
              );
            })}
          </View>
        </Result>
      );
    }
    if (v.kind === "other_unit") {
      const en = v.entry;
      const row = rowFor(entrySituation(en, now));
      return (
        <Result
          title="sua senha não é desta unidade"
          lines={v.lines}
          actions={<Button text="ler de novo" icon={QrCode} onPress={again} />}
          after={<SoftText style={{ textAlign: "center" }}>na dúvida, fale com a recepção.</SoftText>}
        >
          <TappableArea
            label={`abrir a ${en.unit}`}
            onPress={() => router.push({ pathname: "/unidade/[id]", params: { id: en.unitId } })}
            style={(pressed) => ({
              ...RAISED,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              padding: 14,
              backgroundColor: pressed ? COLOR.primary50 : COLOR.surface,
            })}
          >
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: COLOR.primary50,
              }}
            >
              {row.box ? (
                <Text style={{ fontFamily: FONT.extra, fontSize: 19, color: COLOR.actionPressed }}>{row.box}</Text>
              ) : (
                <Ticket size={22} color={COLOR.action} strokeWidth={2.4} />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONT.extra, fontSize: 17, lineHeight: 23, color: COLOR.ink }}>
                {en.queue.toLowerCase()}
              </Text>
              <SoftText style={{ fontSize: 16, lineHeight: 22 }}>
                {en.unit}
                {en.session ? `, a partir das ${hour(en.session.start, en.timeZone)}` : ""}
              </SoftText>
            </View>
            <Navigation size={20} color={COLOR.action} strokeWidth={2.4} />
          </TappableArea>
        </Result>
      );
    }
    return (
      <Result
        title="nenhuma senha aqui agora"
        lines={["confira se é a unidade certa e se o seu atendimento é hoje."]}
        actions={
          <>
            <Button text="ler de novo" icon={QrCode} onPress={again} />
            <Button text="ver minha fila" variant="secondary" onPress={() => seeQueue()} />
          </>
        }
        after={<SoftText style={{ textAlign: "center" }}>na dúvida, fale com a recepção.</SoftText>}
      />
    );
  }

  const sending = state.kind === "sending" || (!usedLink.current && Boolean(fromParameters(params)));
  return (
    <Screen
      background={COLOR.primary900}
      seamless
      top={false}
      actions={
        <>
          {!permission?.granted ? (
            // Negou de vez: o pedido não aparece mais; só os ajustes do celular liberam a câmera.
            permission && !permission.canAskAgain ? (
              <Button text="liberar a câmera nos ajustes" onPress={() => void Linking.openSettings()} />
            ) : (
              <Button text="permitir a câmera" onPress={() => void requestPermission()} />
            )
          ) : null}
          <Button
            variant="white"
            text={cannotRead ? "esconder a ajuda" : "não consigo ler o QR"}
            onPress={() => setCannotRead(!cannotRead)}
          />
        </>
      }
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: -4 }}>
        <TappableArea
          label="voltar"
          onPress={() => (router.canGoBack() ? router.back() : seeQueue())}
          style={(pressed) => ({ padding: 4, borderRadius: 999, opacity: pressed ? 0.5 : 1 })}
        >
          <ChevronLeft size={30} color="#ffffff" strokeWidth={2.5} />
        </TappableArea>
        <Text style={{ fontFamily: FONT.extra, fontSize: 18, lineHeight: 24, ...white }}>cheguei na unidade</Text>
      </View>
      <Text style={{ fontFamily: FONT.extra, fontSize: 28, lineHeight: 34, marginTop: 8, ...white }}>
        {sending ? "confirmando sua chegada…" : "aponte para o QR da TV"}
      </Text>
      <Text style={{ fontFamily: FONT.regular, fontSize: 19, lineHeight: 26, ...white }}>
        fica na TV da sala de espera ou na recepção.
      </Text>
      <View style={{ alignSelf: "center", width: 270, height: 270, marginTop: 8 }}>
        <View
          style={{
            flex: 1,
            margin: 5,
            borderRadius: 20,
            overflow: "hidden",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(255,255,255,0.06)",
          }}
        >
          {permission?.granted && !sending ? (
            <CameraView
              style={{ width: "100%", height: "100%" }}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={({ data }) => {
                const qr = readQr(data);
                if (qr) void send(qr);
              }}
            />
          ) : sending ? (
            <ActivityIndicator size="large" color="#ffffff" />
          ) : (
            <View style={{ alignItems: "center", gap: 12, padding: 16 }}>
              <Camera size={48} color="#cfe2f6" strokeWidth={2} />
              <Text style={{ fontFamily: FONT.semi, fontSize: 17, lineHeight: 24, textAlign: "center", ...white }}>
                a câmera aparece aqui
              </Text>
            </View>
          )}
        </View>
        <AimCorners />
      </View>
      {cannotRead ? (
        <Text style={{ fontFamily: FONT.regular, fontSize: 18, lineHeight: 28, textAlign: "center", ...white }}>
          sem problema: peça ajuda na recepção. eles marcam a sua presença.
        </Text>
      ) : null}
    </Screen>
  );
}

/** Os cantos de mira da câmera, no lugar do quadrado branco. */
function AimCorners() {
  const arm = 64;
  const line = { position: "absolute" as const, width: arm, height: arm, borderColor: "#ffffff" };
  return (
    <View pointerEvents="none" style={{ position: "absolute", inset: 0 }}>
      <View style={{ ...line, top: 0, left: 0, borderTopWidth: 5, borderLeftWidth: 5, borderTopLeftRadius: 24 }} />
      <View style={{ ...line, top: 0, right: 0, borderTopWidth: 5, borderRightWidth: 5, borderTopRightRadius: 24 }} />
      <View
        style={{ ...line, bottom: 0, left: 0, borderBottomWidth: 5, borderLeftWidth: 5, borderBottomLeftRadius: 24 }}
      />
      <View
        style={{ ...line, bottom: 0, right: 0, borderBottomWidth: 5, borderRightWidth: 5, borderBottomRightRadius: 24 }}
      />
    </View>
  );
}

/**
 * Um resultado do check-in: tudo no cinza-claro da aba "hoje", o Dr. Lino em cima, o título curto, as frases
 * centradas e o cartão (bilhete ou o que falta).
 */
function Result({
  title,
  lines,
  actions,
  after,
  children,
  celebrate = false,
}: {
  /** A leitura deu certo (chegou, ou passe na recepção): o resultado entra crescendo, a senha logo depois. */
  celebrate?: boolean;
  title: string;
  lines: string[];
  actions: ReactNode;
  after?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Screen
      back={false}
      background={TODAY_BACKGROUND}
      seamless
      actions={
        <>
          {actions}
          {after}
        </>
      }
    >
      <Appear key={celebrate ? "pop" : "still"} still={!celebrate} style={{ alignItems: "center", gap: 6 }}>
        <Mascot size={110} frame={false} />
        <Text
          accessibilityRole="header"
          style={{ fontFamily: FONT.extra, fontSize: 28, lineHeight: 34, color: COLOR.ink, textAlign: "center" }}
        >
          {title}
        </Text>
        {lines.map((l) => (
          <Text
            key={l}
            style={{ fontFamily: FONT.regular, fontSize: 18, lineHeight: 25, color: "#3f4647", textAlign: "center" }}
          >
            {l}
          </Text>
        ))}
      </Appear>
      <Appear still={!celebrate} delay={MOTION.stagger} style={{ gap: 16 }}>
        {children}
      </Appear>
    </Screen>
  );
}
