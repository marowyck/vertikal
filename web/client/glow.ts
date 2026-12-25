/**
 * The video lights the page: a tiny copy of the current frame is painted on a canvas that CSS
 * enlarges and blurs, like the light a screen throws on a dark wall. The light is tinted with the
 * colour of the template, because a white frame would otherwise wash out the text of the page.
 */
export function castLight(video: HTMLVideoElement, canvas: HTMLCanvasElement): void {
  const wall = canvas.getContext('2d');
  const beam = element().getContext('2d');
  if (!wall || !beam) return;

  function element(): HTMLCanvasElement {
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    return copy;
  }
  /** Low strengths blend with the previous frames, so cuts fade instead of flashing. */
  const paint = (strength: number) => {
    beam.globalCompositeOperation = 'source-over';
    beam.drawImage(video, 0, 0, canvas.width, canvas.height);
    beam.globalCompositeOperation = 'multiply';
    beam.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--light');
    beam.fillRect(0, 0, canvas.width, canvas.height);
    wall.globalAlpha = strength;
    wall.drawImage(beam.canvas, 0, 0);
  };
  let last = 0;
  const loop = (now: number) => {
    if (now - last > 50 && video.readyState >= 2) {
      last = now;
      paint(0.12);
    }
    if (!video.paused) requestAnimationFrame(loop);
  };
  let lit = false;
  const first = () => {
    // Later videos fade in over the light of the one before.
    if (!lit || video.paused) paint(1);
    lit = true;
  };
  video.addEventListener('play', () => requestAnimationFrame(loop));
  video.addEventListener('loadeddata', first);
  video.addEventListener('seeked', () => { if (video.paused) paint(1); });
  if (video.readyState >= 2) first();
  if (!video.paused) requestAnimationFrame(loop);
}
