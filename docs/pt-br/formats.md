# Formatos

Um campo define a forma do vídeo. Todos os templates funcionam nos três.

| `format` | Tamanho | Para |
| --- | --- | --- |
| `9:16` (padrão) | 1080 × 1920 | Reels, TikTok, Shorts, Stories, status do WhatsApp |
| `4:5` | 1080 × 1350 | Feed do Instagram e do Facebook |
| `1:1` | 1080 × 1080 | Feed, carrossel, marketplaces |

Todos são arquivos MP4 com vídeo H.264 a 30 quadros por segundo.

```json
{
  "template": "story",
  "format": "1:1",
  "data": {
    "slides": [
      { "title": "Três erros que estragam o café feito em casa" },
      { "title": "Água fervendo", "text": "Acima de 96 °C ela queima o pó. Espere um minuto depois da fervura." },
      { "title": "Medida no olho", "text": "Use 10 g de café para cada 160 ml de água." }
    ],
    "primaryColor": "#C8553D"
  }
}
```

## Muda o desenho, não o conteúdo

Cada formato tem composição própria. O texto ganha outro tamanho e as fotos, outro corte. O vídeo quadrado não é o vertical com as pontas cortadas.

![9:16](../../web/assets/docs/pt-br/product-offer-916-1.webp) ![4:5](../../web/assets/docs/pt-br/product-offer-45-1.webp) ![1:1](../../web/assets/docs/pt-br/product-offer-11-1.webp)

Em `9:16`, textos e logos ficam longe dos botões, legendas e abas que os aplicativos desenham sobre o vídeo. Essa área é aproximada, porque os aplicativos não publicam números exatos.

## O mesmo post em três formatos

Envie três pedidos com o mesmo `data` e um `format` diferente em cada um, ou junte tudo em um [lote](batch). Cada formato conta como um vídeo.
