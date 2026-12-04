// Pixel Lab Arcade game host
// Serves each game from its pixellabarcade.com address by fetching it from GitHub Pages,
// and receives saves carried over from the old github.io address (/__move).
// Games are still published the same way: push to GitHub and they update here too.

const GAMES = {
  'frostmere.pixellabarcade.com': { name: 'Frostmere', base: '/Frostmere', cloud: true },
  'dino.pixellabarcade.com':      { name: "Brady's Gridiron Dino Quest", base: '/Gridiron_dino_quest', cloud: true },
  'trivia.pixellabarcade.com':    { name: 'The One With The Trivia Game', base: '/friends-trivia', cloud: false },
};
const ORIGIN = 'https://grittymcduff.github.io';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    // for testing on the workers.dev address: ?game=frostmere.pixellabarcade.com
    const host = GAMES[url.hostname] ? url.hostname : url.searchParams.get('game');
    const game = GAMES[host];
    if (!game) return new Response('Not found', { status: 404 });

    if (url.pathname === '/__move') return receiver(game);

    const upstream = new URL(ORIGIN + game.base + url.pathname + url.search);
    upstream.searchParams.delete('game');
    const headers = new Headers();
    for (const h of ['range', 'if-none-match', 'if-modified-since', 'accept', 'accept-encoding']) {
      const v = request.headers.get(h); if (v) headers.set(h, v);
    }
    const res = await fetch(upstream, { method: request.method === 'HEAD' ? 'HEAD' : 'GET', headers, redirect: 'manual', cf: { cacheTtl: 120 } });

    const out = new Headers(res.headers);
    out.delete('set-cookie');
    const loc = out.get('location');
    if (loc) {
      const l = new URL(loc, upstream);
      if (l.origin === ORIGIN && (l.pathname === game.base || l.pathname.startsWith(game.base + '/'))) {
        out.set('location', (l.pathname.slice(game.base.length) || '/') + l.search + l.hash);
      }
    }
    const isHtml = (out.get('content-type') || '').includes('text/html');
    if (!isHtml || res.status !== 200) return new Response(res.body, { status: res.status, headers: out });

    out.set('cache-control', 'no-cache');
    out.delete('content-length');
    // First visit in a browser: stop by the old address once to collect any saves left there.
    const pull = `<script>(function(){try{if(localStorage.getItem('pla_checked')||sessionStorage.getItem('pla_try')||/[?&]stay=1/.test(location.search)||navigator.standalone||matchMedia('(display-mode: standalone),(display-mode: fullscreen),(display-mode: minimal-ui)').matches)return;sessionStorage.setItem('pla_try','1');}catch(e){return}window.__plaLeaving=true;location.replace(${JSON.stringify(ORIGIN + game.base + '/')}+'?pull=1&to='+encodeURIComponent(location.pathname+location.search));})();</script>`;
    // One-time note for players whose progress was just carried over.
    const note = '<script>(function(){try{if(!localStorage.getItem(\'pla_welcome\'))return;localStorage.removeItem(\'pla_welcome\')}catch(e){return}'
      + 'var d=document.createElement(\'div\');d.setAttribute(\'role\',\'status\');'
      + 'd.style.cssText=\'position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:2147483647;max-width:min(92vw,520px);background:#140f2e;color:#f4f1ff;border:2px solid #ffcc4d;border-radius:12px;padding:12px 40px 12px 16px;font:14px/1.45 system-ui,sans-serif;box-shadow:0 6px 0 rgba(0,0,0,.35)\';'
      + 'd.innerHTML=' + JSON.stringify('<b style="color:#ffcc4d">' + esc(game.name) + ' has a new home!</b><br>You are now playing at <b>' + host + '</b>. Your progress came with you.' + (game.cloud ? ' If you use cloud saves, sign in once more here.' : '') + '<button aria-label="Close" style="position:absolute;top:6px;right:8px;background:none;border:0;color:#f4f1ff;font-size:20px;cursor:pointer">&times;</button>') + ';'
      + 'function show(){document.body.appendChild(d);d.querySelector(\'button\').onclick=function(){d.remove()};setTimeout(function(){d.remove()},15000)}'
      + 'document.readyState===\'loading\'?document.addEventListener(\'DOMContentLoaded\',show):show()})();</script>';
    return new HTMLRewriter()
      .on('head', { element(e) { e.prepend(pull, { html: true }); } })
      .on('body', { element(e) { e.append(note, { html: true }); } })
      .transform(new Response(res.body, { status: 200, headers: out }));
  },
};

function receiver(game) {
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Moving your progress…</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#140f2e;color:#f4f1ff;font:16px/1.5 system-ui,sans-serif}
.box{max-width:460px;padding:28px;text-align:center}button{font:inherit;font-weight:700;margin:6px;padding:12px 16px;border:0;border-radius:10px;cursor:pointer}
.a{background:#4de0b5;color:#140f2e}.b{background:#3a2f7a;color:#f4f1ff}h1{font-size:20px}</style></head>
<body><div class="box" id="box"><h1>Moving your progress…</h1><p>One moment.</p></div>
<script>
(async function(){
  var GAME=${JSON.stringify(game.name)};
  var q=new URLSearchParams(location.search), to=q.get('to')||'/';
  if(to.charAt(0)!=='/'||to.charAt(1)==='/'||to.charAt(1)==='\\\\')to='/';
  var payload=location.hash.slice(1);
  history.replaceState(null,'',location.pathname+location.search);
  var moved=false;
  function done(){try{localStorage.setItem('pla_checked',String(Date.now()));if(moved)localStorage.setItem('pla_welcome','1')}catch(e){}location.replace(to)}
  function fp(s){var h=5381;for(var i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return s.length+':'+h}
  function unb64(s){s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';var b=atob(s),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}
  var data={};
  try{
    if(payload.indexOf('g.')===0){data=JSON.parse(await new Response(new Blob([unb64(payload.slice(2))]).stream().pipeThrough(new DecompressionStream('gzip'))).text())}
    else if(payload.indexOf('j.')===0){data=JSON.parse(new TextDecoder().decode(unb64(payload.slice(2))))}
  }catch(e){data={}}
  var seen={};try{seen=JSON.parse(localStorage.getItem('pla_moved')||'{}')}catch(e){}
  var conflicts=[];
  for(var k in data){
    if(typeof data[k]!=='string')continue;
    var inc=data[k],cur=null;try{cur=localStorage.getItem(k)}catch(e){}
    if(cur===null){try{localStorage.setItem(k,inc);moved=true}catch(e){}}
    else if(cur!==inc&&seen[k]!==fp(inc))conflicts.push(k);
    seen[k]=fp(inc);
  }
  try{localStorage.setItem('pla_moved',JSON.stringify(seen))}catch(e){}
  if(!conflicts.length)return done();
  document.getElementById('box').innerHTML='<h1>'+GAME+'</h1><p>This browser has progress saved at <b>both</b> the old address and this new one. Which should we keep playing?</p>'
    +'<button class="a" id="keepNew">Keep progress from this address</button><button class="b" id="useOld">Use progress from the old address</button>'
    +'<p style="opacity:.7;font-size:13px">The other one is kept as a backup in this browser.</p>';
  document.getElementById('keepNew').onclick=function(){conflicts.forEach(function(k){try{localStorage.setItem(k+'.backup-old',data[k])}catch(e){}});done()};
  moved=true;
  document.getElementById('useOld').onclick=function(){conflicts.forEach(function(k){try{localStorage.setItem(k+'.backup-new',localStorage.getItem(k));localStorage.setItem(k,data[k])}catch(e){}});done()};
})();
</script></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
