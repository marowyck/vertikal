import { type BatchView, call, reasonFor, texts, type VideoView } from './api.ts';
import { stateOf as batchState } from './sheet.ts';
import { attempt, box, button, confirmAction, element, emptyState, fill, heading, link, moment, notify, openDialog, segments, select, type View, withIcon } from './ui.ts';

const { videos: m, common, nav, create, sheet } = texts.panel;
const nameOf = (video: VideoView) => video.title ?? texts.templates[video.template]?.name ?? texts.catalog.find(({ id }) => id === video.template)?.name ?? video.template;
const isActive = ({ status }: VideoView) => status === 'queued' || status === 'rendering';
const { app } = texts;

function stateOf(video: VideoView): string {
  if (video.erasedAt) return m.erased;
  return video.status === 'rendering' ? `${m.statuses.rendering}, ${video.progress}%` : m.statuses[video.status];
}

export const videosView: View = async (root, parameters, signal) => {
  const batchId = parameters.get('batch');
  const home = batchId ? `${app}/batches/${batchId}` : `${app}/videos`;
  let batch: BatchView | undefined;
  const strip = box();
  strip.classList.add('batch');
  let buttons: HTMLElement | undefined;
  /** All of it in one file, once there is nothing left to do. */
  const offer = () => {
    if (batch!.ready && !batch!.active) buttons?.replaceChildren(withIcon('download', link(`/app/api/batches/${batchId}/zip`, sheet.zip, 'button')));
  };
  /** How a whole spreadsheet is doing. */
  const drawBatch = async () => {
    batch = await call<BatchView>('GET', `/batches/${encodeURIComponent(batchId!)}`, { signal });
    const bar = element('progress', { max: batch.total, value: batch.ready + batch.failed });
    bar.setAttribute('aria-label', batch.name);
    strip.replaceChildren(element('p', { textContent: batchState(batch) }), bar);
    offer();
  };
  if (batchId) {
    await drawBatch();
    buttons = heading(root, { title: batch!.name, back: { href: `${app}/videos`, name: m.title } });
    offer();
    root.append(strip);
  } else heading(root, { title: m.title }, withIcon('sheet', link(`${app}/spreadsheet`, nav.sheet, 'button quiet')), withIcon('create', link(`${app}/videos/new`, nav.create, 'button')));

  const status = segments('status', m.status, [['', common.all], ...Object.entries(m.statuses)], parameters.get('status') ?? '');
  if (!status.querySelector(':checked')) status.querySelector('input')!.checked = true;
  const template = select([['', `${m.template}: ${common.all}`], ...texts.catalog.map(({ id, name }) => [id, texts.templates[id]?.name ?? name] as [string, string])], parameters.get('template') ?? '');
  template.setAttribute('aria-label', m.template);
  if (template.selectedIndex < 0) template.value = '';
  const filters = () => Object.entries({ status: status.querySelector<HTMLInputElement>(':checked')!.value, template: template.value }).filter(([, value]) => value);
  const address = () => {
    const query = new URLSearchParams(filters()).toString();
    return home + (query && `?${query}`);
  };
  for (const control of [status, template]) control.addEventListener('change', () => {
    history.replaceState(null, '', address());
    void reload();
  });
  const bar = element('div', { className: 'toolbar' }, status, template);
  const grid = element('ul', { className: 'gallery' });
  const foot = element('div', { className: 'foot' });
  root.append(bar, grid, foot);

  let videos: VideoView[] = [];
  let cursor: string | null = null;
  const cards = new Map<string, HTMLLIElement>();

  const card = (video: VideoView): HTMLLIElement => {
    const open = button('', () => show(video), 'card');
    open.setAttribute('aria-label', `${fill(m.open, { name: nameOf(video) })}. ${stateOf(video)}`);
    const cover = element('span', { className: 'cover' });
    if (video.posterUrl) cover.append(element('img', { src: video.posterUrl, alt: '', loading: 'lazy' }));
    if (video.status === 'rendering') cover.append(element('progress', { max: 100, value: video.progress }));
    open.append(cover, element('strong', { textContent: nameOf(video) }), 
      element('span', { className: `state ${video.erasedAt ? 'erased' : video.status}`, textContent: stateOf(video) }), element('span', { className: 'when', textContent: `${moment(video.createdAt)} · ${video.format}` }));
    return element('li', {}, open);
  };
  const draw = () => {
    cards.clear();
    for (const video of videos) cards.set(video.id, card(video));
    grid.replaceChildren(...cards.values());
    const filtered = filters().length > 0;
    foot.replaceChildren(...(cursor ? [button(common.more, () => void load(), 'button quiet')] : []));
    if (!videos.length) foot.replaceChildren(filtered ? emptyState(m.none) : emptyState(m.empty, m.emptyText, withIcon('create', link(`${app}/videos/new`, nav.create, 'button'))));
  };
  const load = () => attempt(undefined, async () => {
    const query = new URLSearchParams({ limit: '24', ...(batchId ? { batch: batchId } : {}) });
    for (const [name, value] of filters()) query.set(name, value);
    if (cursor) query.set('cursor', cursor);
    const page = await call<{ videos: VideoView[]; nextCursor: string | null }>('GET', `/videos?${query}`, { signal });
    videos = cursor ? [...videos, ...page.videos] : page.videos;
    cursor = page.nextCursor;
    draw();
  });
  const reload = () => {
    cursor = null;
    return load();
  };

  const show = (video: VideoView) => {
    const actions = element('div', { className: 'actions' });
    const parts: Node[] = [];
    if (video.url) {
      parts.push(element('video', { src: video.url, controls: true, playsInline: true, autoplay: true, loop: true, ...(video.posterUrl ? { poster: video.posterUrl } : {}) }));
      actions.append(link(`/app/api/videos/${video.id}/file`, m.download, 'button'), link(`/app/api/videos/${video.id}/cover`, m.cover, 'button quiet'));
    } else parts.push(element('p', { textContent: video.status === 'failed' ? fill(m.failed, { reason: reasonFor(video.error!.code) }) : video.erasedAt ? m.erased : create.queued }));
    if (!video.erasedAt) {
      const again = link(`${app}/videos/new?from=${video.id}`, m.duplicate, 'button quiet');
      actions.append(again);
    }
    const remove = button(common.delete, () => {
      dialog.close();
      confirmAction(`${m.delete}?`, video.status === 'queued' ? m.deleteQueued : m.deleteText, common.delete, async () => {
        await call('DELETE', `/v1/videos/${video.id}`);
        videos = videos.filter(({ id }) => id !== video.id);
      }, () => {
        draw();
        notify(common.deleted);
      });
    }, 'button quiet');
    if (video.status !== 'rendering') actions.append(remove);
    const about = [texts.templates[video.template]?.name, video.format, moment(video.createdAt), ...(video.test ? [m.test] : [])].filter(Boolean).join(' · ');
    const dialog = openDialog(nameOf(video), ...parts, element('p', { className: 'note', textContent: about }), actions);
    if (video.url) dialog.classList.add('player');
    // While it is open, the address leads to it.
    const own = `${app}/videos/${video.id}`;
    if (!batchId) history.replaceState(null, '', own);
    dialog.addEventListener('close', () => { if (location.pathname === own) history.replaceState(null, '', address()); });
  };

  await reload();
  const asked = parameters.get('video');
  if (asked) {
    const video = videos.find(({ id }) => id === asked) ?? await call<VideoView>('GET', `/v1/videos/${encodeURIComponent(asked)}`, { signal }).then((found) => ({ ...found, title: null }), () => undefined);
    if (signal.aborted) return;
    if (video) show(video);
    else {
      history.replaceState(null, '', home);
      notify(reasonFor('not_found'), true);
    }
  }
  // Only what is still changing is asked for again.
  while (!signal.aborted) {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    if (signal.aborted || document.hidden) continue;
    if (batch?.active) await drawBatch().catch(() => {});
    await Promise.all(videos.filter(isActive).slice(0, 12).map(async (old) => {
      const fresh = await call<VideoView>('GET', `/v1/videos/${old.id}`, { signal }).catch(() => undefined);
      const index = videos.findIndex(({ id }) => id === old.id);
      if (!fresh || index < 0 || (fresh.status === old.status && fresh.progress === old.progress)) return;
      const video = videos[index] = { ...fresh, title: old.title };
      const before = cards.get(video.id)!;
      const focused = before.contains(document.activeElement);
      const after = card(video);
      before.replaceWith(after);
      cards.set(video.id, after);
      if (focused) after.querySelector('button')!.focus();
    }));
  }
};
