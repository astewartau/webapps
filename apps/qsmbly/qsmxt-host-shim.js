// For a pinned QSMxT release from before its page knew a Neurodesk host or a gzipped module
// (QSMxT/QSMxT#713, #714). scripts/assemble-qsmxt-app.mjs adds this only for such a release; a
// later one does all of it itself. Loaded before the page's module:
//  - qsmxt/qsmxt.wasm is fetched as qsmxt/qsmxt.wasm.gz and inflated;
//  - the page's own service worker is not registered (the catalogue's coi-serviceworker.js has the
//    same scope and isolates the page);
//  - the page has a row for the shared bar's utility row (assemble-qsmxt-app.mjs marks the header's
//    status and phone controls data-neurodesk-utility), and no logo or title of its own.
(() => {
  const fetchPage = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, document.baseURI);
    if (!url.pathname.endsWith('/qsmxt/qsmxt.wasm')) return fetchPage(input, init);
    url.pathname += '.gz';
    return fetchPage(url, init).then(response => {
      if (!response.ok || !response.body) return response;
      return new Response(response.body.pipeThrough(new DecompressionStream('gzip')), {
        status: response.status,
        headers: { 'Content-Type': 'application/wasm' },
      });
    });
  };
  const container = navigator.serviceWorker;
  if (container) {
    const register = container.register.bind(container);
    container.register = (script, options) => (
      String(script).endsWith('qsmxt-sw.js') ? container.ready : register(script, options)
    );
  }
  const style = document.createElement('style');
  style.textContent = [
    // Above the page's own stylesheets, which come later in the document.
    ':root[data-neurodesk-app]:has(> body.qsmxt) { height: 100%; overflow: hidden; }',
    ':root[data-neurodesk-app] body.qsmxt { grid-template-rows: auto auto 1fr; height: 100dvh; min-height: 0; overflow: hidden; }',
    ':root[data-neurodesk-app] body.qsmxt header h1 { display: none; }',
  ].join('\n');
  document.head.append(style);
})();
