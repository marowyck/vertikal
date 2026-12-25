# List and delete

## List your videos

```bash
curl "http://localhost:3400/v1/videos?status=ready&limit=50" -H "Authorization: Bearer $VERTIKAL_KEY"
```

The newest come first. All filters are optional:

| Filter | Accepts |
| --- | --- |
| `status` | `queued`, `rendering`, `ready` or `failed` |
| `template` | The id of a template |
| `limit` | 1 to 100, default 20 |
| `cursor` | The `nextCursor` of the previous page |

The answer has `videos` and `nextCursor`. While `nextCursor` is not `null`, there are more: send it as `cursor`, with the same filters. New videos do not shift the pages, so nothing is repeated or skipped.

## Delete a video

```bash
curl -X DELETE http://localhost:3400/v1/videos/VIDEO_ID -H "Authorization: Bearer $VERTIKAL_KEY"
```

`204` means it is gone: the MP4, the cover and the data you sent. This cannot be undone.

| Status of the video | What happens |
| --- | --- |
| `queued` | It is cancelled and does not count towards your month |
| `rendering` | Refused with `409`. Try again when it finishes |
| `ready` or `failed` | Files and data are deleted. A ready video still counts, because it was made |

## Videos expire

Files and submitted data are deleted 30 days after the video finishes, unless the installation sets another time. From then on the video still appears in the list, with `erasedAt` filled in and no links. Download what you want to keep.
