# Changelog

## Unreleased

- Terms of service, privacy policy, acceptable use policy and data processing agreement, in English and Portuguese, at `/legal`. They stay marked as drafts until `CONTACT_EMAIL` and the `LEGAL_*` settings are filled in.
- One footer on every page, with products, documentation, legal texts and contact.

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
