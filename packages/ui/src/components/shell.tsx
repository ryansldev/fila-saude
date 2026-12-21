import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { Avatar, AvatarFallback } from "@fila-saude/ui/components/avatar";
import { cn } from "@fila-saude/ui/lib/utils";
import type * as React from "react";

/**
 * A casca das telas da equipe: o menu à esquerda, no branco (ele fica um nível acima), e o conteúdo num quadro
 * cinza-claro de cantos redondos, solto da borda, que rola sozinho (o menu fica parado); os cartões brancos se
 * destacam no quadro. Quem usa decide o que vai no menu (marca, unidade, grupos, a pessoa, o botão de recolher) e no
 * conteúdo.
 */
function Shell({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="shell" className={cn("flex h-dvh shrink-0 bg-sidebar p-2 pl-0", className)} {...props} />;
}

/**
 * O menu. `collapsed` o recolhe para uma coluna de ícones: os títulos dos grupos e o nome da pessoa somem, e quem
 * usa esconde o texto de cada item com `group-data-[collapsed=true]/sidebar:sr-only` (o nome continua para o leitor
 * de tela).
 */
function ShellSidebar({
  className,
  collapsed = false,
  ...props
}: React.ComponentProps<"aside"> & { collapsed?: boolean }) {
  return (
    <aside
      data-slot="shell-sidebar"
      data-collapsed={collapsed}
      className={cn(
        "group/sidebar flex h-full shrink-0 flex-col gap-4 bg-sidebar py-3 text-sidebar-foreground transition-[width] duration-200 ease-(--ds-ease-out) motion-reduce:transition-none",
        collapsed ? "w-16" : "w-64",
        className,
      )}
      {...props}
    />
  );
}

function ShellMain({ className, ...props }: React.ComponentProps<"main">) {
  return (
    <main
      data-slot="shell-main"
      className={cn(
        "relative flex min-w-0 flex-1 flex-col gap-6 overflow-y-auto rounded-xl border border-border bg-neutral-50 px-8 py-7 *:shrink-0",
        className,
      )}
      {...props}
    />
  );
}

/** A lista de páginas: um `<nav>` com grupos. Serve ao menu do painel e ao das docs. */
function NavMenu({ className, ...props }: React.ComponentProps<"nav">) {
  return <nav data-slot="nav-menu" className={cn("flex flex-col gap-6", className)} {...props} />;
}

function NavGroup({
  title,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> & { title?: React.ReactNode }) {
  return (
    <div data-slot="nav-group" className={cn("flex flex-col gap-0.5", className)} {...props}>
      {title ? (
        <div className="mb-1.5 truncate px-2.5 text-sm font-semibold text-foreground group-data-[collapsed=true]/sidebar:sr-only">
          {title}
        </div>
      ) : null}
      {children}
    </div>
  );
}

/**
 * Uma página no menu. Passe o link do framework em `render` (ex.: `render={<Link href="/filas" />}`) e marque a
 * página aberta com `current`: fundo cinza, texto escuro e `aria-current="page"`.
 */
function NavItem({
  className,
  current = false,
  render,
  ...props
}: useRender.ComponentProps<"a"> & { current?: boolean }) {
  return useRender({
    defaultTagName: "a",
    props: mergeProps<"a">(
      {
        "aria-current": current ? "page" : undefined,
        className: cn(
          "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-base text-neutral-600 transition-colors outline-none hover:bg-neutral-100 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 [&_svg]:size-4 [&_svg]:shrink-0",
          current && "bg-neutral-100 font-medium text-foreground",
          className,
        ),
      },
      props,
    ),
    render,
    state: { slot: "nav-item", current },
  });
}

/**
 * O topo de cada tela: o nome, uma linha dizendo para que ela serve e, à direita, as ações principais (no máximo
 * um botão cheio).
 */
function PageHeader({
  title,
  description,
  actions,
  className,
  ...props
}: Omit<React.ComponentProps<"header">, "title"> & {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header
      data-slot="page-header"
      className={cn("flex flex-wrap items-end justify-between gap-4", className)}
      {...props}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
        {description ? <p className="max-w-2xl text-base text-neutral-600">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/** A pessoa no pé do menu: as iniciais, o nome, uma linha de apoio (o login) e uma ação (sair). */
function ShellUser({
  name,
  detail,
  action,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & { name: string; detail?: string; action?: React.ReactNode }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <div
      data-slot="shell-user"
      className={cn(
        "mx-3 flex items-center gap-3 rounded-lg border border-border bg-card p-3",
        "group-data-[collapsed=true]/sidebar:mx-2 group-data-[collapsed=true]/sidebar:flex-col group-data-[collapsed=true]/sidebar:gap-1 group-data-[collapsed=true]/sidebar:border-transparent group-data-[collapsed=true]/sidebar:bg-transparent group-data-[collapsed=true]/sidebar:p-1",
        className,
      )}
      {...props}
    >
      <Avatar>
        <AvatarFallback className="bg-brand-50 font-medium text-brand-700">{initials}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1 group-data-[collapsed=true]/sidebar:sr-only">
        <p className="truncate text-sm font-medium text-foreground">{name}</p>
        {detail ? <p className="truncate text-sm text-neutral-600">{detail}</p> : null}
      </div>
      {action}
    </div>
  );
}

export { NavGroup, NavItem, NavMenu, PageHeader, Shell, ShellMain, ShellSidebar, ShellUser };
