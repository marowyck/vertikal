/** Photos and music in forms: chosen from the files of the client, sent from the device, or an address. */
import type { MediaField } from '../form.ts';
import { call, type FilePage, type FileView, type Me, texts } from './api.ts';
import { attempt, button, element, fill, notify, openDialog } from './ui.ts';

const { media: m, files: f, common } = texts.panel;
const PREFIX = 'vertikal:file/';
export const ACCEPT = { image: 'image/jpeg,image/png,image/webp', audio: '.mp3,.m4a,.wav,.ogg,audio/mpeg,audio/mp4,audio/wav,audio/ogg' };

const known = new Map<string, Promise<FileView | undefined>>();
let maxFileBytes = Infinity;
export const limitUploads = (me: Me) => (maxFileBytes = me.maxFileBytes);

export const forget = (id: string) => known.delete(id);
function remember(file: FileView): FileView {
  known.set(file.id, Promise.resolve(file));
  return file;
}

/** The file behind a reference. Undefined when it was deleted, or is an address of another site. */
export function fileOf(reference: string): Promise<FileView | undefined> {
  if (!reference.startsWith(PREFIX)) return Promise.resolve(undefined);
  const id = reference.slice(PREFIX.length);
  if (!known.has(id)) known.set(id, call<FileView>('GET', `/v1/files/${encodeURIComponent(id)}`).catch(() => undefined));
  return known.get(id)!;
}

export async function listFiles(kind: string, cursor?: string | null, signal?: AbortSignal): Promise<FilePage> {
  const query = new URLSearchParams({ limit: '48', ...(kind ? { kind } : {}), ...(cursor ? { cursor } : {}) });
  const page = await call<FilePage>('GET', `/v1/files?${query}`, { signal });
  page.files.forEach(remember);
  return page;
}

/** One after the other, so that a phone does not hold them all in memory. Stops at the first problem. */
export async function upload(files: Iterable<File>, onStart: (name: string) => void): Promise<FileView[]> {
  const done: FileView[] = [];
  for (const file of files) {
    onStart(file.name);
    if (file.size > maxFileBytes) throw { code: 'too_large', message: file.name, fields: [] };
    const name = file.name.replace(/[\u0000-\u001f\u007f"\\/<>|:*?]/g, ' ').trim().slice(-120) || 'file';
    done.push(remember(await call<FileView>('POST', `/v1/files?${new URLSearchParams({ name })}`, { body: file })));
  }
  return done;
}

/** The picture of a file, or a sign of what it is. A page may only show pictures kept by Vertikal. */
export function thumbnail(file: Pick<FileView, 'kind' | 'name' | 'thumbnailUrl' | 'url'>): HTMLElement {
  if (file.kind === 'audio') return element('span', { className: 'thumb sound' }, element('i', {}), element('i', {}), element('i', {}), element('i', {}));
  return element('span', { className: 'thumb' }, element('img', { src: file.thumbnailUrl ?? file.url, alt: '', loading: 'lazy' }));
}

/** Opens the files of the client, and gives back what was chosen or sent. */
export function pickMedia(kind: 'image' | 'audio', most: number, onPick: (values: string[]) => void): void {
  const input = element('input', { type: 'file', accept: ACCEPT[kind], multiple: most > 1, className: 'visually-hidden', tabIndex: -1 });
  const status = element('p', { className: 'note' });
  status.setAttribute('role', 'status');
  const send = button(m.upload, () => input.click(), 'button');
  const grid = element('div', { className: 'tiles' });
  const choose = (values: string[]) => {
    dialog.close();
    onPick(values.slice(0, most));
  };
  input.addEventListener('change', () => void attempt(send, async () => {
    try {
      const sent = await upload([...input.files!].slice(0, most), (name) => (status.textContent = fill(m.uploading, { name })));
      choose(sent.map(({ reference }) => reference));
    } finally {
      status.textContent = '';
      input.value = '';
    }
  }));
  const address = element('input', { type: 'url', placeholder: 'https://', maxLength: 2048 });
  address.setAttribute('aria-label', m.link);
  const useLink = element('form', { className: 'inline', noValidate: true }, address, element('button', { className: 'small', textContent: m.useLink }));
  useLink.addEventListener('submit', (event) => {
    event.preventDefault();
    if (/^https?:\/\/./i.test(address.value.trim()) && URL.canParse(address.value.trim())) choose([address.value.trim()]);
    else notify(texts.ui.fieldErrors.url, true);
  });
  const dialog = openDialog(
    kind === 'image' ? m.chooseImage : m.chooseAudio, element('div', { className: 'pick' }, send, input, status), grid,
    element('div', { className: 'or' }, element('p', { className: 'note', textContent: m.link }), useLink),
  );
  const more = button(common.more, () => void load(), 'small');
  let cursor: string | null | undefined;
  const load = () => attempt(more, async () => {
    const page = await listFiles(kind, cursor);
    cursor = page.nextCursor;
    more.remove();
    grid.append(...page.files.map((file) => {
      const tile = button('', () => choose([file.reference]), 'tile');
      tile.append(thumbnail(file), element('span', { className: 'name', textContent: file.name }));
      return tile;
    }));
    if (cursor) grid.append(more);
    if (!grid.childElementCount) grid.append(element('p', { className: 'note', textContent: m.none }));
  });
  void load();
}

/** A field of a form that holds one file, or several in order. */
export const mediaField: MediaField = ({ id, label, kind, multiple, min, max, values: initial, covered, onChange }) => {
  let values = [...initial];
  const node = element('div', { className: 'media' });
  const change = (next: string[], focus?: string) => {
    values = next;
    draw();
    onChange();
    if (focus) node.querySelector<HTMLElement>(focus)?.focus();
  };
  const draw = () => {
    const tiles = values.map((value, index) => {
      const name = element('span', { className: 'name' });
      const tile = element('div', { className: 'tile' }, element('span', { className: 'thumb' }), name);
      tile.dataset.index = String(index);
      const describe = (text: string) => {
        name.textContent = text;
        remove.setAttribute('aria-label', fill(m.remove, { name: text }));
        earlier?.setAttribute('aria-label', fill(m.earlier, { name: text }));
      };
      const remove = button('×', () => change(values.toSpliced(index, 1), '.new'), 'round remove-file');
      const earlier = index > 0 ? button('‹', () => {
        const next = values.toSpliced(index, 1);
        next.splice(index - 1, 0, value);
        change(next, `[data-index="${index - 1}"] button`);
      }, 'round earlier') : undefined;
      tile.append(...(earlier ? [earlier] : []), remove);
      describe(value.startsWith(PREFIX) ? fill(m.item, { n: index + 1 }) : URL.canParse(value) ? new URL(value).hostname : value);
      if (value.startsWith(PREFIX)) void fileOf(value).then((file) => {
        if (file) {
          tile.querySelector('.thumb')!.replaceWith(thumbnail(file));
          describe(file.name);
        } else tile.classList.add('gone');
      });
      else tile.querySelector('.thumb')!.classList.add('address');
      return tile;
    });
    const room = max - values.length;
    const add = button(kind === 'image' ? m.addImage : m.addAudio, () => pickMedia(kind, room, (chosen) => change([...values, ...chosen], '.new, .tile:last-of-type button')), 'new');
    add.id = id;
    const filled = !values.length && covered !== undefined;
    node.replaceChildren(
      ...tiles, ...(room > 0 ? [add] : []),
      ...(filled ? [element('p', { className: 'note', textContent: texts.panel.create.fromBrandFile })] : []),
      ...(multiple ? [element('p', { className: 'note', textContent: fill(m.limit, { min, max }) })] : []),
    );
  };
  node.setAttribute('role', 'group');
  node.setAttribute('aria-label', label);
  draw();
  return { node, read: () => values };
};

export const megabytes = (bytes: number) => (bytes / 1024 / 1024).toLocaleString(document.documentElement.lang, { maximumFractionDigits: 1 });
export const spaceText = ({ usedBytes, maxBytes }: FilePage) => fill(f.space, { used: megabytes(usedBytes), max: megabytes(maxBytes) });
