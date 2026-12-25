import { castLight } from './glow.ts';
import { closeLanguageMenu } from './languages.ts';
import { copyFrom, tabs } from './tabs.ts';

const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const $$ = <T extends Element>(selector: string) => [...document.querySelectorAll<T>(selector)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

closeLanguageMenu();
tabs($('.tabs'));
copyFrom($('.copy'), () => $('[role=tabpanel]:not([hidden])').textContent!);

// --- Opening: one choice changes the request, the video and the light of the page ---
const video = $<HTMLVideoElement>('.screen video');
const toggle = $<HTMLButtonElement>('.toggle');
const choices = $$<HTMLInputElement>('input[name=template]');
const start = $<HTMLAnchorElement>('#try');
castLight(video, $<HTMLCanvasElement>('.glow'));

let lines: HTMLButtonElement[] = [];
let wanted = !calm;
/** Until the visitor takes over, the opening goes from one kind of video to the next. */
let touring = !calm;
const play = () => void video.play().catch(() => {});

function follow(): void {
  const now = lines.findLast((line) => video.currentTime >= Number(line.dataset.start) - 0.05)?.dataset.start;
  for (const line of lines) line.classList.toggle('on', line.dataset.start === now);
  const bar = choices.find(({ checked }) => checked)!.parentElement!;
  bar.style.setProperty('--played', String(video.duration ? video.currentTime / video.duration : 0));
}
function show(choice: HTMLInputElement): void {
  choice.checked = true;
  document.documentElement.dataset.light = choice.value;
  for (const code of $$<HTMLElement>('[data-request]')) code.classList.toggle('shown', code.dataset.request === choice.value);
  lines = $$<HTMLButtonElement>('.code.shown [data-start]');
  start.search = `?template=${choice.value}`;
  if (!video.src.endsWith(`${choice.dataset.video}.mp4`)) {
    video.poster = `${choice.dataset.video}.webp`;
    video.src = `${choice.dataset.video}.mp4`;
    if (wanted) play();
  }
  follow();
}
// Browsers restore the last choice on reload.
show(choices.find(({ checked }) => checked) ?? choices[0]!);
for (const choice of choices) {
  choice.addEventListener('change', () => {
    touring = false;
    show(choice);
  });
}
for (const line of $$<HTMLButtonElement>('[data-start]')) {
  line.addEventListener('click', () => {
    touring = false;
    // Paused, land where the scene is complete. Playing, land where it begins.
    video.currentTime = Number(line.dataset.start) + (video.paused ? 1.8 : 0);
  });
}
video.addEventListener('timeupdate', follow);
video.addEventListener('seeked', follow);
video.addEventListener('ended', () => {
  if (touring) show(choices[(choices.findIndex(({ checked }) => checked) + 1) % choices.length]!);
  else {
    video.currentTime = 0;
    play();
  }
});

const reflect = () => {
  toggle.classList.toggle('playing', !video.paused);
  toggle.setAttribute('aria-label', (video.paused ? toggle.dataset.play : toggle.dataset.pause)!);
};
video.addEventListener('play', reflect);
video.addEventListener('pause', reflect);
toggle.addEventListener('click', () => {
  wanted = video.paused;
  if (wanted) play();
  else video.pause();
});
new IntersectionObserver(([entry]) => {
  if (entry!.isIntersecting && wanted) play();
  else video.pause();
}).observe(video);

// --- Gallery: the picture under the pointer plays ---
for (const card of calm ? [] : $$<HTMLElement>('.audiences li')) {
  const clip = card.querySelector('video')!;
  const begin = () => {
    clip.src ||= clip.dataset.src!;
    clip.play().then(() => card.classList.add('playing'), () => {});
  };
  const end = () => {
    card.classList.remove('playing');
    clip.pause();
  };
  card.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') begin(); });
  card.addEventListener('pointerleave', end);
  card.addEventListener('focusin', begin);
  card.addEventListener('focusout', end);
}

// --- Formats: the three play in step ---
const shapes = $$<HTMLVideoElement>('.shapes video');
if (!calm) {
  new IntersectionObserver(([entry]) => {
    for (const shape of shapes) {
      if (!entry!.isIntersecting) shape.pause();
      else {
        shape.currentTime = shapes[0]!.currentTime;
        shape.play().catch(() => {});
      }
    }
  }, { threshold: 0.25 }).observe($('.shapes'));
}

// --- Batch: each row and its video light up together ---
const batch = $<HTMLElement>('.batch');
const mark = (row?: string) => {
  batch.classList.toggle('marking', row !== undefined);
  for (const item of $$<HTMLElement>('.batch [data-row]')) item.classList.toggle('on', item.dataset.row === row);
};
for (const item of $$<HTMLElement>('.batch [data-row]')) {
  item.addEventListener('pointerenter', () => mark(item.dataset.row));
  item.addEventListener('pointerleave', () => mark());
}
if (!calm) {
  batch.classList.add('waiting');
  const once = new IntersectionObserver(([entry]) => {
    if (!entry!.isIntersecting) return;
    once.disconnect();
    batch.classList.remove('waiting');
  }, { threshold: 0.3 });
  once.observe($('.sheet'));
}

// --- The request for access only shows when the operator set an address ---
const { contactEmail } = (await (await fetch('/site-config.json')).json()) as { contactEmail: string | null };
if (contactEmail) {
  const link = $<HTMLAnchorElement>('.access .button');
  link.href = `mailto:${contactEmail}?subject=${encodeURIComponent(link.dataset.subject!)}`;
  $<HTMLElement>('.access').hidden = false;
}
