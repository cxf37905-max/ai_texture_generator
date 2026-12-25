import TextureStudio from '@/components/texture-studio/texture-studio';
import { textureHomepage } from '@/components/blocks/texture-home/homepage-copy';

// The HTML can paint several seconds before React and both workers start.
// Only warm a visible desktop preview. Hand the actual files to the workers
// even if the browser has no HTTP cache. No user input is interpolated here.
const warmPreview = `(() => {
  // Capture before React installs its delegated click handler during hydration.
  const early = window.__textureSelection = {clicked: false, controller: new AbortController()};
  window.addEventListener('click', event => {
    if (event.target.closest?.('#generator .material-choice .studio-generate')) early.clicked = true;
  }, {capture: true, signal: early.controller.signal});
  const stage = document.querySelector('#generator .preview-stage');
  if (!stage || !window.IntersectionObserver || !AbortSignal.timeout ||
      (location.hash && location.hash !== '#generator') ||
      navigator.connection?.saveData || document.hidden) return;
  const observer = new IntersectionObserver(([entry]) => {
    observer.disconnect();
    if (!entry.isIntersecting || window.__textureStarted) return;
    const files = new Map();
    const links = fetch('/api/texture-preview-links', {signal: AbortSignal.timeout(4000)})
      .then(r => r.ok ? r.json() : {}).catch(() => ({}));
    const progress = new Map();
    window.__textureWarm = {links, files, progress};
    setTimeout(() => { delete window.__textureWarm; }, 60000);
    const painted = new Promise(resolve => {
      if (performance.getEntriesByName('first-contentful-paint').length ||
          !window.PerformanceObserver?.supportedEntryTypes?.includes('paint')) return resolve();
      const observer = new PerformanceObserver(entries => {
        if (!entries.getEntriesByName('first-contentful-paint').length) return;
        observer.disconnect();
        resolve();
      });
      observer.observe({type: 'paint', buffered: true});
    });
    Promise.all([links, painted]).then(([urls]) => {
      if (window.__textureStarted || document.hidden || !stage.isConnected) return;
      for (const [path, url] of Object.entries(urls)) {
        if (!path.startsWith('/textures/oak-') && !path.endsWith('.hdr') &&
            !path.endsWith('.bin') && !path.endsWith('/v1-storage-chest.glb')) continue;
        const state = {loaded: 0, total: 0};
        if (path.startsWith('/textures/oak-')) progress.set(path, state);
        files.set(path, fetch(url, {priority: 'low', signal: AbortSignal.timeout(90000)})
          .then(r => {
            if (!r.ok) return null;
            if (!path.startsWith('/textures/oak-') || !r.body) return r.blob();
            state.total = Number(r.headers.get('content-length'));
            return new Response(r.body.pipeThrough(new TransformStream({
              transform(chunk, output) {
                state.loaded += chunk.byteLength;
                state.notify?.(state.loaded, state.total);
                output.enqueue(chunk);
              }
            }))).blob();
          }).catch(() => null));
      }
    });
  });
  observer.observe(stage);
})();`;

export default function HeroSection() {
  return (
    <section id="generator" className="texture-home scroll-mt-24">
      <div className="studio-intro">
        <h1 className="studio-eyebrow">
          <span className="status-dot" aria-hidden="true" />
          {textureHomepage.hero.title}
        </h1>
        <p className="studio-lead">
          {textureHomepage.hero.headline[0]} <br className="mobile-break" />
          <span>{textureHomepage.hero.headline[1]}</span>
        </p>
        <p className="studio-description">{textureHomepage.hero.description}</p>
      </div>
      <TextureStudio />
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: constant script without user data */}
      <script dangerouslySetInnerHTML={{ __html: warmPreview }} />
    </section>
  );
}
