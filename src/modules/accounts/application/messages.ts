import type { Language } from '../domain/person.ts';
import type { Message } from './ports.ts';

interface Texts {
  login: { subject: string; text: string; button: string; note: string };
  invitation: { subject: string; text: string; button: string; note: string };
}

const TEXTS: Record<Language, Texts> = {
  en: {
    login: { subject: 'Your link to sign in to Vertikal', text: 'Use this link to sign in.', button: 'Sign in', note: 'It works once, for 15 minutes. If you did not ask for it, ignore this message.' },
    invitation: { subject: 'You have been invited to Vertikal', text: '{client} invited you to make videos with Vertikal.', button: 'Accept the invitation', note: 'The link works once, for 7 days. If you do not know who sent it, ignore this message.' },
  },
  'pt-BR': {
    login: { subject: 'Seu link para entrar no Vertikal', text: 'Use este link para entrar.', button: 'Entrar', note: 'Ele funciona uma vez, por 15 minutos. Se você não pediu, ignore esta mensagem.' },
    invitation: { subject: 'Você recebeu um convite para o Vertikal', text: '{client} convidou você para fazer vídeos com o Vertikal.', button: 'Aceitar o convite', note: 'O link funciona uma vez, por 7 dias. Se você não sabe quem enviou, ignore esta mensagem.' },
  },
  es: {
    login: { subject: 'Tu enlace para entrar en Vertikal', text: 'Usa este enlace para entrar.', button: 'Entrar', note: 'Funciona una vez, durante 15 minutos. Si no lo pediste, ignora este mensaje.' },
    invitation: { subject: 'Tienes una invitación a Vertikal', text: '{client} te invitó a hacer vídeos con Vertikal.', button: 'Aceptar la invitación', note: 'El enlace funciona una vez, durante 7 días. Si no sabes quién lo envió, ignora este mensaje.' },
  },
  fr: {
    login: { subject: 'Votre lien de connexion à Vertikal', text: 'Utilisez ce lien pour vous connecter.', button: 'Se connecter', note: 'Il fonctionne une seule fois, pendant 15 minutes. Si vous ne l’avez pas demandé, ignorez ce message.' },
    invitation: { subject: 'Vous êtes invité à rejoindre Vertikal', text: '{client} vous invite à créer des vidéos avec Vertikal.', button: 'Accepter l’invitation', note: 'Le lien fonctionne une seule fois, pendant 7 jours. Si vous ne savez pas qui l’a envoyé, ignorez ce message.' },
  },
  de: {
    login: { subject: 'Dein Link zur Anmeldung bei Vertikal', text: 'Mit diesem Link meldest du dich an.', button: 'Anmelden', note: 'Er funktioniert einmal und 15 Minuten lang. Wenn du ihn nicht angefordert hast, ignoriere diese Nachricht.' },
    invitation: { subject: 'Du wurdest zu Vertikal eingeladen', text: '{client} hat dich eingeladen, Videos mit Vertikal zu erstellen.', button: 'Einladung annehmen', note: 'Der Link funktioniert einmal und 7 Tage lang. Wenn du den Absender nicht kennst, ignoriere diese Nachricht.' },
  },
  it: {
    login: { subject: 'Il tuo link per accedere a Vertikal', text: 'Usa questo link per accedere.', button: 'Accedi', note: 'Funziona una volta sola, per 15 minuti. Se non l’hai chiesto, ignora questo messaggio.' },
    invitation: { subject: 'Hai ricevuto un invito a Vertikal', text: '{client} ti ha invitato a creare video con Vertikal.', button: 'Accetta l’invito', note: 'Il link funziona una volta sola, per 7 giorni. Se non sai chi l’ha inviato, ignora questo messaggio.' },
  },
  ja: {
    login: { subject: 'Vertikalのログインリンク', text: '次のリンクからログインしてください。', button: 'ログイン', note: 'リンクは15分間、1回だけ有効です。お心当たりがない場合は、このメールを無視してください。' },
    invitation: { subject: 'Vertikalへの招待が届きました', text: '{client}から、Vertikalで動画を作る招待が届いています。', button: '招待を受ける', note: 'リンクは7日間、1回だけ有効です。送信者に心当たりがない場合は、このメールを無視してください。' },
  },
};

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function linkMessage(kind: keyof Texts, language: Language, to: string, link: string, client = ''): Message {
  const { subject, text, button, note } = TEXTS[language][kind];
  const body = text.replace('{client}', () => client);
  return {
    to, subject,
    text: `${body}\n\n${link}\n\n${note}\n`,
    html: `<!doctype html><html lang="${language}"><body style="margin:0;padding:32px 20px;background:#f4f1ec;font:16px/1.5 sans-serif;color:#14161a">
<div style="max-width:460px;margin:0 auto;padding:32px;background:#fff;border-radius:10px">
<p style="margin:0 0 24px;font-size:20px;font-weight:bold">Vertikal</p>
<p style="margin:0 0 24px">${escape(body)}</p>
<p style="margin:0 0 24px"><a href="${escape(link)}" style="display:inline-block;padding:13px 22px;border-radius:6px;background:#c93f23;color:#fff;text-decoration:none;font-weight:bold">${escape(button)}</a></p>
<p style="margin:0;font-size:14px;color:#5a5e66">${escape(note)}</p>
</div></body></html>`,
  };
}
