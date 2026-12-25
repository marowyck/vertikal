/**
 * The video lights the page: a tiny copy of the current frame is painted on a canvas that CSS
 * enlarges and blurs, like the light a screen throws on a dark wall.
 */
export function castLight(video: HTMLVideoElement, canvas: HTMLCanvasElement): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  // Blends with the previous frames, so cuts fade instead of flashing.
  context.globalAlpha = 0.12;
  let last = 0;
  const paint = (now: number) => {
    if (now - last > 50 && video.readyState >= 2) {
      last = now;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
    }
    if (!video.paused) requestAnimationFrame(paint);
  };
  video.addEventListener('play', () => requestAnimationFrame(paint));
  const paintNow = () => {
    context.globalAlpha = 1;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    context.globalAlpha = 0.12;
  };
  video.addEventListener('loadeddata', paintNow);
  video.addEventListener('seeked', () => { if (video.paused) paintNow(); });
  if (video.readyState >= 2) paintNow();
  if (!video.paused) requestAnimationFrame(paint);
}
