import { maskPostalCode } from "@fila-saude/schemas/masks";
import { type MyPreRegistration, NEIGHBORHOOD_MAX, STREET_MAX } from "@fila-saude/schemas/pre-registration";
import type { SignUpInput } from "@fila-saude/schemas/queue";
import { CameraView, useCameraPermissions } from "expo-camera";
import { File } from "expo-file-system";
import { Lock, Trash2 } from "lucide-react-native";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { Image, Linking, Platform, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Banner, Button, COLOR, Field, FONT, LinoBubble, Pill, Screen, Small } from "@/components/ui";
import { type AddressForm, addressErrors, EMPTY_ADDRESS, preRegistrationBody } from "@/lib/pre-registration";
import { useSession } from "@/lib/session";
import { errorMessage } from "@/lib/texts";

const FIELDS = [
  { id: "postalCode", label: "CEP", keyboardType: "number-pad", maxLength: 9, placeholder: "00000-000" },
  { id: "street", label: "rua", autoCapitalize: "words", maxLength: STREET_MAX },
  { id: "number", label: "número", maxLength: 10 },
  { id: "complement", label: "complemento (se tiver)", maxLength: 60 },
  { id: "neighborhood", label: "bairro", autoCapitalize: "words", maxLength: NEIGHBORHOOD_MAX },
  { id: "susCard", label: "número do cartão SUS (se tiver)", keyboardType: "number-pad", maxLength: 18 },
] as const;

/** A câmera sempre grava a foto num arquivo do aparelho: apaga logo, para o documento não ficar lá. */
function forget(uri: string) {
  if (Platform.OS === "web") return;
  try {
    new File(uri).delete();
  } catch {
    // Já não existe, ou o aparelho não deixou: não impede o envio.
  }
}

/** RN-PRE-01: o endereço, a foto do documento e o envio. A foto fica só na memória até ser enviada. */
export function PreRegistrationSteps({
  unitId,
  forWhom,
  name,
  linked,
  progress,
  onBack,
  onSent,
}: {
  unitId: string;
  forWhom: SignUpInput["forWhom"];
  /** O primeiro nome de outra pessoa; `null` para a própria conta. */
  name: string | null;
  linked: boolean;
  progress: { current: number; total: number };
  onBack: () => void;
  onSent: (p: MyPreRegistration) => void;
}) {
  const s = useSession();
  const [form, setForm] = useState<AddressForm>(EMPTY_ADDRESS);
  const [tried, setTried] = useState(false);
  const [step, setStep] = useState<"address" | "photo">("address");
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [photo, setPhoto] = useState<{ uri: string; base64: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errors = addressErrors(form);
  // Quem saiu durante o envio (voltou ou fechou) não é inscrito quando ele termina.
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  if (step === "address")
    return (
      <Screen
        progress={progress}
        onBack={onBack}
        actions={
          <Button
            text="continuar"
            onPress={() => {
              setTried(true);
              if (Object.keys(errors).length === 0) setStep("photo");
            }}
          />
        }
      >
        <LinoBubble
          text={
            name
              ? `esta unidade pede um cadastro. é só na primeira vez. onde ${name} mora?`
              : "esta unidade pede um cadastro. é só na primeira vez. onde você mora?"
          }
        />
        {FIELDS.map(({ id, ...extra }) => (
          <Field
            key={id}
            {...extra}
            value={form[id]}
            onChangeText={(t) => setForm({ ...form, [id]: id === "postalCode" ? maskPostalCode(t) : t })}
            error={tried ? errors[id] : undefined}
          />
        ))}
      </Screen>
    );

  async function shoot() {
    setBusy(true);
    setError(null);
    try {
      const p = await camera.current?.takePictureAsync({ base64: true, quality: 0.4, exif: false });
      if (p?.base64) {
        forget(p.uri);
        const uri = p.base64.startsWith("data:") ? p.base64 : `data:image/jpeg;base64,${p.base64}`;
        // A câmera sai da tela; a próxima avisa de novo quando estiver pronta.
        setReady(false);
        setPhoto({ uri, base64: p.base64 });
      } else setError("a foto não saiu. tente de novo.");
    } catch {
      setError("a foto não saiu. tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    if (!photo) return;
    setBusy(true);
    setError(null);
    try {
      const sent = await s.api.post<MyPreRegistration>(
        `/v1/municipalities/${s.municipality}/units/${unitId}/pre-registrations`,
        preRegistrationBody(forWhom, form, photo.base64),
      );
      if (active.current) onSent(sent);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  const blocked = permission && !permission.granted && !permission.canAskAgain;
  return (
    <Screen
      progress={progress}
      onBack={() => {
        if (busy) return;
        if (photo) return setPhoto(null);
        setReady(false);
        setStep("address");
      }}
      actions={
        photo ? (
          <>
            <Button text={linked ? "enviar" : "enviar e concluir"} loading={busy} onPress={() => void send()} />
            <Button text="tirar outra" variant="secondary" disabled={busy} onPress={() => setPhoto(null)} />
          </>
        ) : permission?.granted ? (
          <Button text="tirar a foto" disabled={!ready} loading={busy} onPress={() => void shoot()} />
        ) : blocked ? (
          <Button text="liberar a câmera nos ajustes" onPress={() => void Linking.openSettings()} />
        ) : (
          <Button text="permitir a câmera" onPress={() => void requestPermission()} />
        )
      }
    >
      <LinoBubble
        text={
          photo
            ? "dá para ler o nome e ver o rosto?"
            : name
              ? `agora, uma foto do documento de ${name}: RG, CNH ou certidão de nascimento.`
              : "agora, uma foto do seu documento com foto: RG ou CNH."
        }
      />
      <View
        style={{
          aspectRatio: 3 / 4,
          borderRadius: 20,
          overflow: "hidden",
          borderWidth: 2,
          borderColor: COLOR.line,
          backgroundColor: COLOR.surfaceMuted,
        }}
      >
        {photo ? (
          <Image
            source={{ uri: photo.uri }}
            accessibilityLabel="a foto do documento que você tirou"
            resizeMode="contain"
            style={{ flex: 1 }}
          />
        ) : permission?.granted ? (
          <CameraView ref={camera} style={{ flex: 1 }} facing="back" onCameraReady={() => setReady(true)} />
        ) : null}
      </View>
      {error ? <Banner kind="danger" title="não deu para enviar" text={error} /> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Pill text="só a equipe da unidade vê" Icon={Lock} tone="blue" />
        <Pill text="apagada depois de conferir" Icon={Trash2} tone="blue" />
      </View>
    </Screen>
  );
}

/** RN-PRE-02: o ID para ler em voz alta e em QR. */
export function IdCard({ code }: { code: string }) {
  const { size, data } = QRCode.create(code).modules;
  const path = Array.from(data, (on, i) => (on ? `M${i % size} ${Math.floor(i / size)}h1v1h-1z` : "")).join("");
  return (
    <View
      accessible
      accessibilityLabel={`ID de atendimento: ${[...code].join(" ")}`}
      style={{
        alignItems: "center",
        gap: 10,
        padding: 18,
        borderRadius: 20,
        borderWidth: 2,
        borderBottomWidth: 4,
        borderColor: COLOR.line,
        backgroundColor: COLOR.surface,
      }}
    >
      <Small>ID de atendimento</Small>
      <Text style={{ fontFamily: FONT.extra, fontSize: 34, lineHeight: 42, letterSpacing: 4, color: COLOR.ink }}>
        {code}
      </Text>
      <Svg width={132} height={132} viewBox={`0 0 ${size} ${size}`}>
        <Path d={path} fill={COLOR.ink} />
      </Svg>
    </View>
  );
}
