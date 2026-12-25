const en = {
  meta: {
    title: 'Vertikal: vertical video from JSON',
    description: 'Send text, photos and a colour. Get a 1080x1920 MP4 ready for Reels, TikTok and Shorts. Drawn by code, with no AI.',
  },
  nav: { docs: 'Docs', playground: 'Playground', language: 'Language', skip: 'Skip to content' },
  hero: {
    title: 'Send JSON. Get video.',
    lead: 'One request with your text, photos and colour comes back as a vertical MP4, ready for Reels, TikTok and Shorts.',
    try: 'Make a video',
    docs: 'Read the docs',
    color: 'Change primaryColor',
    colors: { vermilion: 'Vermilion', amber: 'Amber', pine: 'Pine' },
    hint: 'Pick a line to jump to its scene.',
    play: 'Play video',
    pause: 'Pause video',
    video: 'Video made by the API from the request beside it',
  },
  scenes: {
    title: 'Fifteen seconds, five scenes',
    lead: 'The first template sells a property. These frames come straight from the video above.',
    items: [
      { name: 'Opening', text: 'The photo that crops best to vertical, and the title.' },
      { name: 'Photo tour', text: 'Three to six photos, any shape, with a slow zoom.' },
      { name: 'Features', text: 'The numbers buyers look for, one per line.' },
      { name: 'Price', text: 'Full colour and nothing else to read.' },
      { name: 'Contact', text: 'Who to call, in your colour.' },
    ],
  },
  same: {
    title: 'The same JSON always gives the same video',
    text: 'Every frame is drawn by code. No model guesses anything, so the video you approve today is the one your clients get tomorrow. Long titles wrap or shrink, dark and light colours stay readable, and nothing sits under the buttons of the apps.',
    specs: { size: 'Frame', codec: 'Format', length: 'Length', render: 'Render time' },
    length: 'about 15 seconds',
    render: 'about {seconds} seconds',
    renderNote: 'Average of {runs} videos in a row on a 6-core desktop.',
  },
  code: {
    title: 'Three calls and you are live',
    steps: [
      { title: 'Create', text: 'Post the JSON. The answer is immediate and carries the id.' },
      { title: 'Follow', text: 'Ask for the status, or let a signed webhook tell you.' },
      { title: 'Download', text: 'Get a temporary link to the finished MP4.' },
    ],
    batch: 'Have a whole catalogue? One batch request takes up to 100 videos.',
    copy: 'Copy',
    copied: 'Copied',
  },
  security: {
    title: 'Safe to put behind your product',
    items: [
      { title: 'Keys are never stored', text: 'We keep only a hash. Each key has its own monthly and per-minute limits.' },
      { title: 'No way into the internal network', text: 'Every URL is checked again when the connection opens, and on each redirect.' },
      { title: 'Files are what they claim', text: 'Type and size come from the bytes, not from the name.' },
      { title: 'Retries make no duplicates', text: 'Repeat a request with the same Idempotency-Key and get the first answer.' },
      { title: 'Webhooks you can trust', text: 'Each one is signed with HMAC and tried again when your server is down.' },
      { title: 'Private by default', text: 'Clients only see their own videos, and download links expire.' },
    ],
  },
  faq: {
    title: 'Questions',
    items: [
      { q: 'Does it use AI?', a: 'No. There is no model and no AI service anywhere. Videos are drawn frame by frame by code.' },
      { q: 'What happens to photos that are not vertical?', a: 'They fill the frame without stretching, and the camera moves slowly over what is cropped. Portrait photos keep the most detail.' },
      { q: 'Can I add music?', a: 'Yes. Send the URL of a track you have the rights to. It repeats if it is short and fades out at the end.' },
      { q: 'Do failed videos count?', a: 'No. If a video fails, it goes back to your monthly limit and you get the reason.' },
      { q: 'Can I try it first?', a: 'Yes. Test keys make complete videos with a watermark.' },
      { q: 'Which languages can the video use?', a: 'Your text can use most languages written in Latin letters. Built-in labels come in Portuguese, English and Spanish.' },
    ],
  },
  access: {
    title: 'Get a key',
    text: 'Tell us what you want to make and how many videos a month. We reply with a test key.',
    button: 'Request access',
    subject: 'Vertikal access',
  },
  footer: 'Sample photos from Unsplash. The agency and the agent shown are fictional.',
};

export type Messages = typeof en;
export default en;
