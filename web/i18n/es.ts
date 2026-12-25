import type { Messages } from './en.ts';

export default {
  meta: {
    title: 'Vertikal: vídeo vertical a partir de JSON',
    description: 'Envía textos, fotos y un color. Recibe un MP4 de 1080x1920 listo para Reels, TikTok y Shorts. Hecho con código, sin IA.',
  },
  nav: { docs: 'Documentación', playground: 'Probar', language: 'Idioma', skip: 'Ir al contenido' },
  hero: {
    title: 'Envía JSON. Recibe vídeo.',
    lead: 'Una petición con tus textos, fotos y color vuelve como un MP4 vertical, listo para Reels, TikTok y Shorts.',
    try: 'Crear un vídeo',
    docs: 'Leer la documentación',
    color: 'Cambia primaryColor',
    colors: { vermilion: 'Bermellón', amber: 'Ámbar', pine: 'Pino' },
    hint: 'Elige una línea para ir a su escena.',
    play: 'Reproducir vídeo',
    pause: 'Pausar vídeo',
    video: 'Vídeo creado por la API a partir de la petición de al lado',
  },
  scenes: {
    title: 'Quince segundos, cinco escenas',
    lead: 'La primera plantilla vende un inmueble. Estos fotogramas salen directamente del vídeo de arriba.',
    items: [
      { name: 'Apertura', text: 'La foto que mejor encaja en vertical, con el título.' },
      { name: 'Fotos', text: 'De tres a seis fotos, de cualquier formato, con zoom lento.' },
      { name: 'Características', text: 'Los números que busca el comprador, uno por línea.' },
      { name: 'Precio', text: 'Color pleno y nada más que leer.' },
      { name: 'Contacto', text: 'A quién llamar, en tu color.' },
    ],
  },
  same: {
    title: 'El mismo JSON siempre da el mismo vídeo',
    text: 'Cada fotograma se dibuja con código. Ningún modelo adivina nada, así que el vídeo que apruebas hoy es el que tus clientes reciben mañana. Los títulos largos saltan de línea o se reducen, los colores claros y oscuros siguen siendo legibles y nada queda debajo de los botones de las aplicaciones.',
    specs: { size: 'Fotograma', codec: 'Formato', length: 'Duración', render: 'Tiempo de renderizado' },
    length: 'unos 15 segundos',
    render: 'unos {seconds} segundos',
    renderNote: 'Media de {runs} vídeos seguidos en un ordenador de 6 núcleos.',
  },
  code: {
    title: 'Tres llamadas y listo',
    steps: [
      { title: 'Crea', text: 'Envía el JSON. La respuesta es inmediata y trae el id.' },
      { title: 'Sigue', text: 'Consulta el estado o deja que un webhook firmado te avise.' },
      { title: 'Descarga', text: 'Recibe un enlace temporal al MP4 terminado.' },
    ],
    batch: '¿Tienes un catálogo entero? Un solo lote admite hasta 100 vídeos.',
    copy: 'Copiar',
    copied: 'Copiado',
  },
  security: {
    title: 'Seguro para integrarlo en tu producto',
    items: [
      { title: 'Las claves nunca se guardan', text: 'Solo conservamos un hash. Cada clave tiene sus propios límites por mes y por minuto.' },
      { title: 'Sin acceso a la red interna', text: 'Cada URL se vuelve a comprobar al abrir la conexión y en cada redirección.' },
      { title: 'Los archivos son lo que dicen ser', text: 'El tipo y el tamaño se leen de los bytes, no del nombre.' },
      { title: 'Reintentar no duplica', text: 'Repite la petición con la misma Idempotency-Key y recibe la primera respuesta.' },
      { title: 'Webhooks fiables', text: 'Todos van firmados con HMAC y se reenvían si tu servidor está caído.' },
      { title: 'Privado por defecto', text: 'Cada cliente solo ve sus propios vídeos y los enlaces de descarga caducan.' },
    ],
  },
  faq: {
    title: 'Preguntas',
    items: [
      { q: '¿Usa IA?', a: 'No. No hay ningún modelo ni servicio de IA. Los vídeos se dibujan fotograma a fotograma con código.' },
      { q: '¿Qué pasa con las fotos que no son verticales?', a: 'Llenan el cuadro sin deformarse y la cámara recorre despacio la parte recortada. Las fotos en vertical conservan más detalle.' },
      { q: '¿Puedo añadir música?', a: 'Sí. Envía la URL de una pista que tengas derecho a usar. Se repite si es corta y se apaga poco a poco al final.' },
      { q: '¿Cuentan los vídeos que fallan?', a: 'No. Si un vídeo falla, vuelve a tu límite mensual y recibes el motivo.' },
      { q: '¿Puedo probar antes?', a: 'Sí. Las claves de prueba generan vídeos completos con marca de agua.' },
      { q: '¿Qué idiomas admite el vídeo?', a: 'Tus textos pueden estar en la mayoría de los idiomas escritos con letras latinas. Las etiquetas incluidas están en portugués, inglés y español.' },
    ],
  },
  access: {
    title: 'Pide tu clave',
    text: 'Cuéntanos qué quieres crear y cuántos vídeos al mes. Te respondemos con una clave de prueba.',
    button: 'Pedir acceso',
    subject: 'Acceso a Vertikal',
  },
  footer: 'Fotos de ejemplo de Unsplash. La agencia y la agente que aparecen son ficticias.',
} satisfies Messages;
