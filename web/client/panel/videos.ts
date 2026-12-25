import { call, reasonFor, texts, type VideoView } from './api.ts';
import { attempt, button, confirmAction, element, emptyState, fill, heading, moment, notify, openDialog, select, type View } from './ui.ts';

const { videos: m, common, nav, create } = texts.panel;
const nameOf = (video: VideoView) => video.title ?? texts.templates[video.template]?.name ?? texts.catalog.find(({ id }) => id === video.template)?.name ?? video.template;
const isActive = ({ status }: VideoView) => status === 'queued' || status === 'rendering';
const link = (href: string, text: string, className: string) => element('a', { href, textContent: text, className });

function stateOf(video: VideoView): string {
  if (video.erasedAt) return m.erased;
  return video.status === 'rendering' ? `${m.statuses.rendering}, ${video.progress}%` : m.statuses[video.status];
}

export const videosView: View = async (root, parameters, signal) => {
  heading(root, m.title, link('#/create', nav.create, 'button'));
  const filters = {
    template: select([['', common.all], ...texts.catalog.map(({ id, name }) => [id, texts.templates[id]?.name ?? name] as [string, string])], ''),
    status: select([['', common.all], ...Object.entries(m.statuses)], ''),
  };
  const bar = element('div', { className: 'filters' });
  for (const [name, control] of Object.entries(filters)) {
    bar.append(element('label', {}, element('span', { textContent: m[name as keyof typeof filters] }), control));
    control.addEventListener('change', () => void reload());
  }
  const grid = element('ul', { className: 'gallery' });
  const foot = element('div', { className: 'foot' });
  root.append(bar, grid, foot);

  let videos: VideoView[] = [];
  let cursor: string | null = null;
  const cards = new Map<string, HTMLLIElement>();

  const card = (video: VideoView): HTMLLIElement => {
    const open = button('', () => show(video), 'card');
    open.setAttribute('aria-label', `${fill(m.open, { name: nameOf(video) })}. ${stateOf(video)}`);
    const cover = element('span', { className: `cover ${video.status}` });
    if (video.posterUrl) cover.append(element('img', { src: video.posterUrl, alt: '', loading: 'lazy' }));
    else cover.append(element('span', { className: 'state', textContent: stateOf(video) }));
    if (video.status === 'rendering') cover.append(element('progress', { max: 100, value: video.progress }));
    open.append(cover, element('strong', { textContent: nameOf(video) }), element('span', { className: 'when', textContent: `${moment(video.createdAt)} · ${video.format}` }));
    return element('li', {}, open);
  };
  const draw = () => {
    cards.clear();
    for (const video of videos) cards.set(video.id, card(video));
    grid.replaceChildren(...cards.values());
    const filtered = filters.template.value || filters.status.value;
    foot.replaceChildren(...(cursor ? [button(common.more, () => void load(), 'button quiet')] : []));
    if (!videos.length) foot.replaceChildren(filtered ? element('p', { className: 'note', textContent: m.none }) : emptyState(m.empty, m.emptyText, link('#/create', nav.create, 'button')));
  };
  const load = () => attempt(undefined, async () => {
    const query = new URLSearchParams({ limit: '24' });
    for (const [name, control] of Object.entries(filters)) if (control.value) query.set(name, control.value);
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
      const again = link(`#/create?from=${video.id}`, m.duplicate, 'button quiet');
      again.addEventListener('click', () => dialog.close());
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
  };

  await reload();
  if (parameters.has('new')) notify(create.queued);
  // Only what is still changing is asked for again.
  while (!signal.aborted) {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    if (signal.aborted || document.hidden) continue;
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
