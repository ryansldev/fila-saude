import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Junta classes do Tailwind; em conflito, vence a última. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
