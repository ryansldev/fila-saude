import { notFound } from "next/navigation";

/** A vitrine só existe em desenvolvimento: fora dele, todo endereço daqui é 404 (sem nada do conteúdo). */
export const IS_DEV = process.env.NODE_ENV === "development";

export function devOnly() {
  if (!IS_DEV) notFound();
}
