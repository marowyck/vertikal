# Formats

One field decides the shape of the video. Every template works in the three.

| `format` | Size | Made for |
| --- | --- | --- |
| `9:16` (default) | 1080 × 1920 | Reels, TikTok, Shorts, Stories, WhatsApp status |
| `4:5` | 1080 × 1350 | Instagram and Facebook feed |
| `1:1` | 1080 × 1080 | Feed, carousels, marketplaces |

All of them are MP4 files with H.264 video at 30 frames per second.

```json
{
  "template": "story",
  "format": "1:1",
  "data": {
    "slides": [
      { "title": "Three mistakes that ruin home coffee" },
      { "title": "Boiling water", "text": "Above 96 °C it burns the coffee. Wait a minute after it boils." },
      { "title": "Guessing the amount", "text": "Use 10 g of coffee for every 160 ml of water." }
    ],
    "primaryColor": "#C8553D"
  }
}
```

## The layout changes, the content does not

Each format has its own composition. Text gets a new size and photos a new crop, so a square video is not a vertical one with the ends cut off.

![9:16](../../web/assets/docs/en/product-offer-916-1.webp) ![4:5](../../web/assets/docs/en/product-offer-45-1.webp) ![1:1](../../web/assets/docs/en/product-offer-11-1.webp)

In `9:16`, text and logos stay clear of the buttons, captions and tabs that the apps draw over the video. That area is approximate, because the apps do not publish exact numbers.

## The same post in three formats

Send three requests with the same `data` and a different `format`, or put them in one [batch](batch). Each one counts as a video.
