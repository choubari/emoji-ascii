import { marked } from 'marked';
import { useEffect, useMemo } from 'react';
import { Link } from '../router';
import { CopyButton } from '../ui';

// The docs live as Markdown at the repository root, so they read the same on
// GitHub and here. Order and titles come from each file's first heading.
const files = import.meta.glob('../../../../docs/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export interface Page {
  /** The Markdown file name, for the GitHub link. */
  file: string;
  slug: string;
  title: string;
  order: number;
  body: string;
}

export const PAGES: Page[] = Object.entries(files)
  .map(([path, body]) => {
    const name = path.split('/').pop()!.replace(/\.md$/, '');
    const [, num, slug] = /^(\d+)-(.+)$/.exec(name) ?? [, '99', name];
    const title = /^#\s+(.+)$/m.exec(body)?.[1] ?? slug!;
    return { file: path.split('/').pop()!, slug: slug!, title, order: Number(num), body };
  })
  .sort((a, b) => a.order - b.order);

const SITE = 'https://ascii.choubari.com';

marked.use({
  renderer: {
    // Docs link to each other as `./02-api.md`; route those inside the app.
    link({ href, text }) {
      // Docs are written for GitHub too, so they link to the live site by its
      // full address; inside the site those links become in-app navigation.
      const local = href.startsWith(SITE) ? href.slice(SITE.length) || '/' : href;
      const doc = /^\.\/\d+-([\w-]+)\.md(#.*)?$/.exec(local);
      const to = doc ? `/docs/${doc[1]}${doc[2] ?? ''}` : local;
      const external = /^https?:/.test(to);
      return `<a href="${to}"${external ? ' target="_blank" rel="noreferrer"' : ' data-internal'}>${text}</a>`;
    },
    heading({ tokens, depth }) {
      const text = this.parser.parseInline(tokens);
      const id = text.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '');
      return `<h${depth} id="${id}"><a href="#${id}" class="anchor" aria-hidden="true">#</a>${text}</h${depth}>`;
    },
  },
});

export function Docs({ slug }: { slug: string | undefined }) {
  const page = PAGES.find((p) => p.slug === slug) ?? PAGES[0]!;
  const html = useMemo(() => marked.parse(page.body, { async: false }) as string, [page]);

  useEffect(() => {
    document.title = `${page.title} · emoji-ascii`;
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [page]);

  const index = PAGES.indexOf(page);
  const prev = PAGES[index - 1];
  const next = PAGES[index + 1];

  return (
    <div className="docs">
      <nav className="docs-nav" aria-label="Documentation">
        {PAGES.map((p) => (
          <Link key={p.slug} to={`/docs/${p.slug}`} className={p === page ? 'active' : ''}>
            {p.title}
          </Link>
        ))}
      </nav>
      <div className="docs-main">
        <div className="docs-actions">
          <CopyButton text={page.body} label="Copy page as Markdown" className="small" />
          <a
            className="btn small ghost"
            href={`https://github.com/choubari/emoji-ascii/blob/main/docs/${page.file}`}
            target="_blank"
            rel="noreferrer"
          >
            View on GitHub
          </a>
        </div>
        <article className="prose" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      <footer className="docs-pager">
        {prev ? <Link to={`/docs/${prev.slug}`}>← {prev.title}</Link> : <span />}
        {next ? <Link to={`/docs/${next.slug}`}>{next.title} →</Link> : <span />}
      </footer>
    </div>
  );
}
