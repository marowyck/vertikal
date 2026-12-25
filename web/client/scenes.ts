import { element } from './form.ts';

/** One button per scene of a preview. Choosing one shows it large. */
export function showScenes(list: HTMLElement, picture: HTMLImageElement, images: { image: string }[], nameOf: (n: number) => string): void {
  const select = (index: number) => {
    picture.src = images[index]!.image;
    picture.alt = nameOf(index + 1);
    list.querySelectorAll('button').forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  };
  list.replaceChildren(...images.map(({ image }, i) => {
    const button = element('button', { type: 'button' }, element('img', { src: image, alt: nameOf(i + 1) }));
    button.addEventListener('click', () => select(i));
    return button;
  }));
  list.hidden = false;
  select(0);
}
