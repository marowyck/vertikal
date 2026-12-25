import { page } from './html.ts';

export const playground = (version: string) => page({
  lang: 'en', title: 'Playground | Vertikal', description: 'Fill in the fields, make a video and watch it.', version,
  script: 'playground', styles: ['base', 'playground'],
}, `
<header class="bar"><a class="wordmark" href="/">Vertikal</a><nav><a href="/docs">Docs</a></nav></header>
<main class="studio">
  <form novalidate>
    <h1>Playground</h1>
    <div class="field key">
      <label for="api-key">API key</label>
      <input id="api-key" type="password" autocomplete="off" spellcheck="false" placeholder="vk_test_…" aria-describedby="key-note">
      <p class="note" id="key-note">Kept in this tab only. Test keys add a watermark.</p>
    </div>
    <div class="field"><label for="template">Template</label><select id="template"></select><p class="note" id="template-note"></p></div>
    <div id="fields"></div>
    <div class="submit"><button class="button" type="submit">Make video</button><p role="alert" id="form-error"></p></div>
  </form>
  <aside>
    <div class="stage" data-state="empty">
      <canvas class="glow" width="18" height="32" aria-hidden="true"></canvas>
      <div class="frame">
        <video controls playsinline loop hidden></video>
        <div class="status" role="status" aria-live="polite"><p id="status">Your video appears here.</p><progress max="100" value="0" hidden></progress></div>
      </div>
    </div>
    <p class="result" hidden><a class="button" id="download" target="_blank" rel="noopener">Open MP4</a> <span>The link expires at <time id="expires"></time>.</span></p>
    <details class="json"><summary>Request JSON</summary><pre><code id="json"></code></pre></details>
  </aside>
</main>`);
