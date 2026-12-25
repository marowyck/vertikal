import { SchemaForm } from '../form.ts';
import { type Brand, call, failureOf, reasonFor, texts } from './api.ts';
import { fileOf, mediaField } from './media.ts';
import { attempt, button, confirmAction, element, emptyState, fill, heading, notify, openDialog, type View, withIcon } from './ui.ts';

const { brands: m, common, media } = texts.panel;
const MOST = 20;

export const brandsView: View = async (root, _parameters, signal) => {
  const add = withIcon('create', button(m.add, () => edit(), 'button'));
  heading(root, { title: m.title, lead: m.lead }, add);
  const list = element('ul', { className: 'brand-cards' });
  const nothing = element('div');
  root.append(list, nothing);

  const reload = () => attempt(undefined, async () => {
    const { brands } = await call<{ brands: Brand[] }>('GET', '/v1/brands', { signal });
    add.disabled = brands.length >= MOST;
    list.replaceChildren(...brands.map((brand) => {
      const band = element('div', { className: 'band' });
      if (brand.primaryColor) band.style.backgroundColor = brand.primaryColor;
      if (brand.logoUrl) void fileOf(brand.logoUrl).then((file) => file && band.append(element('img', { src: file.thumbnailUrl ?? file.url, alt: '' })));
      return element('li', { className: 'box' },
        band,
        element('div', { className: 'what' }, element('strong', { textContent: brand.name }), element('span', { className: 'note', textContent: brand.contact ?? brand.phone ?? '' }), brand.isDefault ? element('span', { className: 'badge', textContent: m.default }) : undefined),
        element('div', { className: 'actions' },
          ...(brand.isDefault ? [] : [button(m.makeDefault, ({ currentTarget }) => void attempt(currentTarget as HTMLButtonElement, () => save({ ...brand, isDefault: true }, brand.id)).then(reload))]),
          button(common.edit, () => edit(brand)),
          button(common.delete, () => confirmAction(`${m.delete}?`, m.deleteText, common.delete, () => call('DELETE', `/v1/brands/${brand.id}`), () => {
            notify(common.deleted);
            void reload();
          }))));
    }));
    nothing.replaceChildren(...(brands.length ? [] : [emptyState(m.empty)]));
  });
  const save = async (brand: Partial<Brand>, id?: string) => {
    const { id: _, ...body } = brand;
    await call(id ? 'PUT' : 'POST', `/v1/brands${id ? `/${id}` : ''}`, { body });
  };
  const edit = (brand?: Brand) => {
    const fields = element('div');
    const problem = element('p', { className: 'error' });
    problem.setAttribute('role', 'alert');
    const submit = element('button', { type: 'submit', className: 'button', textContent: common.save });
    const form = element('form', { noValidate: true }, fields, problem, element('div', { className: 'actions' }, button(common.cancel, () => dialog.close(), 'button quiet'), submit));
    const dialog = openDialog(brand?.name ?? m.add, form);
    const { id: _, isDefault = false, ...values } = brand ?? {};
    const inputs = new SchemaForm(fields, texts.brandSchema, values, {
      ui: texts.ui, texts: { name: '', description: '', fields: m.fields }, media: mediaField, gone: media.gone, itemLabel: (n) => fill(media.item, { n }), onChange() {}, onResize() {},
    });
    fields.querySelector('input')?.focus();
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      inputs.clearErrors();
      problem.textContent = '';
      submit.disabled = true;
      save({ ...(inputs.read() as Partial<Brand>), isDefault }, brand?.id).then(() => {
        dialog.close();
        notify(common.saved);
        void reload();
      }, (error: unknown) => {
        const { code, fields: failures } = failureOf(error);
        problem.textContent = inputs.showErrors(failures) ? texts.ui.fix : reasonFor(code);
      }).finally(() => (submit.disabled = false));
    });
  };
  await reload();
};
