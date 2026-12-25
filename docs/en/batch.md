# From a spreadsheet to videos

Without code, use the [panel](panel): it reads Excel and CSV files, shows problems in each cell and downloads everything in a ZIP. This page is about the API.

One request makes up to 100 videos. Each row of your spreadsheet becomes one.

```http
POST /v1/videos/batch
```

```json
{
  "videos": [
    {
      "template": "product-offer",
      "data": {
        "productName": "Double smash with fries", "price": 12.5,
        "photos": ["https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=1800&fm=jpg"],
        "callToAction": "Order now", "contact": "brasa.example", "primaryColor": "#F2A413"
      }
    },
    {
      "template": "product-offer",
      "format": "1:1",
      "data": {
        "productName": "Cheeseburger with onion rings", "price": 14.9,
        "photos": ["https://images.unsplash.com/photo-1571091718767-18b5b1457add?w=1800&fm=jpg"],
        "callToAction": "Order now", "contact": "brasa.example", "primaryColor": "#F2A413"
      }
    }
  ]
}
```

Templates and formats can be mixed. The answer brings one `id` per item, in the same order.

## All or nothing

If one item is wrong, no video is made and nothing is counted. The error names each problem with its position:

```json
{
  "error": {
    "code": "validation_failed",
    "message": "Some fields are invalid",
    "fields": [{ "path": "videos.1.data.price", "message": "Invalid input: expected number, received string" }]
  }
}
```

The same goes for the monthly limit: if the batch does not fit in it, the answer is `402` and no video is made.

## Read a CSV file

This script needs only Node, with nothing to install. It reads a CSV file with a header, makes one offer per row and sends them a hundred at a time.

```js file=examples/batch-from-csv.mjs
```

The file it expects:

```csv file=examples/offers.csv
```

Excel and Google Sheets export this format: choose CSV with commas. For other columns or another template, change only the block that builds `videos`.

## Know when they finish

Give each item a `webhookUrl` and receive [one message per video](webhooks), or go through the [list](manage).
