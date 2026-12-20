import type { Folder, Node, Root } from "fumadocs-core/page-tree";
import { findNeighbour, findPath } from "fumadocs-core/page-tree";
import type { Crumb, NavGroup, NavItem, NavTab, PagerLink } from "@/components/doc-shell/types";
import { source } from "@/lib/source";

// A árvore do Fumadocs na casca das docs (`components/doc-shell`): cada pasta-raiz (os guias e cada versão da
// API) é uma aba; nela, os separadores e as pastas viram os grupos do menu lateral.

const item = (n: Node & { type: "page" }): NavItem => ({ title: n.name, href: n.url, icon: n.icon });

function pagesOf(nodes: Node[]): (Node & { type: "page" })[] {
  return nodes.flatMap((n) =>
    n.type === "page" ? [n] : n.type === "folder" ? [...(n.index ? [n.index] : []), ...pagesOf(n.children)] : [],
  );
}

function groupsOf(folder: Folder): NavGroup[] {
  const groups: NavGroup[] = [];
  // O grupo que recebe as páginas soltas: o do último separador (ou um sem título, no começo).
  const open = (title?: NavGroup["title"]) => {
    const g: NavGroup = { title, items: [] };
    groups.push(g);
    return g;
  };
  let current: NavGroup | null = null;
  if (folder.index) {
    current = open();
    current.items.push(item(folder.index));
  }
  for (const n of folder.children) {
    if (n.type === "separator") current = open(n.name);
    else if (n.type === "folder") {
      open(n.name).items.push(...pagesOf([n]).map(item));
      current = null;
    } else {
      current ??= open();
      current.items.push(item(n));
    }
  }
  return groups.filter((g) => g.items.length > 0);
}

// As pastas-raiz em qualquer nível (a referência fica em `api/v{n}`), na ordem da árvore.
function rootsIn(nodes: Node[]): Folder[] {
  return nodes.flatMap((n) => (n.type !== "folder" ? [] : n.root ? [n] : rootsIn(n.children)));
}
const roots = () => rootsIn(source.getPageTree().children);

export function docsTabs(): NavTab[] {
  return roots().map((f) => {
    const urls = pagesOf([f]).map((p) => p.url);
    return { title: f.name, href: urls[0] ?? "/docs", paths: urls, groups: groupsOf(f) };
  });
}

/** A trilha, o anterior e o próximo de uma página, dentro da aba dela. */
export function docsPlace(url: string, section?: string) {
  const tree = source.getPageTree();
  const path = findPath(tree.children, (n) => n.type === "page" && n.url === url) ?? [];
  const all = path.filter((n): n is Folder => n.type === "folder");
  // A trilha começa na aba (a pasta-raiz): as pastas acima dela só organizam os arquivos.
  const folders = all.slice(
    Math.max(
      0,
      all.findIndex((f) => f.root),
    ),
  );
  const tab = folders.find((f) => f.root);
  const crumbs: Crumb[] = [{ title: "Docs", href: "/docs" }, ...folders.map((f) => ({ title: f.name }))];
  if (section) crumbs.push({ title: section });
  const scope: Root = tab
    ? { name: tab.name, children: tab.index ? [tab.index, ...tab.children] : tab.children }
    : tree;
  const { previous, next } = findNeighbour(scope, url);
  const link = (n: typeof previous): PagerLink | null => (n ? { title: n.name, href: n.url } : null);
  return { crumbs, prev: link(previous), next: link(next) };
}
