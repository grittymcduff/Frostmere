/* Moved to pixellabarcade.com: at the old github.io address, carry this game's saves to the new
   address and continue there. Add ?stay=1 to the old address to skip this (for testing). */
(function(){
  var NEW='https://frostmere.pixellabarcade.com', KEYS=/^frostmere-/, BASE='/Frostmere';
  if(!/\.github\.io$/.test(location.hostname))return;
  var q=location.search;
  if(/[?&]stay=1/.test(q))return;
  // a home-screen app keeps its own saves, so leave it where it is
  try{if(navigator.standalone||matchMedia('(display-mode: standalone),(display-mode: fullscreen),(display-mode: minimal-ui)').matches)return}catch(e){}
  if(/access_token=|refresh_token=|[?&]code=|error_description=/.test(location.hash+q))return; // let a sign-in finish
  // safety net: if something keeps sending this tab back here, stop forwarding and just show the game
  try{var now=Date.now(),hops=JSON.parse(sessionStorage.getItem('pla_hops')||'[]').filter(function(t){return now-t<10000});
    if(hops.length>=3)return;hops.push(now);sessionStorage.setItem('pla_hops',JSON.stringify(hops))}catch(e){}
  var m=/[?&]to=([^&]*)/.exec(q), to=m?decodeURIComponent(m[1]):(location.pathname.slice(BASE.length)||'/')+q.replace(/[?&]pull=1/,'');
  if(to.charAt(0)!=='/'||to.charAt(1)==='/')to='/';
  var d={},n=0;
  try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(KEYS.test(k)){d[k]=localStorage.getItem(k);n++}}}catch(e){}
  function go(p){location.replace(NEW+'/__move?to='+encodeURIComponent(to)+(p?'#'+p:''))}
  try{document.documentElement.style.visibility='hidden'}catch(e){}
  if(!n)return go('');
  var json=JSON.stringify(d);
  function b64(u){var s='';for(var i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
  function plain(){go('j.'+b64(new TextEncoder().encode(json)))}
  if(window.CompressionStream&&window.Response&&window.Blob){
    new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
      .then(function(b){go('g.'+b64(new Uint8Array(b)))},plain);
  }else plain();
})();
