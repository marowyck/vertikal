/** Clients in numbers and states, and what was done to them. */
import { ask, refuse, row, section } from './account.ts';
import { call, failureOf, language, reasonFor, texts } from './api.ts';
import { megabytes } from './media.ts';
import { go, reload } from './router.ts';
import { box, button, confirmAction, copyButton, element, emptyState, field, fill, heading, link, moment, notify, number, openDialog, select, setting, table, type View, withIcon } from './ui.ts';
import { monthName } from './usage.ts';

const { admin: m, account: a, common } = texts.panel;

interface Client {
  id: string;
  name: string;
  status: 'active' | 'suspended' | 'closing' | 'closed';
  createdAt: string;
  live: { used: number; limit: number };
  test: { used: number; limit: number };
  failures: number;
  lastVideoAt: string | null;
  fileBytes: number;
  people: number;
}
interface ClientDetails extends Client {
  owners: { id: string; email: string; joinedAt: string | null }[];
  failuresByCode: { code: string; count: number }[];
  months: { month: string; live: number; test: number }[];
}
interface Event {
  at: string;
  actorKind: 'admin' | 'member' | 'command';
  actor: string | null;
  clientId: string | null;
  clientName: string | null;
  action: keyof typeof m.actions;
  details: Record<string, string | number | null>;
}

const amount = ({ used, limit }: Client['live']) => fill(texts.panel.usage.of, { used: number(used), limit: number(limit) });
const badge = (status: Client['status']) => element('span', { className: `badge ${status}`, textContent: m.statuses[status] });
const languageSelect = () => select(texts.languages.map(({ tag, name }) => [tag, name]), language);
const countInput = (value: number) => element('input', { type: 'number', min: '0', max: '10000000', step: '1', value: String(value) });
const countOf = (input: HTMLInputElement) => (input.value !== '' && input.checkValidity() ? Number(input.value) : refuse('invalid_count'));

/** Without e-mail, the invitation goes by hand. */
function delivered(email: string, link: string | null): void {
  if (!link) return notify(fill(a.invited, { email }));
  openDialog(m.linkTitle, element('p', { textContent: m.linkText }), element('p', { className: 'secret' }, element('code', { textContent: link }), copyButton(() => link))).classList.add('narrow');
}
const emailRefused = (error: unknown): never => {
  const { code, fields } = failureOf(error);
  return refuse(fields.some(({ path }) => path === 'email') ? 'invalid_email' : code);
};
const clientLink = (id: string, name: string) => link(`${texts.admin}/clients/${id}`, name);

export const clientsView: View = async (root, _parameters, signal) => {
  const invite = () => {
    const name = element('input', { type: 'text', maxLength: 100, autocomplete: 'off' });
    const email = element('input', { type: 'email', maxLength: 254, autocomplete: 'off' });
    const speaks = languageSelect();
    const [live, test] = [countInput(100), countInput(100)];
    ask(m.inviteTitle, a.inviteText, m.invite, [field(m.name, name), field(m.owner, email), field(a.language, speaks), element('div', { className: 'two' }, field(m.live, live), field(m.test, test))], async () => {
      if (!name.value.trim()) refuse('empty_name');
      if (!email.value.trim() || !email.checkValidity()) refuse('invalid_email');
      const body = { name: name.value, email: email.value, language: speaks.value, live: countOf(live), test: countOf(test) };
      const { id, link } = await call<{ id: string; link: string | null }>('POST', '/admin/clients', { body }).catch(emailRefused);
      go(`${texts.admin}/clients/${id}`);
      delivered(email.value.trim(), link);
    });
  };
  heading(root, { title: m.title, lead: m.lead }, withIcon('create', button(m.invite, invite, 'button')));
  const { clients } = await call<{ clients: Client[] }>('GET', '/admin/clients', { signal });
  if (!clients.length) return root.append(emptyState(m.empty));
  root.append(box(table([m.client, m.status, m.used, m.test, m.failures, m.files, m.last], clients.map((client) => [
    clientLink(client.id, client.name), badge(client.status), amount(client.live), amount(client.test), number(client.failures),
    `${megabytes(client.fileBytes)} MB`, client.lastVideoAt ? moment(client.lastVideoAt) : m.never,
  ]))));
};

export const clientView: View = async (root, parameters, signal) => {
  const id = encodeURIComponent(parameters.get('id') ?? '');
  const path = `/admin/clients/${id}`;
  const client = await call<ClientDetails>('GET', path, { signal });
  const open = client.status === 'active' || client.status === 'suspended';
  const again = (message?: string) => {
    reload();
    if (message) notify(message);
  };
  const setSuspended = (suspended: boolean) => confirmAction(`${suspended ? m.suspend : m.resume}: ${client.name}`, suspended ? m.suspendText : m.resumeText, suspended ? m.suspend : m.resume,
    () => call('PATCH', path, { body: { suspended } }), () => again(common.saved), suspended ? 'button danger' : 'button');
  const close = () => {
    const typed = element('input', { type: 'text', autocomplete: 'off', maxLength: 200 });
    ask(m.close, m.closeText, m.close, [field(fill(m.typeName, { name: client.name }), typed)], async () => {
      if (typed.value.trim() !== client.name.trim()) refuse('wrong_name');
      await call('POST', `${path}/close`, { body: { name: typed.value } });
      again();
    }, 'button danger');
  };
  const limits = () => {
    const [live, test] = [countInput(client.live.limit), countInput(client.test.limit)];
    ask(m.limits, m.limitsText, common.save, [field(m.live, live), field(m.test, test)], async () => {
      await call('PATCH', path, { body: { live: countOf(live), test: countOf(test) } });
      again(m.save);
    });
  };
  const addOwner = () => {
    const email = element('input', { type: 'email', maxLength: 254, autocomplete: 'off' });
    const speaks = languageSelect();
    ask(m.addOwner, a.inviteText, a.invite, [field(m.owner, email), field(a.language, speaks)], async () => {
      if (!email.value.trim() || !email.checkValidity()) refuse('invalid_email');
      const { link } = await call<{ link: string | null }>('POST', `${path}/owners`, { body: { email: email.value, language: speaks.value } }).catch(emailRefused);
      again();
      delivered(email.value.trim(), link);
    });
  };

  heading(root, { title: client.name, back: { href: `${texts.admin}/clients`, name: m.title }, lead: element('p', { className: 'lead' }, badge(client.status), document.createTextNode(client.status === 'closing' ? m.closing : client.status === 'closed' ? m.closed : '')) },
    ...(open ? [button(client.status === 'active' ? m.suspend : m.resume, () => setSuspended(client.status === 'active'), 'button quiet'), button(m.limits, limits, 'button')] : []));
  const figure = (name: string, value: string) => element('div', { className: 'box' }, element('dt', { textContent: name }), element('dd', { textContent: value }));
  root.append(element('dl', { className: 'figures' }, figure(m.used, amount(client.live)), figure(m.test, amount(client.test)), figure(m.failures, number(client.failures)),
    figure(m.files, `${megabytes(client.fileBytes)} MB`), figure(m.people, number(client.people)), figure(m.last, client.lastVideoAt ? moment(client.lastVideoAt) : m.never)));
  if (open) {
    const owners = section(root, m.owners, '', ...(client.status === 'active' ? [button(m.addOwner, addOwner)] : []));
    owners.append(...client.owners.map(({ id: member, email, joinedAt }) => row(email, joinedAt ? '' : a.pending, ...(joinedAt || client.status !== 'active' ? [] : [button(a.resend, () => {
      call<{ link: string | null }>('POST', `${path}/owners/${member}/invitation`).then(({ link }) => delivered(email, link), (error: unknown) => notify(reasonFor(failureOf(error).code), true));
    })]))));
  }
  const note = (textContent: string) => element('p', { className: 'note', textContent });
  setting(root, m.reasons, '', client.failuresByCode.length ? table([m.reason, m.count], client.failuresByCode.map(({ code, count }) => [reasonFor(code), number(count)])) : note(m.noReasons));
  const { usage } = texts.panel;
  setting(root, usage.history, '', client.months.length ? table([usage.month, usage.live, usage.test], client.months.map(({ month, live, test }) => [monthName(month), number(live), number(test)])) : note(usage.empty));
  const list = element('ul', { className: 'rows' });
  setting(root, m.history, '', list);
  if (open) setting(root, m.close, m.closeText, element('div', { className: 'actions' }, button(m.close, close, 'button danger')));
  await showEvents(list, id, signal);
};

function describe({ action, details }: Event): string {
  const role = details.role === 'owner' ? a.owner : a.member;
  const words = Object.fromEntries(Object.entries({ email: m.gone, live: '0', test: '0', ...details, role }).map(([name, value]) => [name, typeof value === 'number' ? number(value) : value || '–']));
  return fill(m.actions[action] ?? action, words as Record<string, string>);
}

async function showEvents(list: HTMLUListElement, client: string | undefined, signal: AbortSignal): Promise<void> {
  let before: string | null = null;
  const more = button(common.more, () => void load());
  const load = async (): Promise<void> => {
    const query = new URLSearchParams({ ...(client ? { client } : {}), ...(before ? { before } : {}) });
    const page: { events: Event[]; nextCursor: string | null } = await call('GET', `/admin/history?${query}`, { signal });
    before = page.nextCursor;
    more.remove();
    list.append(...page.events.map((event) => {
      const who = event.actor ?? (event.actorKind === 'command' ? m.command : m.gone);
      const line = row(describe(event), [who, moment(event.at)].join(' · '));
      if (!client && event.clientId) line.append(clientLink(event.clientId, event.clientName ?? m.client));
      return line;
    }));
    if (before) list.after(more);
    if (!list.childElementCount) list.append(element('li', { className: 'note', textContent: m.nothing }));
  };
  await load();
}

export const historyView: View = async (root, _parameters, signal) => {
  heading(root, { title: m.history });
  const list = element('ul', { className: 'rows' });
  root.append(box(list));
  await showEvents(list, undefined, signal);
};
