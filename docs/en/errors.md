# Errors

Every refusal has the same shape. `code` is stable and meant for your program. `message` is meant for people.

```json
{
  "error": {
    "code": "validation_failed",
    "message": "Some fields are invalid",
    "fields": [{ "path": "data.photos.0", "message": "Address is not allowed" }]
  }
}
```

`fields` appears when the problem is in the data, and lists every problem at once, with the path to each field.

## When the request is refused

| Status | Code | What to do |
| --- | --- | --- |
| 400 | `invalid_request` | The body is not valid JSON |
| 401 | `unauthorized` | Check the key: missing, wrong or revoked |
| 402 | `monthly_limit_reached` | The request does not fit in the month. Nothing was made |
| 403 | `account_suspended` | The operator of the service suspended the account. Contact them |
| 404 | `not_found` | It does not exist, or it is not yours |
| 409 | `idempotency_conflict` | This `Idempotency-Key` was used with another request |
| 409 | `video_rendering` | The video cannot be deleted while it is being made |
| 409 | `file_in_use` | A brand or a video in the queue needs this file |
| 409 | `too_many_brands` | Delete a brand before creating another |
| 413 | `invalid_request` | The body or the file is too large |
| 422 | `validation_failed` | Fix what is listed in `fields` |
| 422 | `media_invalid` | The file sent is not an accepted image or sound |
| 429 | `rate_limited` | Wait the seconds in `Retry-After` |
| 500 | `internal_error` | It is on our side. Try again |
| 503 | `preview_unavailable` | No worker was free for the preview. Try again |
| 507 | `storage_full` | Delete files to make room |

## When the video fails

The request was right, but the video could not be made. `status` becomes `failed`, `error` says why, and the video goes back to your monthly limit.

| Code | Meaning | Is it worth trying again? |
| --- | --- | --- |
| `media_unavailable` | A file could not be downloaded | Yes, when the address answers |
| `media_invalid` | A file is not an accepted image or sound | Only with another file |
| `media_blocked` | An address leads to a private network | Only with another address |
| `render_timeout` | It took too long | Yes |
| `render_failed` | Something went wrong while drawing | Yes. If it happens again, tell us the `id` |

Problems that may go away on their own are already tried again before the video fails.

In a preview, the media errors come in the answer itself, with status `422`.
