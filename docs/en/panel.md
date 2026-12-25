# The panel

Everything the API does for one person, without code. Open `/app` on the site and sign in with your e-mail: you receive a link that works once, for 15 minutes. There is no password.

Whoever runs the service invites each client. If you have no account yet, ask them.

![The list of videos in the panel](../../web/assets/panel/en.webp)

## Make a video

Choose **New video**, a template and a format, and fill in the form. **Preview** shows every scene without using your month. What you type is kept in that tab until you make the video.

To make another one like it, open a video and choose **Make another like it**.

## Files

Send photos, logos and music under **Files**, or while you fill in a form. They stay until you delete them. A file that a brand or a video in the queue still needs cannot be deleted.

## Brands

A brand holds a logo, a colour, contact details, language, currency and music. Every new video starts with the default one. Changing a brand does not change videos you already asked for.

## From a spreadsheet

1. Choose the template and download its model, or use a spreadsheet you already keep: `.xlsx` or `.csv`, up to 500 rows.
2. Check which column fills each field.
3. Fix the rows. Problems appear in the cell itself. `39,90` and `39.90` both work, and photos can be addresses or names of files you sent.
4. Preview the rows you want, and confirm.

The spreadsheet is read on your device. Only the rows you confirm are sent. If the connection drops, open the page again: it goes on from where it stopped, and no video is made twice. When everything is ready, **Download all** gives you a ZIP.

## People and keys

An account has two kinds of people. **Members** make videos and look after files and brands. **Owners** also invite people, create [API keys](keys) and see the webhook secret.

Under **Account** you can also see where you are signed in, and sign out of other devices.
