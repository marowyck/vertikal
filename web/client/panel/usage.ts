import { call, language, texts } from './api.ts';
import { box, element, fill, heading, number, setting, table, type View } from './ui.ts';

const { usage: m } = texts.panel;

interface Amount {
  used: number;
  limit: number;
}

export const monthName = (month: string) => new Date(`${month}-15T12:00:00Z`).toLocaleDateString(language, { month: 'long', year: 'numeric' });

export const usageView: View = async (root, _parameters, signal) => {
  const lead = element('p', { className: 'lead' });
  heading(root, { title: m.title, lead });
  const { live, test, resetsAt, months } = await call<{ live: Amount; test: Amount; resetsAt: string; months: { month: string; live: number; test: number }[] }>('GET', '/usage', { signal });
  const meter = (name: string, { used, limit }: Amount) => {
    const bar = element('progress', { max: Math.max(limit, 1), value: Math.min(used, limit) });
    bar.setAttribute('aria-label', name);
    return box(element('h2', { textContent: name }), element('p', { className: 'figure', textContent: fill(m.of, { used: number(used), limit: number(limit) }) }), bar);
  };
  // Midnight in UTC may still be the day before where the person is; the date is that of the limit.
  const resets = new Date(resetsAt).toLocaleDateString(language, { day: 'numeric', month: 'long', timeZone: 'UTC' });
  lead.textContent = `${fill(m.resets, { date: resets })} ${m.note}`;
  root.append(element('div', { className: 'amounts' }, meter(m.live, live), ...(test.limit ? [meter(m.test, test)] : [])));
  setting(root, m.history, '', months.length
    ? table([m.month, m.live, m.test], months.map(({ month, live: l, test: t }) => [monthName(month), number(l), number(t)]))
    : element('p', { className: 'note', textContent: m.empty }));
};
