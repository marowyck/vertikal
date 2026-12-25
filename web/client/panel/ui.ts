import { type IconName, iconSvg } from '../../icons.ts';
import { element, fill } from '../form.ts';
import { failureOf, language, reasonFor, texts } from './api.ts';

export { element, fill };

export type View = (root: HTMLElement, parameters: URLSearchParams, signal: AbortSignal) => Promise<void> | void;

const { common } = texts.panel;

export const button = (text: string, onClick: (event: MouseEvent) => void, className = 'small') => {
  const node = element('button', { type: 'button', className, textContent: text });
  node.addEventListener('click', onClick);
  return node;
};

export function icon(name: IconName): Element {
  const holder = element('template', { innerHTML: iconSvg(name) });
  return holder.content.firstElementChild!;
}
export const link = (href: string, text: string, className = '') => element('a', { href, textContent: text, className });
/** Puts a drawing before the text of a button or link. */
export function withIcon<T extends HTMLElement>(name: IconName, node: T): T {
  node.prepend(icon(name));
  return node;
}

let hiding: ReturnType<typeof setTimeout> | undefined;
/** A short message that goes away. Screen readers read it too. */
export function notify(message: string, bad = false): void {
  const toast = document.getElementById('toast')!;
  // Above an open dialog, which hides the rest of the page from screen readers.
  (document.querySelector('dialog[open]') ?? document.body).append(toast);
  toast.textContent = message;
  toast.classList.toggle('bad', bad);
  toast.hidden = false;
  clearTimeout(hiding);
  hiding = setTimeout(() => (toast.hidden = true), bad ? 9000 : 4000);
}

/** Runs an action of the person, one at a time, and says what went wrong. True when it worked. */
export async function attempt(trigger: HTMLButtonElement | undefined, work: () => Promise<void>): Promise<boolean> {
  if (trigger) trigger.disabled = true;
  try {
    await work();
    return true;
  } catch (error) {
    notify(reasonFor(failureOf(error).code), true);
    return false;
  } finally {
    if (trigger) trigger.disabled = false;
  }
}

/** A window over the page. Escape and the button close it, and the focus goes back to where it was. */
export function openDialog(title: string, ...content: Node[]): HTMLDialogElement {
  const heading = element('h2', { id: `dialog-${crypto.randomUUID()}`, textContent: title });
  const close = button('×', () => dialog.close(), 'close');
  close.setAttribute('aria-label', common.close);
  const dialog = element('dialog', {}, element('header', {}, heading, close), ...content);
  dialog.setAttribute('aria-labelledby', heading.id);
  // A click on the dialog itself is a click on what surrounds its content.
  dialog.addEventListener('pointerdown', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    if (dialog.contains(document.getElementById('toast'))) document.body.append(document.getElementById('toast')!);
    dialog.remove();
  });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

/** Asks before doing something that matters. Stays open, with the reason, when it fails. */
export function confirmAction(title: string, text: string, action: string, work: () => Promise<void>, after?: () => void, style = 'button danger'): void {
  const go = button(action, () => void attempt(go, work).then((done) => {
    if (!done) return;
    dialog.close();
    after?.();
  }), style);
  const cancel = button(common.cancel, () => dialog.close(), 'button quiet');
  const dialog = openDialog(title, element('p', { textContent: text }), element('div', { className: 'actions' }, cancel, go));
  dialog.classList.add('narrow');
  cancel.focus();
}

export interface Heading {
  title: string;
  /** Under the title: what this page is for, or how it is going. */
  lead?: string | Node;
  /** The page this one belongs to. */
  back?: { href: string; name: string };
}
/** Every page starts with this. Says where the text and the actions are, for pages that change them. */
export function heading(root: HTMLElement, { title, lead, back }: Heading, ...actions: Node[]): HTMLElement {
  const buttons = element('div', { className: 'actions' }, ...actions);
  root.append(element('header', { className: 'top' }, element('div', { className: 'titles' },
    back ? withIcon('back', link(back.href, back.name, 'back')) : undefined, element('h1', { textContent: title, tabIndex: -1 }),
    typeof lead === 'string' ? element('p', { className: 'lead', textContent: lead }) : lead), buttons));
  return buttons;
}

/** A surface that holds things that belong together. */
export const box = (...content: (Node | undefined)[]) => element('div', { className: 'box' }, ...content);

/** A title and what it is about on one side, and its box on the other. */
export function setting(root: HTMLElement, title: string, note: string, content: Node, ...actions: Node[]): void {
  root.append(element('section', { className: 'setting' }, element('header', {}, element('h2', { textContent: title }), note ? element('p', { className: 'note', textContent: note }) : undefined,
    actions.length ? element('div', { className: 'actions' }, ...actions) : undefined), box(content)));
}

export function radios(name: string, className: string, legend: string, options: { value: string; content: Node[] }[], value: string): HTMLFieldSetElement {
  return element('fieldset', { className: `choice ${className}` }, element('legend', { textContent: legend }), ...options.map((option) =>
    element('label', {}, element('input', { type: 'radio', name, value: option.value, checked: option.value === value }), ...option.content)));
}
/** One of a few, side by side. */
export const segments = (name: string, legend: string, options: [value: string, text: string][], value: string) =>
  radios(name, 'segments', legend, options.map(([each, text]) => ({ value: each, content: [element('span', { textContent: text })] })), value);

export function table(headers: string[], rows: (string | Node)[][]): HTMLElement {
  return element('div', { className: 'table-scroll', tabIndex: 0 }, element('table', {}, element('thead', {}, element('tr', {}, ...headers.map((textContent) => element('th', { scope: 'col', textContent })))),
    element('tbody', {}, ...rows.map((cells) => element('tr', {}, ...cells.map((cell, index) => element(index ? 'td' : 'th', index ? {} : { scope: 'row' }, typeof cell === 'string' ? document.createTextNode(cell) : cell)))))));
}

export const emptyState = (title: string, text = '', ...actions: Node[]) =>
  element('div', { className: 'box nothing' }, element('h2', { textContent: title }), text ? element('p', { textContent: text }) : undefined, ...actions);

export function field(label: string, control: HTMLElement, note?: string): HTMLElement {
  control.id ||= `c-${crypto.randomUUID()}`;
  const hint = note ? element('p', { className: 'note', id: `${control.id}-note`, textContent: note }) : undefined;
  if (hint) control.setAttribute('aria-describedby', hint.id);
  return element('div', { className: 'field' }, element('label', { htmlFor: control.id, textContent: label }), control, hint);
}

export function select(options: [value: string, text: string][], value: string): HTMLSelectElement {
  const node = element('select', {}, ...options.map(([v, text]) => element('option', { value: v, textContent: text })));
  node.value = value;
  return node;
}

export function copyButton(text: () => string, className = 'small'): HTMLButtonElement {
  const node = button(common.copy, () => void navigator.clipboard.writeText(text()).then(() => {
    node.textContent = common.copied;
    setTimeout(() => (node.textContent = common.copy), 1600);
  }), className);
  return node;
}

export const number = (value: number) => value.toLocaleString(language);
export const day = (value: string | Date) => new Date(value).toLocaleDateString(language, { day: 'numeric', month: 'long' });
export const moment = (value: string | Date) => new Date(value).toLocaleString(language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
