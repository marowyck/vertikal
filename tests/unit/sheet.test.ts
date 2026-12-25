import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { loadTemplates } from '../../src/modules/catalog/index.ts';
import { templateFields } from '../../src/modules/videos/index.ts';
import { columnsOf, matchColumns } from '../../web/client/sheet/columns.ts';
import { cellText, dayOrder, indexFiles, isoDay, parseNumber, valueOf } from '../../web/client/sheet/convert.ts';
import { readExcel, writeExcel } from '../../web/client/sheet/excel.ts';
import { decode, parseCsv, tidy } from '../../web/client/sheet/read.ts';
import { buildData, cellFor, explainAt, findProblems, rowsOf, type Source } from '../../web/client/sheet/rows.ts';
import en from '../../web/i18n/en.ts';
import type { Schema } from '../../web/texts.ts';

const templates = await loadTemplates();
const schemaOf = (id: string) => templateFields(templates.find(id)!) as Schema;
const words = { errors: en.playground.fieldErrors, gone: 'gone', missing: 'no file {name}' };
const none = new Set<string>();

/** Everything a person does without touching anything: open the file and look at the table. */
function open(csv: string, template: string, language: string, files: { name: string; reference: string }[] = [], fixed: Record<string, string> = {}) {
  const schema = schemaOf(template);
  const texts = templates.find(template)!.translations?.[language];
  const columns = columnsOf(schema, texts);
  const sheet = tidy(parseCsv(csv));
  const sources = new Map<string, Source>([...matchColumns(sheet.headers, columns)].map(([path, column]) => [path, { column }]));
  for (const [path, text] of Object.entries(fixed)) if (!sources.has(path)) sources.set(path, { text });
  const rows = rowsOf(sheet, columns, sources, language, (key) => texts?.fields[key]?.options);
  const built = rows.map((row) => buildData(schema, columns, row, indexFiles(files)));
  return { schema, columns, rows, sources, built, problems: built.map((each) => findProblems(schema, each.data, none, words).map((p) => ({ cell: cellFor(p.path, each, columns), message: p.message }))) };
}

describe('files', () => {
  test('CSV with quotes, line breaks inside cells, and any separator', () => {
    expect(parseCsv('a,b\r\n"x, ""y""","1\n2"\r\n')).toEqual([['a', 'b'], ['x, "y"', '1\n2']]);
    expect(parseCsv('\uFEFFnome;preço\nPão, queijo;39,90')).toEqual([['nome', 'preço'], ['Pão, queijo', '39,90']]);
    expect(parseCsv('a\tb\n1\t2')).toEqual([['a', 'b'], ['1', '2']]);
    expect(parseCsv('sep=;\na;b\n1;2')).toEqual([['a', 'b'], ['1', '2']]);
    expect(parseCsv('')).toEqual([]);
  });

  test('encodings of older programs', () => {
    expect(decode(Buffer.from('Promoção', 'latin1'), 'pt-BR')).toBe('Promoção');
    expect(decode(Buffer.from('Promoção', 'utf8'), 'pt-BR')).toBe('Promoção');
    expect(decode(Buffer.from('\uFEFFOlá', 'utf16le'), 'pt-BR')).toContain('Olá');
    expect(decode(Buffer.from([0x8f, 0xa4, 0x95, 0x69]), 'ja')).toBe('商品');
  });

  test('skips titles, empty rows and empty columns', () => {
    expect(tidy([['Ofertas de maio', null], [null, null], ['nome', '', 'preço'], ['Pão', null, 2], ['', ' ', null], ['Bolo', null, null]]))
      .toEqual({ headers: ['nome', 'preço'], rows: [['Pão', 2], ['Bolo', null]] });
  });
});

describe('cells', () => {
  test.each([
    ['39,90', 39.9], ['39.90', 39.9], ['R$ 1.234,56', 1234.56], ['1,234.56', 1234.56], ['1.234', 1234], ['1,234', 1234], ['450.000', 450000], ['1 234,5', 1234.5],
    ['0,125', 0.125], ['1234.567', 1234.567], ['€12', 12], ['12 €', 12], ['USD 9.99', 9.99], ['1.234.567', 1234567], ['120 m²', 120], ['-3', -3],
    ['abc', undefined], ['12 a 15', undefined], ['1.2.3', undefined], ['', undefined], ['1,23,456', undefined],
  ])('number %s', (text, expected) => expect(parseNumber(text)).toBe(expected));

  test('numbers of Excel are read back as they were', () => {
    const { schema } = { schema: { type: 'number' } };
    for (const value of [39.9, 1.234, 0.1 + 0.2, 450000, 1234.5, 12]) expect(parseNumber(cellText(value, { schema }, 'dmy', 'pt-BR'))).toBeCloseTo(value, 9);
    expect([cellText(1234.5, { schema }, 'dmy', 'pt-BR'), cellText(1234.5, { schema }, 'dmy', 'en')]).toEqual(['1234,5', '1234.5']);
    expect(cellText(11987654321, { schema: { type: 'string' } }, 'dmy', 'pt-BR')).toBe('11987654321');
  });

  test('dates, with the order of the whole column', () => {
    expect(dayOrder(['03/04/2027', '25/04/2027'], 'en')).toBe('dmy');
    expect(dayOrder(['03/04/2027', '04/25/2027'], 'pt-BR')).toBe('mdy');
    expect([dayOrder(['03/04/2027'], 'en'), dayOrder(['03/04/2027'], 'en-GB'), dayOrder(['03/04/2027'], 'de')]).toEqual(['mdy', 'dmy', 'dmy']);
    expect(isoDay('3/4/27', 'dmy')).toBe('2027-04-03');
    expect(isoDay('2027年3月14日', 'dmy')).toBe('2027-03-14');
    expect(isoDay('31/02/2027', 'dmy')).toBeUndefined();
    const date = { schema: { type: 'string', format: 'date' } };
    expect(cellText(new Date('2027-03-14T00:00:00Z'), date, 'dmy', 'pt-BR')).toBe('2027-03-14');
    expect(cellText(new Date('1899-12-30T19:30:00Z'), { schema: { type: 'string' } }, 'dmy', 'pt-BR')).toBe('19:30');
  });

  test('photos by name, from the files already sent', () => {
    const files = indexFiles([{ name: 'Pão.JPG', reference: 'vertikal:file/1' }, { name: 'pão.jpg', reference: 'vertikal:file/old' }]);
    const photo = { schema: { type: 'string', format: 'uri' } };
    for (const text of ['pão.jpg', 'PÃO', 'C:\\fotos\\Pão.jpg', 'pa\u0303o.jpg']) expect(valueOf(text, photo, files), text).toBe('vertikal:file/1');
    expect(valueOf('cdn.example.com/a.jpg', photo, files)).toBe('https://cdn.example.com/a.jpg');
    expect(valueOf('bolo.jpg', photo, files)).toBe('bolo.jpg');
  });
});

describe('a whole spreadsheet', () => {
  const photo = 'https://images.unsplash.com/a.jpg';

  test('in Portuguese, with a comma for decimals', () => {
    const { built, problems, sources } = open(
      `Código;Produto;Preço de;Preço por;Foto 1;Foto 2;Benefícios;Válido até;CTA;Site;Cor\n1;Pão de queijo;"1.250,00";39,90;${photo};pao.jpg;"Quente | Feito na hora";25/12/2027;Peça já;brasa.example;D9482B\n`,
      'product-offer', 'pt-BR', [{ name: 'pao.jpg', reference: 'vertikal:file/9' }]);
    expect(sources.has('priceNote')).toBe(false);
    expect(problems).toEqual([[]]);
    expect(built[0]!.data).toEqual({
      productName: 'Pão de queijo', price: 39.9, originalPrice: 1250, benefits: ['Quente', 'Feito na hora'], photos: [photo, 'vertikal:file/9'],
      callToAction: 'Peça já', contact: 'brasa.example', validUntil: '2027-12-25', primaryColor: '#D9482B',
    });
    expect(templates.find('product-offer')!.schema.safeParse(built[0]!.data).success).toBe(true);
  });

  test('the file of the guide, with one text for every row', () => {
    const { built, problems } = open(readFileSync(new URL('../../examples/offers.csv', import.meta.url), 'utf8'), 'product-offer', 'en', [], { callToAction: 'Order now', contact: 'brasa.example', primaryColor: '#F2A413' });
    expect(problems).toEqual([[], []]);
    expect(built[1]!.data).toMatchObject({ productName: 'Cheeseburger, onion rings and soda', price: 14.9 });
    expect(built[1]!.data).not.toHaveProperty('originalPrice');
  });

  test('says what is wrong in the cell where it is', () => {
    const { problems } = open(`name,price,photo 1,photo 3,cta,contact,color\n,abc,,nada.jpg,Go 😀,x,red\n`, 'product-offer', 'en');
    expect(problems[0]).toEqual([
      { cell: 'productName', message: words.errors.required }, { cell: 'price', message: words.errors.number }, { cell: 'photos.2', message: 'no file nada.jpg' },
      { cell: 'callToAction', message: words.errors.characters }, { cell: 'primaryColor', message: words.errors.color },
    ]);
    expect(open('name,price\nPão,1', 'product-offer', 'en').problems[0]!.find(({ cell }) => cell === 'photos.0')?.message).toContain('from 1 to 5');
  });

  test('groups and lists of groups', () => {
    const job = open('Vaga;Empresa;Local;Modelo de trabalho;Salário;CTA;Contato;Cor\nPadeira;Brasa;Recife;Presencial;2.500;Venha;x.example;#112233', 'job-opening', 'pt-BR');
    expect(job.problems).toEqual([[]]);
    expect(job.built[0]!.data).toMatchObject({ workModel: 'onsite', salary: { min: 2500 } });
    // A choice alone does not make the optional group.
    expect(open('Vaga;Empresa;Local;Modelo;CTA;Contato;Cor\nPadeira;Brasa;Recife;Remoto;Venha;x.example;#112233', 'job-opening', 'pt-BR', [], { 'salary.period': 'month' }).built[0]!.data).not.toHaveProperty('salary');

    const story = templates.find('story')!;
    const columns = columnsOf(schemaOf('story'), story.translations?.es);
    const row = { 'slides.0.title': 'Uno', 'slides.2.title': 'Dos', 'slides.3.title': 'x'.repeat(90), primaryColor: '#112233' };
    const built = buildData(schemaOf('story'), columns, row, new Map());
    expect((built.data.slides as unknown[]).length).toBe(3);
    const [problem] = findProblems(schemaOf('story'), built.data, none, words);
    expect(cellFor(problem!.path, built, columns)).toBe('slides.3.title');
  });

  test('explains what only the server knows', () => {
    const { built, columns, schema } = open(`name,old price,price,photo,cta,contact,color\nA,5,10,${photo},Go,x,#112233`, 'product-offer', 'en');
    expect(cellFor('originalPrice', built[0]!, columns)).toBe('originalPrice');
    expect(explainAt(schema, built[0]!.data, 'originalPrice', 'Must be higher than the price', words)).toBe(words.errors.higher);
  });

  test('a brand makes fields optional', () => {
    const covered = new Set(['contact', 'primaryColor']);
    const columns = columnsOf(schemaOf('product-offer'), undefined, covered);
    expect(columns.filter(({ required }) => required).map(({ path }) => path)).toEqual(['productName', 'price', 'photos.0', 'callToAction']);
    expect(findProblems(schemaOf('product-offer'), { productName: 'A', price: 1, photos: [photo], callToAction: 'Go' }, covered, words)).toEqual([]);
  });

  test('an Excel file keeps texts, numbers and dates', async () => {
    const file = await writeExcel('Ofertas: maio/junho', ['Produto', 'Preço', 'Válido até'], ['Pão de açúcar & "queijo"', 39.9, new Date('2027-12-25T00:00:00Z')]);
    const sheet = tidy(await readExcel(file));
    expect(sheet).toEqual({ headers: ['Produto', 'Preço', 'Válido até'], rows: [['Pão de açúcar & "queijo"', 39.9, new Date('2027-12-25T00:00:00Z')]] });
  });

  test('every template recognises its own model, in every language', () => {
    for (const template of templates.all()) {
      for (const language of ['en', 'pt-BR', 'es', 'fr', 'de', 'it', 'ja']) {
        const columns = columnsOf(schemaOf(template.id), template.translations?.[language]);
        const found = matchColumns(columns.map(({ label }) => label), columns);
        expect(columns.map(({ path }) => found.get(path)), `${template.id} ${language}`).toEqual(columns.map((_, index) => index));
      }
    }
  });
});
