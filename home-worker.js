// Pixel Lab Arcade landing page (pixellabarcade.com)
// Serves the page and its images from the `landing/` folder of the cloudflare-worker branch
// of grittymcduff/Frostmere, so the page is updated by pushing to that branch.

const SOURCE = 'https://raw.githubusercontent.com/grittymcduff/Frostmere/cloudflare-worker/landing';
const TYPES = { html: 'text/html; charset=utf-8', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', ico: 'image/x-icon', webp: 'image/webp' };

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.hostname === 'www.pixellabarcade.com') {
      return Response.redirect('https://pixellabarcade.com' + url.pathname, 301);
    }
    if (url.pathname === '/games/rainfall' || url.pathname === '/games/rainfall/') {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
      }
      // Fetch the standalone build directly. The Pages index redirects to GitHub.
      const game = await fetch('https://grittymcduff.github.io/rainfall/Rainfall-Resonance.html', {
        redirect: 'manual',
        cf: { cacheEverything: true, cacheTtlByStatus: { '200': 300, '300-599': 0 } },
      });
      if (game.status !== 200 || !game.headers.get('content-type')?.startsWith('text/html')) {
        return new Response('Rainfall is temporarily unavailable. Please try again shortly.', {
          status: 502, headers: { 'cache-control': 'no-store' },
        });
      }
      return new Response(request.method === 'HEAD' ? null : game.body, {
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'public, max-age=60',
          'x-content-type-options': 'nosniff',
        },
      });
    }
    let path = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
    if (path.includes('..')) return new Response('Not found', { status: 404 });
    const ext = (path.split('.').pop() || '').toLowerCase();
    const type = TYPES[ext];
    if (!type) return new Response('Not found', { status: 404 });

    const res = await fetch(SOURCE + path, { cf: { cacheTtl: 300, cacheEverything: true } });
    if (!res.ok) return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain' } });
    return new Response(res.body, {
      headers: {
        'content-type': type,
        'cache-control': ext === 'html' ? 'public, max-age=60' : 'public, max-age=86400',
        'x-content-type-options': 'nosniff',
      },
    });
  },
};
