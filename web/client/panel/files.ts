import { call, type FilePage, type FileView, texts } from './api.ts';
import { ACCEPT, forget, listFiles, megabytes, spaceText, thumbnail, upload } from './media.ts';
import { attempt, button, confirmAction, element, emptyState, fill, heading, notify, number, openDialog, segments, type View, withIcon } from './ui.ts';

const { files: m, media, common } = texts.panel;

export const filesView: View = async (root, _parameters, signal) => {
  const input = element('input', { type: 'file', multiple: true, accept: `${ACCEPT.image},${ACCEPT.audio}`, className: 'visually-hidden', tabIndex: -1 });
  const add = withIcon('upload', button(m.upload, () => input.click(), 'button'));
  const status = element('p', { className: 'lead', textContent: `${m.drop} ${m.accepted}` });
  status.setAttribute('role', 'status');
  heading(root, { title: m.title, lead: status }, add);
  const space = element('progress', { max: 1, value: 0 });
  const spaceNote = element('p', { className: 'note', id: 'space' });
  space.setAttribute('aria-labelledby', 'space');
  const kind = segments('kind', m.title, [['', common.all], ['image', m.images], ['audio', m.audio]], '');
  const grid = element('ul', { className: 'tiles' });
  const foot = element('div', { className: 'foot' });
  const zone = element('div', { className: 'zone' }, element('div', { className: 'toolbar' }, kind, element('div', { className: 'space' }, spaceNote, space)), input, grid, foot);
  root.append(zone);

  let files: FileView[] = [];
  let cursor: string | null = null;
  const measure = (page: FilePage) => {
    space.max = page.maxBytes;
    space.value = page.usedBytes;
    spaceNote.textContent = spaceText(page);
  };
  const draw = () => {
    grid.replaceChildren(...files.map((file) => {
      const tile = button('', () => show(file), 'tile');
      tile.append(thumbnail(file), element('span', { className: 'name', textContent: file.name }));
      return element('li', {}, tile);
    }));
    foot.replaceChildren(...(cursor ? [button(common.more, () => void load(), 'button quiet')] : files.length ? [] : [emptyState(m.empty, m.emptyText)]));
  };
  const load = () => attempt(undefined, async () => {
    const page = await listFiles(kind.querySelector<HTMLInputElement>(':checked')!.value, cursor, signal);
    files = cursor ? [...files, ...page.files] : page.files;
    cursor = page.nextCursor;
    measure(page);
    draw();
  });
  const reload = () => {
    cursor = null;
    return load();
  };
  const show = (file: FileView) => {
    const about = `${file.width ? `${number(file.width)} × ${number(file.height!)} · ` : ''}${megabytes(file.bytes)} MB`;
    const remove = button(common.delete, () => {
      dialog.close();
      confirmAction(`${m.delete}?`, fill(m.deleteText, { name: file.name }), common.delete, async () => {
        await call('DELETE', `/v1/files/${file.id}`);
        forget(file.id);
      }, () => {
        notify(common.deleted);
        void reload();
      });
    }, 'button quiet');
    const dialog = openDialog(file.name, file.kind === 'image' ? element('img', { src: file.url, alt: file.name, className: 'large' }) : element('audio', { src: file.url, controls: true }),
      element('p', { className: 'note', textContent: about }), element('div', { className: 'actions' }, remove));
  };
  const send = (chosen: File[]) => chosen.length && void attempt(add, async () => {
    try {
      const sent = await upload(chosen, (name) => (status.textContent = fill(media.uploading, { name })));
      notify(fill(m.added, { count: number(sent.length) }));
    } finally {
      status.textContent = `${m.drop} ${m.accepted}`;
      input.value = '';
      await reload();
      // The small pictures are drawn a moment later.
      setTimeout(() => { if (!signal.aborted) void reload(); }, 4000);
    }
  });
  input.addEventListener('change', () => send([...input.files!]));
  kind.addEventListener('change', () => void reload());
  for (const type of ['dragover', 'dragleave', 'drop']) zone.addEventListener(type, (event) => {
    event.preventDefault();
    zone.classList.toggle('over', type === 'dragover');
    if (type === 'drop' && !add.disabled) send([...(event as DragEvent).dataTransfer!.files]);
  });
  await reload();
};
