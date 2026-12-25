# Changelog

## Unreleased

- New design for the landing page: a wider opening, the panel shown as it is, quieter titles and a fixed header.
- New design for the playground: it opens with a sample video playing, the code sits beside the video, and the controls are those of the panel.
- New design for the guide: an overview at `/docs/` to start from, pictures and videos inside the pages, templates with their sample video and scenes in each format, and on phones a menu that stays in reach and tables that need no sideways scrolling. "Your first video" moved to `/docs/quickstart/`.
- The API reference has the look of the rest of the site.

## 1.2.0

Requests written for 1.0 and 1.1 work unchanged.

### Added

- Panel for clients at `/app`: videos, files, brands, usage, people, API keys and webhook secret, in seven languages.
- Sign-in by a link sent by e-mail, with two roles: owner and member. New settings `SMTP_URL` and `MAIL_FROM`.
- Videos from Excel and CSV spreadsheets of up to 500 rows, with each problem shown in its cell, and all the videos in one ZIP.
- Panel for the operator at `/admin`: invite clients, set limits, suspend, close accounts, usage, failures and history.
- `/v1/files`: send photos, logos and music, and use them by reference. New setting `FILES_MB_PER_CLIENT`.
- `/v1/brands`, and `brand` in requests, to fill in the fields that repeat.
- Files and brands in the JavaScript library, now 1.1.0.
- Page for addresses that do not exist, in seven languages.
- Terms of service, privacy policy, acceptable use policy and data processing agreement, in English and Portuguese, at `/legal`. They stay marked as drafts until `CONTACT_EMAIL` and the `LEGAL_*` settings are filled in.
- One footer on every page, with products, documentation, legal texts and contact.

### Changed

- The monthly limit belongs to the client, with separate amounts for live and test, and all its keys share it. The limit of a key is an optional ceiling inside it. Clients that already exist get the sum of the limits of their active keys.
- The Portuguese guide moved from `/docs/pt-br` to `/pt-br/docs`. The old addresses still work.

## 1.1.0

Requests written for 1.0 work unchanged.

### Added

- Templates `product-offer`, `event-invite`, `job-opening` and `story`.
- `format` in requests: `9:16` (default), `4:5` or `1:1`.
- `POST /v1/previews`: one picture per scene, without using the monthly limit.
- `GET /v1/videos`: list with filters and pages.
- `DELETE /v1/videos/:id`: deletes files and data, or cancels a queued video.
- `GET /v1/usage`: what is left of the month.
- `posterUrl`, `format` and `erasedAt` in videos. `format` in webhooks.
- Labels in French, German and Italian inside the videos.
- JavaScript library, in `sdk/`.
- Guide in English and Portuguese, at `/docs`.
- Site for every audience, and a playground with all templates, formats, previews and ready code.

### Changed

- Files and submitted data are deleted 30 days after a video finishes. Set `VIDEO_RETENTION_DAYS=0` to keep them for ever, as before.
- The interactive reference moved from `/docs` to `/docs/api`.

## 1.0.0

First version: template `property-spotlight`, single and batch creation, webhooks, API keys with limits, site and playground.
