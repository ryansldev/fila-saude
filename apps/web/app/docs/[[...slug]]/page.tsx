import type { OpenAPIPageData } from "fumadocs-openapi/server";
import { createRelativeLink } from "fumadocs-ui/mdx";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocArticle } from "@/components/doc-shell/article";
import { OpenAPIPage } from "@/components/docs/api-page";
import { getMDXComponents } from "@/components/docs/mdx";
import { docsPlace } from "@/lib/docs-nav";
import { source } from "@/lib/source";

export default async function Page(props: PageProps<"/docs/[[...slug]]">) {
  const { slug } = await props.params;
  const page = source.getPage(slug);
  if (!page) notFound();

  // A referência de uma versão da API (AD-068): a página vem do documento OpenAPI, na largura toda.
  if (page.type !== "docs") {
    const api = page.data as unknown as OpenAPIPageData;
    const place = docsPlace(page.url);
    return (
      <DocArticle crumbs={place.crumbs} title={api.title} prev={place.prev} next={place.next} wide>
        <div className="prose docs-prose">
          <OpenAPIPage {...api.getOpenAPIPageProps()} />
        </div>
      </DocArticle>
    );
  }

  const MDX = page.data.body;
  // A introdução traz o próprio herói (título, fala do Dr. Lino e botões); as outras, a trilha e o título.
  const hero = page.data.hero === true;
  const place = docsPlace(page.url, page.data.section);
  return (
    <DocArticle
      crumbs={hero ? undefined : place.crumbs}
      title={hero ? undefined : page.data.title}
      lead={hero ? undefined : page.data.description}
      prev={place.prev}
      next={place.next}
      wide={page.data.full}
    >
      <div className="prose docs-prose docs-guide">
        <MDX components={getMDXComponents({ a: createRelativeLink(source, page) })} />
      </div>
    </DocArticle>
  );
}

export function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata(props: PageProps<"/docs/[[...slug]]">): Promise<Metadata> {
  const { slug } = await props.params;
  const page = source.getPage(slug);
  if (!page) notFound();
  return { title: page.data.title, description: page.data.description };
}
