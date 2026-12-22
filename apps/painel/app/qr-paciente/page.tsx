"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { PatientScreen, useUnitQr } from "@/components/qr/patient-screen";
import { useMe } from "@/lib/session";

/** QR de entrada, a tela do paciente, no monitor do balcão. Aberta pela equipe, com a sessão dela. */
export default function PatientQr() {
  const router = useRouter();
  const me = useMe();
  useEffect(() => {
    if (me.state === "anonymous") router.replace("/login");
  }, [me.state, router]);
  const data = useUnitQr();
  return (
    <main>
      <PatientScreen data={data} className="min-h-screen" />
    </main>
  );
}
