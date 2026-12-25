/** The panel of a client. */
import { accountView } from './panel/account.ts';
import { call, texts, type Usage } from './panel/api.ts';
import { brandsView } from './panel/brands.ts';
import { createView } from './panel/create.ts';
import { filesView } from './panel/files.ts';
import { limitUploads } from './panel/media.ts';
import { sheetView } from './panel/sheet.ts';
import { enter, openViews } from './panel/shell.ts';
import { fill, number } from './panel/ui.ts';
import { usageView } from './panel/usage.ts';
import { videosView } from './panel/videos.ts';

const { nav, common } = texts.panel;
const me = await enter('member');
limitUploads(me);

/** How much of the month is left, always in sight. */
async function drawBalance(): Promise<void> {
  const { used, limit, remaining } = await call<Usage>('GET', '/v1/usage');
  const bar = document.querySelector<HTMLProgressElement>('#balance progress')!;
  bar.max = Math.max(limit, 1);
  bar.value = Math.min(used, limit);
  document.querySelector('#balance span')!.textContent = fill(common.left, { count: number(remaining) });
  document.getElementById('balance')!.hidden = false;
}

openViews(texts.app, [
  { path: 'videos', view: videosView, item: 'videos', title: nav.videos },
  { path: 'videos/new', view: createView, item: 'videos/new', title: nav.create },
  { path: 'videos/:video', view: videosView, item: 'videos', title: nav.videos },
  { path: 'batches/:batch', view: videosView, item: 'videos', title: nav.videos },
  { path: 'spreadsheet', view: sheetView, item: 'spreadsheet', title: nav.sheet },
  { path: 'files', view: filesView, item: 'files', title: nav.files },
  { path: 'brands', view: brandsView, item: 'brands', title: nav.brands },
  { path: 'usage', view: usageView, item: 'usage', title: nav.usage },
  { path: 'account', view: accountView(me), item: 'account', title: nav.account },
], () => void drawBalance().catch(() => {}));
