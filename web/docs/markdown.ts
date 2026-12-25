import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Marked } from 'marked';
import { esc } from '../pages/html.ts';

export interface Heading {
  id: string;
  text: string;
  level: number;
}

export interface Rendered {
  title: string;
  /** The first paragraph, without markup. */
  description: string;
  html: string;
  headings: Heading[];
  /** Plain text under each heading, for the search. */
  sections: { id: string; heading: string; text: string }[];
  /** Addresses of links to other pages of the guide, as written. */
  links: string[];
}

export const slugify = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const COMMENT: Record<string, RegExp> = { bash: /#.*/, sh: /#.*/, python: /#.*/, js: /\/\/.*|\/\*[\s\S]*?\*\//, ts: /\/\/.*|\/\*[\s\S]*?\*\//, php: /\/\/.*/, text: /(?!)/ };

/** Colours strings and comments only: enough to find the values one has to change. */
export function highlight(code: string, language: string): string {
  const comment = COMMENT[language] ?? /(?!)/;
  const strings = language === 'bash' || language === 'sh' ? /"[^"\n]*"/ : /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/;
  const token = new RegExp(`(${strings.source})(\\s*:)?|((?:^|(?<=\\s))(?:${comment.source}))`, 'gm');
  let html = '';
  let last = 0;
  for (const match of code.matchAll(token)) {
    const [whole, string, colon, remark] = match;
    html += esc(code.slice(last, match.index));
    if (remark) html += `<i>${esc(remark)}</i>`;
    else html += colon ? `<b>${esc(string!)}</b>${colon}` : `<span>${esc(string!)}</span>`;
    last = match.index + whole.length;
  }
  return html + esc(code.slice(last));
}

const LANGUAGES: Record<string, string> = { bash: 'Terminal', sh: 'Terminal', json: 'JSON', js: 'JavaScript', ts: 'TypeScript', python: 'Python', php: 'PHP', http: 'HTTP', csv: 'CSV' };

export const codeBlock = (code: string, language: string, copy: string, caption = '') =>
  `<figure class="code-block"><figcaption>${esc(caption || (LANGUAGES[language] ?? language))}<button type="button" class="copy" hidden>${esc(copy)}</button></figcaption><pre tabindex="0"><code>${highlight(code.trimEnd(), language)}</code></pre></figure>`;

/** Code kept in a real file, so that the guide shows what the tests run. */
function included(root: string, path: string): string {
  // The sample template lives one folder deeper than those of the project.
  return readFileSync(join(root, path), 'utf8').replaceAll('\r\n', '\n').replaceAll("'../../../src/", "'../../src/");
}

export interface MarkdownOptions {
  root: string;
  /** Turns the name of a page into its address. */
  hrefOf(page: string): string;
  copy: string;
}

export function renderMarkdown(source: string, { root, hrefOf, copy }: MarkdownOptions): Rendered {
  const headings: Heading[] = [];
  const sections: Rendered['sections'] = [{ id: '', heading: '', text: '' }];
  const links: string[] = [];
  let title = '';
  let description = '';
  const plain = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const note = (html: string) => { sections.at(-1)!.text += ` ${plain(html)}`; };
  /** Pictures are written with their place in the repository, so that they also show where the files are read as they are. */
  const asset = (href: string) => {
    if (!href.startsWith('../../web/assets/')) throw new Error(`Pictures live in web/assets: ${href}`);
    return href.slice('../../web'.length);
  };
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens);
        const text = plain(html);
        if (depth === 1) {
          title = text;
          return `<h1>${html}</h1>\n`;
        }
        const id = slugify(text);
        headings.push({ id, text, level: depth });
        sections.push({ id, heading: text, text: '' });
        return `<h${depth} id="${id}"><a href="#${id}">${html}</a></h${depth}>\n`;
      },
      paragraph({ tokens }) {
        const html = this.parser.parseInline(tokens);
        if (/^(<(img|video)\b[^>]*>(<\/video>)?\s*)+$/.test(html)) return `<div class="shots">${html}</div>\n`;
        if (!description) description = plain(html);
        note(html);
        return `<p>${html}</p>\n`;
      },
      listitem(item) {
        const html = this.parser.parse(item.tokens);
        note(html);
        return `<li>${html}</li>\n`;
      },
      table({ header, rows }) {
        const cells = (row: typeof header, tag: string) => row.map((cell, i) => `<${tag}${tag === 'td' && i ? ` data-label="${esc(plain(this.parser.parseInline(header[i]!.tokens)))}"` : ''}>${this.parser.parseInline(cell.tokens)}</${tag}>`).join('');
        const body = rows.map((row) => `<tr>${cells(row, 'td')}</tr>`).join('');
        note(body.replaceAll('</td>', ' </td>'));
        return `<div class="table" tabindex="0"><table><thead><tr>${cells(header, 'th')}</tr></thead><tbody>${body}</tbody></table></div>\n`;
      },
      link({ href, tokens }) {
        const text = this.parser.parseInline(tokens);
        // A picture that leads to a video is its cover.
        const [cover] = tokens;
        if (cover?.type === 'image' && href.endsWith('.mp4')) {
          return `<video src="${esc(asset(href))}" poster="${esc(asset(cover.href))}" aria-label="${esc(cover.text)}" controls playsinline preload="none"></video>`;
        }
        if (/^(https?:|#)/.test(href)) return `<a href="${esc(href)}">${text}</a>`;
        links.push(href);
        return `<a href="${esc(hrefOf(href))}">${text}</a>`;
      },
      image({ href, text }) {
        const ratio = /-(916|45|11)-\d+\.webp$/.exec(href)?.[1];
        return `<img src="${esc(asset(href))}" alt="${esc(text)}"${ratio ? ` class="r${ratio}" loading="lazy"` : ''}>`;
      },
      code({ text, lang = '' }) {
        const [language = 'text', option = ''] = lang.split(' ');
        const file = /^file=(.+)$/.exec(option)?.[1];
        return codeBlock(file ? included(root, file) : text, language, copy, file?.split('/').at(-1));
      },
    },
  });
  const html = marked.parse(source, { async: false });
  return { title, description, html, headings, sections, links };
}
