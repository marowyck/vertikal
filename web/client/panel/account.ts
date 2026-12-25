import { call, failureOf, language, type Me, reasonFor, texts } from './api.ts';
import { attempt, button, confirmAction, copyButton, element, field, fill, heading, moment, notify, number, openDialog, select, setting, type View } from './ui.ts';

const { account: m, common } = texts.panel;

interface Person {
  id: string;
  email: string;
  role: 'owner' | 'member';
  joinedAt: string | null;
}
interface Key {
  id: string;
  name: string | null;
  hint: string;
  mode: 'live' | 'test';
  monthlyLimit: number | null;
  used: number;
}
interface Session {
  id: string;
  device: string;
  lastSeenAt: string;
  current: boolean;
}

export function section(root: HTMLElement, title: string, note: string, ...actions: Node[]): HTMLUListElement {
  const list = element('ul', { className: 'rows' });
  setting(root, title, note, list, ...actions);
  return list;
}
export const row = (title: string, note: string, ...actions: Node[]) =>
  element('li', {}, element('div', { className: 'what' }, element('strong', { textContent: title }), element('span', { className: 'note', textContent: note })), element('div', { className: 'actions' }, ...actions));

/** A small form in a dialog. Stays open, with the reason, when the server refuses. */
export function ask(title: string, text: string, action: string, controls: HTMLElement[], work: () => Promise<void>, style = 'button'): void {
  const problem = element('p', { className: 'error' });
  problem.setAttribute('role', 'alert');
  const submit = element('button', { type: 'submit', className: style, textContent: action });
  const form = element('form', { noValidate: true }, ...controls, problem, element('div', { className: 'actions' }, button(common.cancel, () => dialog.close(), 'button quiet'), submit));
  const dialog = openDialog(title, ...(text ? [element('p', { textContent: text })] : []), form);
  dialog.classList.add('narrow');
  controls[0]!.querySelector('input')?.focus();
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submit.disabled = true;
    problem.textContent = '';
    work().then(() => dialog.close(), (error: unknown) => (problem.textContent = reasonFor(failureOf(error).code))).finally(() => (submit.disabled = false));
  });
}
export const refuse = (message: string): never => { throw { code: message, message, fields: [] }; };

export const accountView = (me: Me): View => async (root, _parameters, signal) => {
  heading(root, { title: m.title });
  const isOwner = me.role === 'owner';

  // --- People ---
  const invite = () => {
    const email = element('input', { type: 'email', autocomplete: 'off', maxLength: 254 });
    const role = select([['member', m.member], ['owner', m.owner]], 'member');
    const speaks = select(texts.languages.map(({ tag, name }) => [tag, name]), language);
    ask(m.inviteTitle, m.inviteText, m.invite, [field(texts.panel.enter.email, email), field(m.role, role, m.peopleNote), field(m.language, speaks)], async () => {
      if (!email.checkValidity() || !email.value.trim()) refuse('invalid_email');
      await call('POST', '/members', { body: { email: email.value.trim(), role: role.value, language: speaks.value } }).catch((error: unknown) => refuse(failureOf(error).code === 'validation_failed' ? 'invalid_email' : failureOf(error).code));
      notify(fill(m.invited, { email: email.value.trim() }));
      void drawPeople();
    });
  };
  // Administrators belong to no client: here they only see their devices.
  const isMember = me.kind === 'member';
  const people = isMember ? section(root, m.people, m.peopleNote, ...(isOwner ? [button(m.invite, invite)] : [])) : undefined;
  const drawPeople = () => attempt(undefined, async () => {
    const { members } = await call<{ members: Person[] }>('GET', '/members', { signal });
    people!.replaceChildren(...members.map((person) => {
      const { id, email, role, joinedAt } = person;
      const note = [m[role], id === me.id ? m.you : '', joinedAt ? '' : m.pending].filter(Boolean).join(' · ');
      if (!isOwner) return row(email, note);
      const change = select([['member', m.member], ['owner', m.owner]], role);
      change.setAttribute('aria-label', `${m.role}: ${email}`);
      change.addEventListener('change', () => void attempt(undefined, async () => {
        await call('PATCH', `/members/${id}`, { body: { role: change.value } });
        notify(common.saved);
      }).then(() => {
        if (id === me.id && change.value !== 'owner') location.reload();
        else void drawPeople();
      }));
      return row(email, note, change,
        ...(joinedAt ? [] : [button(m.resend, ({ currentTarget }) => void attempt(currentTarget as HTMLButtonElement, async () => {
          await call('POST', `/members/${id}/invitation`);
          notify(fill(m.invited, { email }));
        }))]),
        ...(id === me.id ? [] : [button(m.remove, () => confirmAction(fill(m.removeTitle, { email }), m.removeText, m.remove, () => call('DELETE', `/members/${id}`), () => void drawPeople()))]));
    }));
  });

  // --- Keys and webhook, for owners ---
  const create = () => {
    const name = element('input', { type: 'text', maxLength: 50, autocomplete: 'off' });
    const mode = select([['live', m.live], ['test', m.test]], 'live');
    const limit = element('input', { type: 'number', min: '1', max: '1000000', step: '1' });
    ask(m.newKey, '', m.newKey, [field(m.keyName, name, m.keyNameNote), field(m.kind, mode), field(m.limit, limit, m.limitNote)], async () => {
      const { secret } = await call<{ secret: string }>('POST', '/keys', { body: { name: name.value, mode: mode.value, monthlyLimit: limit.value ? Number(limit.value) : null } })
        .catch((error: unknown) => refuse(failureOf(error).fields.some(({ path }) => path === 'mode') ? 'monthly_limit_reached' : failureOf(error).code));
      void drawKeys();
      const dialog = openDialog(m.created, element('p', { textContent: m.createdText }), element('p', { className: 'secret' }, element('code', { textContent: secret }), copyButton(() => secret)));
      dialog.classList.add('narrow');
    });
  };
  const keys = isOwner ? section(root, m.keys, m.keysNote, button(m.newKey, create)) : undefined;
  const drawKeys = () => attempt(undefined, async () => {
    const { keys: all } = await call<{ keys: Key[] }>('GET', '/keys', { signal });
    keys!.replaceChildren(...all.map(({ id, name, hint, mode, monthlyLimit, used }) => {
      const count = number(used);
      return row(name ?? hint, [m[mode], ...(name ? [hint] : []), monthlyLimit === null ? fill(m.used, { count }) : fill(m.usedOf, { count, limit: number(monthlyLimit) })].join(' · '),
        button(m.revoke, () => confirmAction(fill(m.revokeTitle, { name: name ?? hint }), m.revokeText, m.revoke, () => call('DELETE', `/keys/${id}`), () => void drawKeys())));
    }));
    if (!all.length) keys!.replaceChildren(element('li', { className: 'note', textContent: m.noKeys }));
  });
  if (isOwner) {
    const webhook = section(root, m.webhook, m.webhookNote);
    const drawSecret = (secret?: string) => {
      const code = element('code', { textContent: secret ?? '••••••••••••' });
      webhook.replaceChildren(element('li', { className: 'secret' }, code, element('div', { className: 'actions' },
        secret ? copyButton(() => secret) : button(m.show, ({ currentTarget }) => void attempt(currentTarget as HTMLButtonElement, async () => drawSecret((await call<{ secret: string }>('GET', '/webhook-secret')).secret))),
        button(m.rotate, () => confirmAction(m.rotateTitle, m.rotateText, m.rotate, async () => drawSecret((await call<{ secret: string }>('POST', '/webhook-secret')).secret), () => notify(common.saved))))));
    };
    drawSecret();
  }

  // --- Devices ---
  const sessions = section(root, m.sessions, '', button(m.endOthers, ({ currentTarget }) => void attempt(currentTarget as HTMLButtonElement, async () => {
    await call('DELETE', '/sessions');
    notify(m.ended);
    await drawSessions();
  })));
  const drawSessions = () => attempt(undefined, async () => {
    const { sessions: all } = await call<{ sessions: Session[] }>('GET', '/sessions', { signal });
    sessions.replaceChildren(...all.map(({ id, device, lastSeenAt, current }) => row(device, current ? m.current : fill(m.seen, { date: moment(lastSeenAt) }),
      ...(current ? [] : [button(m.end, ({ currentTarget }) => void attempt(currentTarget as HTMLButtonElement, () => call('DELETE', `/sessions/${id}`)).then(drawSessions))]))));
  });
  await Promise.all([...(isMember ? [drawPeople()] : []), ...(isOwner ? [drawKeys()] : []), drawSessions()]);
};
