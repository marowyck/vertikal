import { SCENE_STARTS } from '../facts.ts';
import { castLight } from './glow.ts';

const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const $$ = <T extends Element>(selector: string) => [...document.querySelectorAll<T>(selector)];

const video = $<HTMLVideoElement>('.screen video');
const toggle = $<HTMLButtonElement>('.toggle');
const base = $<HTMLElement>('main').dataset.videoBase!;
const lines = $$<HTMLButtonElement>('.code [data-scene]');

castLight(video, $<HTMLCanvasElement>('.glow'));

// --- The lines of the request follow the scene on screen ---
let current = -1;
function follow(): void {
  const scene = SCENE_STARTS.findLastIndex((start) => video.currentTime >= start - 0.05);
  if (scene === current) return;
  current = scene;
  for (const line of lines) line.classList.toggle('on', Number(line.dataset.scene) === scene);
}
video.addEventListener('timeupdate', follow);
video.addEventListener('seeked', follow);
follow();
for (const line of lines) {
  line.addEventListener('click', () => {
    const scene = Number(line.dataset.scene);
    // Paused, land where the scene is complete. Playing, land where it begins.
    video.currentTime = SCENE_STARTS[scene]! + (video.paused ? 1.8 : 0);
  });
}

// --- Playback ---
const reflect = () => {
  toggle.classList.toggle('playing', !video.paused);
  toggle.setAttribute('aria-label', (video.paused ? toggle.dataset.play : toggle.dataset.pause)!);
};
video.addEventListener('play', reflect);
video.addEventListener('pause', reflect);
let wanted = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const play = () => void video.play().catch(() => {});
toggle.addEventListener('click', () => {
  wanted = video.paused;
  if (wanted) play();
  else video.pause();
});
new IntersectionObserver(([entry]) => {
  if (entry!.isIntersecting && wanted) play();
  else video.pause();
}).observe(video);

// --- One colour relights the request, the video and the stills ---
function relight(name: string, hex: string): void {
  document.documentElement.dataset.light = name;
  $('[data-color-value]').textContent = `"${hex}"`;
  const at = video.currentTime;
  video.poster = `${base}-${name}-1.webp`;
  video.src = `${base}-${name}.mp4`;
  video.addEventListener('loadedmetadata', () => {
    video.currentTime = at;
    if (wanted) play();
  }, { once: true });
  for (const still of $$<HTMLImageElement>('[data-still]')) still.src = `${base}-${name}-${still.dataset.still}.webp`;
}
for (const input of $$<HTMLInputElement>('input[name=color]')) {
  // Browsers restore the last choice on reload.
  if (input.checked && !input.defaultChecked) relight(input.value, input.dataset.hex!);
  input.addEventListener('change', () => relight(input.value, input.dataset.hex!));
}

// --- Code samples ---
const tabs = $$<HTMLButtonElement>('[role=tab]');
function select(tab: HTMLButtonElement): void {
  for (const other of tabs) {
    const active = other === tab;
    other.setAttribute('aria-selected', String(active));
    other.tabIndex = active ? 0 : -1;
    document.getElementById(other.getAttribute('aria-controls')!)!.hidden = !active;
  }
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => select(tab));
  tab.addEventListener('keydown', ({ key }) => {
    const step = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const next = tabs[(index + step + tabs.length) % tabs.length]!;
    select(next);
    next.focus();
  });
});
const copy = $<HTMLButtonElement>('.copy');
const copyLabel = copy.textContent;
copy.addEventListener('click', async () => {
  await navigator.clipboard.writeText($('[role=tabpanel]:not([hidden])').textContent!);
  copy.textContent = copy.dataset.copied!;
  setTimeout(() => (copy.textContent = copyLabel), 1600);
});

// --- Language menu closes like a menu ---
const languages = $<HTMLDetailsElement>('.languages');
document.addEventListener('click', (event) => { if (!languages.contains(event.target as Node)) languages.open = false; });
languages.addEventListener('keydown', ({ key }) => {
  if (key !== 'Escape') return;
  languages.open = false;
  languages.querySelector('summary')!.focus();
});

// --- The request for access only shows when the operator set an address ---
const { contactEmail } = (await (await fetch('/site-config.json')).json()) as { contactEmail: string | null };
if (contactEmail) {
  const link = $<HTMLAnchorElement>('.access .button');
  link.href = `mailto:${contactEmail}?subject=${encodeURIComponent(link.dataset.subject!)}`;
  $<HTMLElement>('.access').hidden = false;
}
