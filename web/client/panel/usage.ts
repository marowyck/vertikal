import { call, language, texts } from './api.ts';
import { element, fill, heading, number, type View } from './ui.ts';

const { usage: m } = texts.panel;

interface Amount {
  used: number;
  limit: number;
}

const monthName = (month: string) => new Date(`${month}-15T12:00:00Z`).toLocaleDateString(language, { month: 'long', year: 'numeric' });

export const usageView: View = async (root, _parameters, signal) => {
  heading(root, m.title);
  const { live, test, resetsAt, months } = await call<{ live: Amount; test: Amount; resetsAt: string; months: { month: string; live: number; test: number }[] }>('GET', '/usage', { signal });
  const meter = (name: string, { used, limit }: Amount) => {
    const bar = element('progress', { max: Math.max(limit, 1), value: Math.min(used, limit) });
    bar.setAttribute('aria-label', name);
    return element('section', { className: 'amount' }, element('h2', { textContent: name }), element('p', { className: 'figure', textContent: fill(m.of, { used: number(used), limit: number(limit) }) }), bar);
  };
  // Midnight in UTC may still be the day before where the person is; the date is that of the limit.
  const resets = new Date(resetsAt).toLocaleDateString(language, { day: 'numeric', month: 'long', timeZone: 'UTC' });
  root.append(
    element('div', { className: 'amounts' }, meter(m.live, live), ...(test.limit ? [meter(m.test, test)] : [])),
    element('p', { className: 'note', textContent: `${fill(m.resets, { date: resets })} ${m.note}` }),
    element('h2', { textContent: m.history }),
  );
  if (!months.length) return root.append(element('p', { className: 'note', textContent: m.empty }));
  const row = (cell: 'th' | 'td', ...values: string[]) => element('tr', {}, ...values.map((text, index) => element(index ? cell : 'th', { textContent: text, scope: cell === 'th' ? 'col' : 'row' })));
  root.append(element('table', {}, element('thead', {}, row('th', m.month, m.live, m.test)), element('tbody', {}, ...months.map(({ month, live: l, test: t }) => row('td', monthName(month), number(l), number(t))))));
};
