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

/** Asks before doing something that cannot be undone. Stays open, with the reason, when it fails. */
export function confirmAction(title: string, text: string, action: string, work: () => Promise<void>, after?: () => void): void {
  const go = button(action, () => void attempt(go, work).then((done) => {
    if (!done) return;
    dialog.close();
    after?.();
  }), 'button danger');
  const cancel = button(common.cancel, () => dialog.close(), 'button quiet');
  const dialog = openDialog(title, element('p', { textContent: text }), element('div', { className: 'actions' }, cancel, go));
  dialog.classList.add('narrow');
  cancel.focus();
}

export function heading(root: HTMLElement, title: string, ...actions: Node[]): void {
  const h1 = element('h1', { textContent: title, tabIndex: -1 });
  root.append(element('header', { className: 'top' }, h1, ...(actions.length ? [element('div', { className: 'actions' }, ...actions)] : [])));
}

export const emptyState = (title: string, text = '', ...actions: Node[]) =>
  element('div', { className: 'nothing' }, element('h2', { textContent: title }), text ? element('p', { textContent: text }) : undefined, ...actions);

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
