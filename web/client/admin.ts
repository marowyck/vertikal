/** The panel of whoever runs the installation. */
import { accountView } from './panel/account.ts';
import { clientsView, clientView, historyView } from './panel/admin.ts';
import { texts } from './panel/api.ts';
import { enter, openViews } from './panel/shell.ts';

const me = await enter('admin');
const { admin } = texts.panel;
openViews(texts.admin, [
  { path: 'clients', view: clientsView, item: 'clients', title: admin.title },
  { path: 'clients/:id', view: clientView, item: 'clients', title: admin.client },
  { path: 'history', view: historyView, item: 'history', title: admin.history },
  { path: 'account', view: accountView(me), item: 'account', title: admin.account },
]);
