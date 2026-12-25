/** From a spreadsheet to videos: choose the file, match its columns, fix the rows, send them. */
import { showScenes } from '../scenes.ts';
import { type Column, columnsOf, matchColumns } from '../sheet/columns.ts';
import { dayOrder, indexFiles, isoDay } from '../sheet/convert.ts';
import { type Cell, decode, parseCsv, type Sheet, tidy } from '../sheet/read.ts';
import { type Built, buildData, cellFor, explainAt, findProblems, type Row, rowsOf, type Source } from '../sheet/rows.ts';
import { type BatchView, type Brand, call, failureOf, language, reasonFor, texts, type Usage } from './api.ts';
import { FORMATS } from './create.ts';
import { ACCEPT, listFiles, upload } from './media.ts';
import { go } from './router.ts';
import { attempt, box, button, confirmAction, element, fill, heading, link, moment, notify, number, openDialog, radios, select, type View, withIcon } from './ui.ts';

const { sheet: m, common, create } = texts.panel;
const { ui } = texts;
const SAVED = 'vertikal-panel-sheet';
const MAX_ROWS = 500;
const PART = 100;
const PAGE = 50;
const words = { errors: ui.fieldErrors, gone: texts.panel.media.gone, missing: m.missing };

interface Request { template: string; data: unknown; format?: string; brand?: string }
interface Work {
  template: string;
  format: string;
  /** Undefined until chosen, so that the default brand is used. */
  brand?: string;
  name: string;
  sheet?: Sheet;
  sources: [string, Source][];
  rows?: Row[];
  /** Confirmed, and still being sent. The contents cannot change anymore. */
  sending?: { id: string; requests: Request[]; done: number; opened: boolean };
}

const fresh = (): Work => ({ template: texts.catalog[0]!.id, format: FORMATS[0]!, name: '', sources: [] });

function restore(): Work {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SAVED) ?? 'null') as Work | null;
    if (!saved || !texts.catalog.some(({ id }) => id === saved.template)) return fresh();
    for (const row of saved.sheet?.rows ?? []) row.forEach((cell, index) => {
      if (typeof cell === 'object' && cell !== null && 'day' in cell) row[index] = new Date(cell.day as number);
    });
    return saved;
  } catch {
    return fresh();
  }
}
function keep(work: Work): void {
  const sheet = work.sheet && { ...work.sheet, rows: work.sheet.rows.map((row) => row.map((cell) => (cell instanceof Date ? { day: cell.getTime() } : cell))) };
  try {
    sessionStorage.setItem(SAVED, JSON.stringify({ ...work, sheet }));
  } catch {
    // Too large to keep. It still works while the page is open.
    sessionStorage.removeItem(SAVED);
  }
}

const refuse = (code: string) => { throw { code, message: '', fields: [] }; };

async function readFile(file: File): Promise<Sheet> {
  if (file.size > 10 * 1024 * 1024) refuse('too_large');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const starts = (...signature: number[]) => signature.every((byte, index) => bytes[index] === byte);
  if (starts(0xd0, 0xcf, 0x11, 0xe0)) refuse('sheet_old');
  let grid: Cell[][] = [];
  if (starts(0x50, 0x4b)) {
    const { readExcel } = await import('../sheet/excel.ts');
    grid = await readExcel(file).catch(() => refuse('sheet_unreadable') as never);
  } else {
    // A text has no zeros, except in UTF-16, which says so in its first bytes.
    if (!starts(0xff, 0xfe) && !starts(0xfe, 0xff) && bytes.subarray(0, 4096).includes(0)) refuse('sheet_unreadable');
    grid = parseCsv(decode(bytes, language));
  }
  const sheet = tidy(grid);
  if (sheet.rows.length === 0) refuse('sheet_empty');
  if (sheet.rows.length > MAX_ROWS) refuse('sheet_long');
  return sheet;
}

function saveAs(blob: Blob, name: string): void {
  const link = element('a', { href: URL.createObjectURL(blob), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

export const sheetView: View = async (root, _parameters, signal) => {
  heading(root, { title: m.title, lead: m.lead });
  const [{ brands }, usage, { batches }] = await Promise.all([
    call<{ brands: Brand[] }>('GET', '/v1/brands', { signal }), call<Usage>('GET', '/v1/usage', { signal }), call<{ batches: BatchView[] }>('GET', '/batches', { signal }),
  ]);
  let work = restore();
  const stage = element('div', { className: 'steps' });
  const steps = element('ol', { className: 'progress-steps' }, ...Object.values(m.steps).map((textContent) => element('li', { textContent })));
  root.append(steps, stage);
  const markStep = (step: keyof typeof m.steps) => {
    const index = Object.keys(m.steps).indexOf(step);
    for (const [position, item] of [...steps.children].entries()) {
      item.classList.toggle('done', position < index);
      if (position === index) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    }
  };

  const entry = () => texts.catalog.find(({ id }) => id === work.template)!;
  const labels = () => texts.templates[work.template];
  const brand = () => (work.brand === undefined ? brands.find(({ isDefault }) => isDefault) : brands.find(({ id }) => id === work.brand));
  const covered = () => new Set(Object.entries(entry().brand).filter(([, name]) => brand()?.[name as keyof Brand]).map(([path]) => path));
  const columns = () => columnsOf(entry().fields, labels(), covered());
  const optionsOf = (key: string) => labels()?.fields[key]?.options;
  const show = (title: string, ...content: (Node | undefined)[]) => {
    const h2 = element('h2', { textContent: title, tabIndex: -1 });
    stage.replaceChildren(h2, ...content.filter((node) => node !== undefined));
    return h2;
  };
  const startAgain = () => {
    work = { ...fresh(), template: work.template, format: work.format, ...(work.brand === undefined ? {} : { brand: work.brand }) };
    keep(work);
    start();
  };

  function start(): void {
    markStep('file');
    const templates = radios('template', 'templates', ui.template, texts.catalog.map(({ id, name }) => ({
      value: id, content: [texts.stills[id] ? element('img', { src: texts.stills[id], alt: '', width: 480, height: 853 }) : element('i', {}), element('span', { textContent: texts.templates[id]?.name ?? name })],
    })), work.template);
    const formats = radios('format', 'formats', ui.format, FORMATS.map((ratio) => ({ value: ratio, content: [element('i', { className: `r${ratio.replace(':', '')}` }), element('span', { textContent: ratio })] })), work.format);
    const brandSelect = select([['', create.noBrand], ...brands.map(({ id, name }) => [id, name] as [string, string])], brand()?.id ?? '');
    brandSelect.id = 'brand';
    const chosen = (box: HTMLElement) => box.querySelector<HTMLInputElement>(':checked')!.value;
    const remember = () => {
      work = { ...work, template: chosen(templates), format: chosen(formats) };
      keep(work);
    };
    for (const box of [templates, formats]) box.addEventListener('change', remember);
    brandSelect.addEventListener('change', () => { work.brand = brandSelect.value; keep(work); });

    const input = element('input', { type: 'file', accept: '.xlsx,.csv,.tsv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', className: 'visually-hidden', tabIndex: -1 });
    const choose = withIcon('upload', button(m.choose, () => input.click(), 'button'));
    const open = (file: File | undefined) => file && attempt(choose, async () => {
      const sheet = await readFile(file);
      const table = columns();
      const sources = new Map<string, Source>([...matchColumns(sheet.headers, table)].map(([path, column]) => [path, { column }]));
      for (const { path, schema, required } of table) {
        if (sources.has(path) || covered().has(path)) continue;
        // Shown from the start, because someone has to decide them.
        if (path === 'locale' && schema.enum?.includes(language)) sources.set(path, { text: language });
        else if (path === 'locale' || path === 'currency') sources.set(path, { text: String(schema.default ?? '') });
        else if (required) sources.set(path, { text: '' });
      }
      work = { ...work, name: file.name.replace(/\.\w+$/, '').slice(0, 120), sheet, sources: [...sources] };
      delete work.rows;
      keep(work);
      match().focus();
    });
    input.addEventListener('change', () => void open(input.files![0]));
    const model = button(m.model, () => void attempt(model, async () => {
      const { writeExcel } = await import('../sheet/excel.ts');
      const example: unknown = { ...entry().example, ...texts.examples[entry().id] };
      const table = columns();
      const values = table.map(({ path, key, schema }) => {
        const value = path.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], example);
        if (schema.format === 'date' && value) return new Date(`${value as string}T00:00:00Z`);
        return schema.enum ? optionsOf(key)?.[String(value ?? schema.default)] ?? (value as string) ?? String(schema.default ?? '') : (value as string | number | undefined);
      });
      saveAs(await writeExcel(labels()?.name ?? entry().name, table.map(({ label }) => label), values), `vertikal-${entry().id}.xlsx`);
    }), 'button quiet');
    const drop = element('div', { className: 'drop' }, element('div', { className: 'actions' }, choose, model), input, element('p', { className: 'note', textContent: fill(m.drop, { max: MAX_ROWS }) }), element('p', { className: 'note', textContent: m.modelNote }));
    for (const name of ['dragenter', 'dragover', 'dragleave', 'drop'] as const) {
      drop.addEventListener(name, (event) => {
        event.preventDefault();
        drop.classList.toggle('over', name === 'dragenter' || name === 'dragover');
        if (name === 'drop') void open(event.dataTransfer?.files[0]);
      });
    }
    const recent = batches.length ? box(element('header', { className: 'box-head' }, element('h2', { textContent: m.recent })), element('ul', { className: 'rows' }, ...batches.map((batch) =>
      element('li', {}, element('div', { className: 'what' }, link(`${texts.app}/batches/${batch.id}`, batch.name), element('p', { className: 'note', textContent: [moment(batch.createdAt), stateOf(batch)].join(' · ') })))))) : undefined;
    stage.replaceChildren(
      box(templates, element('div', { className: 'pair' }, formats, ...(brands.length ? [element('div', { className: 'field' }, element('label', { htmlFor: 'brand', textContent: create.brand }), brandSelect)] : [])), drop),
      ...(recent ? [recent] : []),
    );
  }

  function match(): HTMLElement {
    markStep('columns');
    const sheet = work.sheet!;
    const sources = new Map(work.sources);
    const table = columns();
    const choice = (column: Column): HTMLElement => {
      const { path, key, schema, label, required } = column;
      const id = `m-${path}`;
      const source = sources.get(path);
      const control = select([['', m.none], ['=', m.same], ...sheet.headers.map((header, index) => [String(index), fill(m.from, { name: header || String(index + 1) })] as [string, string])], source ? ('text' in source ? '=' : String(source.column)) : '');
      control.id = id;
      const value = schema.enum
        ? select([['', '…'], ...schema.enum.map((option) => [option, optionsOf(key)?.[option] ?? option] as [string, string])], source && 'text' in source ? source.text : '')
        : element('input', { type: schema.format === 'date' ? 'date' : 'text', value: source && 'text' in source ? source.text : '', placeholder: m.value });
      value.setAttribute('aria-label', `${label}: ${m.value}`);
      const sample = element('p', { className: 'note sample' });
      const update = () => {
        if (control.value === '') sources.delete(path);
        else sources.set(path, control.value === '=' ? { text: value.value } : { column: Number(control.value) });
        value.hidden = control.value !== '=';
        const index = Number(control.value);
        const first = control.value === '' || control.value === '=' ? undefined : sheet.rows.find((row) => row[index] !== null)?.[index];
        sample.textContent = first === undefined ? '' : first instanceof Date ? first.toLocaleDateString(language, { timeZone: 'UTC' }) : String(first).slice(0, 60);
        work.sources = [...sources];
        delete work.rows;
        keep(work);
      };
      for (const each of [control, value]) each.addEventListener('change', update);
      update();
      return element('div', { className: 'link-row' }, element('label', { htmlFor: id, textContent: required ? label : `${label} (${ui.optional})` }), element('div', { className: 'link-from' }, control, value, sample));
    };
    // What the person has to look at. The rest waits behind a button.
    const main = table.filter(({ path, required }) => required || sources.has(path));
    const others = table.filter((column) => !main.includes(column));
    const go = button(m.next, () => {
      work.rows = rowsOf(sheet, table, sources, language, optionsOf);
      keep(work);
      void rows().then((h2) => h2.focus());
    }, 'button');
    return show(
      m.match, element('p', { className: 'note', textContent: fill(m.matchLead, { file: work.name, count: sheet.rows.length }) }),
      box(element('div', { className: 'links' }, ...main.map(choice)),
        others.length ? element('details', { className: 'others' }, element('summary', { textContent: fill(m.more, { count: others.length }) }), element('div', { className: 'links' }, ...others.map(choice))) : undefined),
      element('div', { className: 'submit' }, go, button(m.other, startAgain, 'button quiet')),
    );
  }

  async function rows(): Promise<HTMLElement> {
    markStep('rows');
    const schema = entry().fields;
    const sources = new Map(work.sources);
    const brandPaths = covered();
    const table = columns();
    const list = work.rows!;
    // Lists written in one cell fill in places that no column of the file names.
    const shown = table.filter(({ path, required }) => required || sources.has(path) || list.some((row) => row[path]));
    const files = new Map<string, string>();
    const names = element('datalist', { id: 'file-names' });
    const loadFiles = async () => {
      const all = [];
      let cursor: string | null | undefined;
      do {
        const page = await listFiles('', cursor, signal);
        all.push(...page.files);
        cursor = page.nextCursor;
      } while (cursor);
      files.clear();
      for (const [name, reference] of indexFiles(all)) files.set(name, reference);
      names.replaceChildren(...all.map(({ name }) => element('option', { value: name })));
    };
    await loadFiles();

    interface Checked { built: Built; cells: Map<string, string>; whole: string[] }
    const check = (row: Row, refused: { path: string; message: string }[] = []): Checked => {
      const built = buildData(schema, table, row, files);
      const problems = [...findProblems(schema, built.data, brandPaths, words), ...refused.map(({ path, message }) => ({ path, message: explainAt(schema, built.data, path, message, words) }))];
      const checked: Checked = { built, cells: new Map(), whole: [] };
      for (const { path, message } of problems) {
        const cell = cellFor(path, built, shown);
        if (cell === undefined) checked.whole.push(message);
        else if (!checked.cells.has(cell)) checked.cells.set(cell, message);
      }
      return checked;
    };
    let checked = list.map((row) => check(row));
    const isBad = ({ cells, whole }: Checked) => cells.size + whole.length > 0;

    let page = 0;
    const onlyBad = element('input', { type: 'checkbox' });
    const count = element('p', { className: 'note' });
    count.setAttribute('role', 'status');
    const name = element('input', { type: 'text', value: work.name, maxLength: 120, id: 'batch-name' });
    const body = element('tbody', {});
    const pager = element('div', { className: 'actions pager' });
    const make = button('', () => confirm(), 'button');
    const photos = element('input', { type: 'file', accept: ACCEPT.image, multiple: true, className: 'visually-hidden', tabIndex: -1 });
    const send = button(m.upload, () => photos.click());
    let saving: ReturnType<typeof setTimeout> | undefined;
    const save = () => {
      clearTimeout(saving);
      saving = setTimeout(() => keep(work), 400);
    };
    signal.addEventListener('abort', () => { if (work.rows) { clearTimeout(saving); keep(work); } }, { once: true });

    const summary = () => {
      const bad = checked.filter(isBad).length;
      stage.querySelector('h2')!.textContent = fill(m.rows, { count: list.length });
      count.textContent = bad ? fill(m.bad, { count: bad }) : '';
      make.textContent = fill(m.make, { count: list.length - bad });
      make.disabled = list.length === bad;
      send.hidden = !shown.some(({ schema: { format } }) => format === 'uri');
    };
    const line = (index: number): HTMLTableRowElement => {
      const row = list[index]!;
      const tr = element('tr', {});
      const cells = new Map<string, { control: HTMLElement; error: HTMLElement }>();
      const whole = element('p', { className: 'error' });
      const mark = () => {
        const state = checked[index]!;
        tr.classList.toggle('bad-row', isBad(state));
        whole.textContent = state.whole[0] ?? '';
        for (const [path, { control, error }] of cells) {
          const message = state.cells.get(path) ?? '';
          error.textContent = message;
          control.setAttribute('aria-invalid', String(message !== ''));
        }
      };
      const remove = button('×', () => {
        list.splice(index, 1);
        checked.splice(index, 1);
        save();
        draw();
        body.querySelectorAll<HTMLElement>('.remove-row')[Math.min(tr.sectionRowIndex, body.rows.length - 1)]?.focus();
      }, 'small remove-row');
      remove.setAttribute('aria-label', fill(m.removeRow, { n: index + 1 }));
      const look = button(m.preview, () => preview(index));
      look.setAttribute('aria-label', `${m.preview}, ${fill(m.row, { n: index + 1 })}`);
      const head = element('th', { scope: 'row' }, element('span', { textContent: String(index + 1) }), look, remove, whole);
      const makeCell = (column: Column): HTMLTableCellElement => {
        const { path, key, schema: at, label } = column;
        const text = row[path] ?? '';
        const error = element('p', { className: 'error', id: `e-${index}-${path}` });
        const known = at.enum && (text === '' || at.enum.includes(text));
        const control = known
          ? select([['', '…'], ...at.enum!.map((option) => [option, optionsOf(key)?.[option] ?? option] as [string, string])], text)
          : element('input', { type: at.format === 'date' && /^(\d{4}-\d{2}-\d{2})?$/.test(text) ? 'date' : 'text', value: text, spellcheck: false });
        if (at.format === 'uri') control.setAttribute('list', names.id);
        control.dataset.path = path;
        control.setAttribute('aria-label', `${label}, ${fill(m.row, { n: index + 1 })}`);
        control.setAttribute('aria-describedby', error.id);
        control.addEventListener('input', () => {
          row[path] = control.value;
          checked[index] = check(row);
          mark();
          summary();
          save();
        });
        control.addEventListener('change', () => {
          const day = at.format === 'date' && control instanceof HTMLInputElement && control.type === 'text' ? isoDay(control.value.trim(), dayOrder([], language)) : undefined;
          const option = at.enum && !known ? at.enum.find((each) => each === control.value) : undefined;
          if (day === undefined && option === undefined) return;
          row[path] = day ?? option!;
          checked[index] = check(row);
          td.replaceWith(makeCell(column));
          mark();
          summary();
        });
        control.addEventListener('keydown', (event: Event) => {
          if (!(event instanceof KeyboardEvent) || event.key !== 'Enter') return;
          event.preventDefault();
          const next = (event.shiftKey ? tr.previousElementSibling : tr.nextElementSibling)?.querySelector<HTMLElement>(`[data-path="${CSS.escape(path)}"]`);
          next?.focus();
        });
        cells.set(path, { control, error });
        const td = element('td', { className: at.type === 'string' && !at.enum && at.format !== 'date' && at.format !== 'color' ? 'wide' : '' }, control, error);
        return td;
      };
      tr.append(head, ...shown.map(makeCell));
      mark();
      return tr;
    };
    const draw = () => {
      const visible = list.map((_, index) => index).filter((index) => !onlyBad.checked || isBad(checked[index]!));
      page = Math.max(0, Math.min(page, Math.ceil(visible.length / PAGE) - 1));
      const part = visible.slice(page * PAGE, (page + 1) * PAGE);
      body.replaceChildren(...part.map(line));
      if (!list.length) body.append(element('tr', {}, element('td', { colSpan: shown.length + 1, textContent: m.emptyRow })));
      const turn = (label: string, step: number, off: boolean) => {
        const node = button(label, () => { page += step; draw(); pager.scrollIntoView({ block: 'nearest' }); });
        node.disabled = off;
        return node;
      };
      pager.replaceChildren(...(visible.length > PAGE ? [
        turn(m.previous, -1, page === 0), element('span', { className: 'note', textContent: fill(m.range, { from: page * PAGE + 1, to: page * PAGE + part.length, count: visible.length }) }), turn(m.following, 1, (page + 1) * PAGE >= visible.length),
      ] : []));
      summary();
    };
    onlyBad.addEventListener('change', () => { page = 0; draw(); });
    name.addEventListener('input', () => { work.name = name.value; save(); });
    photos.addEventListener('change', () => void attempt(send, async () => {
      const text = send.textContent;
      try {
        const sent = await upload(photos.files!, (each) => (send.textContent = fill(texts.panel.media.uploading, { name: each })));
        notify(fill(texts.panel.files.added, { count: sent.length }));
      } finally {
        send.textContent = text;
        photos.value = '';
        // Those before a problem were sent.
        await loadFiles();
        checked = list.map((row) => check(row));
        draw();
      }
    }));

    const requestOf = (index: number): Request => ({
      template: work.template, data: checked[index]!.built.data, ...(work.format === FORMATS[0] ? {} : { format: work.format }), ...(brand() ? { brand: brand()!.id } : {}),
    });
    /** Puts the problems the server found in their cells. */
    const refuseRow = (index: number, fields: { path: string; message: string }[]) => {
      checked[index] = check(list[index]!, fields.map(({ path, message }) => ({ path: path.replace(/^data\.?/, ''), message })));
    };

    function preview(index: number): void {
      if (isBad(checked[index]!)) return notify(ui.fix, true);
      const picture = element('img', { alt: '', hidden: true, className: 'large' });
      const scenes = element('div', { className: 'scenes', hidden: true });
      const status = element('p', { className: 'note', textContent: ui.previewing });
      status.setAttribute('role', 'status');
      const dialog = openDialog(fill(m.row, { n: index + 1 }), picture, scenes, status);
      call<{ images: { image: string }[]; durationSeconds: number }>('POST', '/v1/previews', { body: requestOf(index), signal }).then(({ images, durationSeconds }) => {
        picture.hidden = false;
        showScenes(scenes, picture, images, (n) => fill(ui.scene, { n }));
        status.textContent = fill(ui.previewed, { count: images.length, seconds: number(Math.round(durationSeconds)) });
      }).catch((error: unknown) => {
        if (signal.aborted) return;
        const { code, fields } = failureOf(error);
        status.textContent = reasonFor(code);
        if (!fields.length) return;
        dialog.close();
        refuseRow(index, fields);
        draw();
        notify(ui.fix, true);
      });
    }

    function confirm(): void {
      const good = list.map((_, index) => index).filter((index) => !isBad(checked[index]!));
      if (!good.length) return notify(m.nothing, true);
      const enough = good.length <= usage.remaining;
      const left = fill(common.left, { count: number(usage.remaining) });
      const status = element('p', { className: 'note' });
      status.setAttribute('role', 'status');
      const go = button(fill(m.make, { count: good.length }), () => void attempt(go, async () => {
        status.textContent = m.checking;
        try {
          const requests = good.map(requestOf);
          let refused = 0;
          for (let from = 0; from < requests.length; from += PART) {
            const { fields } = await call<{ fields: { path: string; message: string }[] }>('POST', '/batches/check', { body: { videos: requests.slice(from, from + PART) }, signal });
            const byRow = Map.groupBy(fields, ({ path }) => Number(path.split('.')[1]));
            for (const [position, problems] of byRow) refuseRow(good[from + position]!, problems.map(({ path, message }) => ({ path: path.split('.').slice(2).join('.'), message })));
            refused += byRow.size;
          }
          if (refused) {
            dialog.close();
            onlyBad.checked = true;
            page = 0;
            draw();
            return notify(ui.fix, true);
          }
          work = { ...work, name: name.value.trim() || labels()?.name || entry().name, sending: { id: crypto.randomUUID(), requests, done: 0, opened: false } };
          delete work.rows;
          delete work.sheet;
          clearTimeout(saving);
          keep(work);
          dialog.close();
          void sendAll();
        } finally {
          status.textContent = '';
        }
      }), 'button');
      const cancel = button(common.cancel, () => dialog.close(), 'button quiet');
      const dialog = openDialog(m.confirmTitle, element('p', { textContent: fill(m.left, { count: number(good.length), left }) }),
        ...(good.length < list.length ? [element('p', { textContent: fill(m.skipped, { count: list.length - good.length }) })] : []),
        ...(enough ? [] : [element('p', { className: 'error', textContent: fill(m.tooMany, { left: number(usage.remaining) }) })]),
        status, element('div', { className: 'actions' }, cancel, ...(enough ? [go] : [])));
      dialog.classList.add('narrow');
      (enough ? go : cancel).focus();
    }

    const back = (title: string, then: () => void) => button(title, () => confirmAction(`${title}?`, m.backText, title, async () => then()), 'button quiet');
    const h2 = show(
      fill(m.rows, { count: list.length }),
      element('div', { className: 'toolbar' }, element('label', { htmlFor: name.id }, element('span', { textContent: m.name }), name), element('label', { className: 'tick' }, onlyBad, element('span', { textContent: m.onlyBad })), send, photos),
      count, names,
      element('div', { className: 'grid-scroll', tabIndex: 0 }, element('table', { className: 'cells' }, element('thead', {}, element('tr', {}, element('td', {}), ...shown.map(({ label }) => element('th', { scope: 'col', textContent: label })))), body)),
      pager,
      element('div', { className: 'submit' }, make, ...(work.sheet ? [back(m.columns, () => match().focus())] : []), back(m.other, startAgain)),
    );
    const scroll = stage.querySelector('.grid-scroll')!;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', m.title);
    draw();
    return h2;
  }

  async function sendAll(): Promise<void> {
    markStep('sending');
    const sending = work.sending!;
    const { id, requests } = sending;
    const total = requests.length;
    const bar = element('progress', { max: total, value: sending.done });
    const status = element('p', { className: 'note' });
    status.setAttribute('role', 'status');
    const actions = element('div', { className: 'actions' });
    show(work.name, box(bar, status, actions)).focus();
    const finish = () => {
      work = { ...fresh(), template: work.template, format: work.format };
      sessionStorage.removeItem(SAVED);
      go(`${texts.app}/batches/${id}`);
    };
    try {
      if (!sending.opened) await call('PUT', `/batches/${id}`, { body: { name: work.name, total }, signal });
      sending.opened = true;
      while (sending.done < total) {
        status.textContent = fill(m.sending, { done: number(sending.done), total: number(total) });
        const videos = requests.slice(sending.done, sending.done + PART);
        await call('POST', `/batches/${id}/videos`, { body: { offset: sending.done, videos }, signal });
        sending.done += videos.length;
        bar.value = sending.done;
        keep(work);
      }
      finish();
    } catch (error) {
      if (signal.aborted) return;
      status.textContent = `${reasonFor(failureOf(error).code)} ${fill(m.stopped, { done: number(sending.done), total: number(total) })}`;
      const stop = button(m.finish, sending.done ? finish : startAgain, 'button quiet');
      const again = button(m.resume, () => void sendAll(), 'button');
      actions.replaceChildren(again, stop);
      again.focus();
    }
  }

  if (work.sending) await sendAll();
  else if (work.rows) await rows();
  else if (work.sheet) match();
  else start();
};

export const stateOf = ({ ready, total, failed }: BatchView) => [fill(m.done, { ready: number(ready), total: number(total) }), ...(failed ? [fill(m.failedCount, { count: number(failed) })] : [])].join(' · ');
