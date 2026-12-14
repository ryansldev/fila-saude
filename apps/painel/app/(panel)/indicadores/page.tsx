import { Suspense } from "react";
import { IndicatorsView } from "./indicators-view";

// O período vem do endereço (`useSearchParams`): a tela fica num Suspense, como pede o Next.
export default function IndicatorsPage() {
  return (
    <Suspense>
      <IndicatorsView />
    </Suspense>
  );
}
