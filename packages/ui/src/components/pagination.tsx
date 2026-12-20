import { Button } from "@fila-saude/ui/components/button";
import { cn } from "@fila-saude/ui/lib/utils";
import { ChevronLeftIcon, ChevronRightIcon, ChevronsLeftIcon, ChevronsRightIcon } from "lucide-react";
import type * as React from "react";

/**
 * A paginação: primeira, anterior, os números, próxima e última. As setas têm borda (botão secundário compacto);
 * os números são só texto, e a página atual fica no azul claro. Tudo com 32 px, a altura de controle compacto.
 */
function Pagination({ className, ...props }: React.ComponentProps<"nav">) {
  return <nav aria-label="Paginação" data-slot="pagination" className={cn("flex", className)} {...props} />;
}

function PaginationContent({ className, ...props }: React.ComponentProps<"ul">) {
  return <ul data-slot="pagination-content" className={cn("flex items-center gap-1", className)} {...props} />;
}

function PaginationItem({ ...props }: React.ComponentProps<"li">) {
  return <li data-slot="pagination-item" {...props} />;
}

type PaginationLinkProps = { isActive?: boolean } & React.ComponentProps<"a">;

/** Um número de página. */
function PaginationLink({ className, isActive, ...props }: PaginationLinkProps) {
  return (
    <Button
      variant="text"
      size="iconCompact"
      className={cn(
        "ds-num min-w-8 px-1.5 text-sm text-neutral-600 hover:text-foreground",
        isActive && "bg-brand-50 font-semibold text-brand-700 hover:bg-brand-50 hover:text-brand-700",
        className,
      )}
      nativeButton={false}
      render={
        <a aria-current={isActive ? "page" : undefined} data-slot="pagination-link" data-active={isActive} {...props} />
      }
    />
  );
}

type ArrowProps = React.ComponentProps<"a"> & { disabled?: boolean };

function Arrow({
  label,
  icon: Icon,
  disabled,
  className,
  ...props
}: ArrowProps & { label: string; icon: React.ComponentType }) {
  return (
    <Button
      variant="secondary"
      size="iconCompact"
      aria-label={label}
      className={cn("text-neutral-700", disabled && "pointer-events-none opacity-50", className)}
      nativeButton={false}
      render={
        <a aria-disabled={disabled || undefined} data-slot="pagination-link" {...props}>
          <Icon />
        </a>
      }
    />
  );
}

function PaginationFirst(props: ArrowProps) {
  return <Arrow label="Primeira página" icon={ChevronsLeftIcon} {...props} />;
}

function PaginationPrevious(props: ArrowProps) {
  return <Arrow label="Página anterior" icon={ChevronLeftIcon} {...props} />;
}

function PaginationNext(props: ArrowProps) {
  return <Arrow label="Próxima página" icon={ChevronRightIcon} {...props} />;
}

function PaginationLast(props: ArrowProps) {
  return <Arrow label="Última página" icon={ChevronsRightIcon} {...props} />;
}

/** As páginas escondidas entre os números. */
function PaginationEllipsis({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="pagination-ellipsis"
      className={cn("flex size-8 items-center justify-center text-sm text-neutral-600", className)}
      {...props}
    >
      <span aria-hidden>…</span>
      <span className="sr-only">Mais páginas</span>
    </span>
  );
}

export {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationFirst,
  PaginationItem,
  PaginationLast,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
};
