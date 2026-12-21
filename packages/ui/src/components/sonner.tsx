"use client";

import { CircleCheckIcon, InfoIcon, Loader2Icon, OctagonXIcon, TriangleAlertIcon } from "lucide-react";
import { Toaster as Sonner, type ToasterProps, toast } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      position="bottom-right"
      visibleToasts={3}
      closeButton
      containerAriaLabel="Avisos"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
        },
        closeButtonAriaLabel: "Fechar aviso",
      }}
      {...props}
    />
  );
};

/**
 * Avisos (AD-087, regra B): o resultado de uma ação (`ok`, 6 s) e a informação que chega sozinha (`info`, 8 s). O erro
 * fica onde a pessoa agiu, nunca aqui. O mesmo aviso de novo troca o antigo (o texto é o id), e o tempo recomeça.
 */
const notify = {
  ok: (text: string) => toast.success(text, { id: `ok:${text}`, duration: 6_000 }),
  info: (text: string) => toast.info(text, { id: `info:${text}`, duration: 8_000 }),
};

export { notify, Toaster };
