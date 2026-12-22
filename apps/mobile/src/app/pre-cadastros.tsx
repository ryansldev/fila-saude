import type { MyPreRegistration } from "@fila-saude/schemas/pre-registration";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { IdCard } from "@/components/pre-registration";
import { Badge, Banner, Loading, Screen, Small, SoftText, Title } from "@/components/ui";
import { properName } from "@/lib/account";
import { PRE_REGISTRATION_TEXT } from "@/lib/pre-registration";
import { useSession } from "@/lib/session";
import { errorNotice } from "@/lib/texts";

/** Aba conta: os pré-cadastros enviados, com o ID para a recepção (RN-PRE-02, RNF-LGPD-06). */
export default function PreRegistrations() {
  const s = useSession();
  const [list, setList] = useState<MyPreRegistration[] | null>(null);
  const [error, setError] = useState<{ title: string; text: string } | null>(null);
  const load = useCallback(async () => {
    try {
      setList(await s.api.get<MyPreRegistration[]>(`/v1/municipalities/${s.municipality}/pre-registrations`));
      setError(null);
    } catch (err) {
      setError(errorNotice(err, "confira a conexão e tente de novo."));
    }
  }, [s.api, s.municipality]);
  useEffect(() => {
    if (s.token && s.municipality) void load();
  }, [load, s.token, s.municipality]);

  return (
    <Screen>
      <Title>pré-cadastros</Title>
      {error ? (
        <Banner
          kind="danger"
          title={error.title}
          text={error.text}
          action={{ text: "tentar de novo", loading: false, onPress: load }}
        />
      ) : s.municipality && list === null ? (
        <Loading />
      ) : !list?.length ? (
        <SoftText>nenhum ainda. quando uma unidade pedir, a gente avisa na hora da inscrição.</SoftText>
      ) : (
        list.map((p) => {
          const t = PRE_REGISTRATION_TEXT[p.state];
          return (
            <View key={p.code} style={{ gap: 10, marginBottom: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Title style={{ flex: 1, fontSize: 20, lineHeight: 26 }}>{properName(p.person)}</Title>
                <Badge text={t.badge} tone={t.tone} />
              </View>
              <Small>{p.unit}</Small>
              <SoftText>{t.text}</SoftText>
              {p.state === "sent" ? <IdCard code={p.code} /> : null}
            </View>
          );
        })
      )}
    </Screen>
  );
}
