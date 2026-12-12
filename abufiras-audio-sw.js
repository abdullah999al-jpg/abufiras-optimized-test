'use strict';
const CACHE='abufiras-recordings-v2';
const BASE=new URL('./',self.location.href);
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
const matches=url=>url.origin===BASE.origin&&url.pathname.startsWith(BASE.pathname+'audio/')&&/^(?:new-)?[a-f0-9]{24}\.mp3$/.test(url.pathname.slice((BASE.pathname+'audio/').length));
const tasks=new Map();
async function complete(url){
 const cache=await caches.open(CACHE);const hit=await cache.match(url);if(hit)return hit;
 if(tasks.has(url))return (await tasks.get(url)).clone();
 const task=(async()=>{const r=await fetch(url);if(!r.ok||r.status!==200)return r;
  const b=new Uint8Array(await r.arrayBuffer());if(b.length<=128||!((b[0]===73&&b[1]===68&&b[2]===51)||(b[0]===255&&(b[1]&224)===224)))return new Response('Invalid recording',{status:502});
  const response=new Response(b,{headers:{'Content-Type':'audio/mpeg','Content-Length':String(b.length),'Accept-Ranges':'bytes'}});
  try{await cache.put(url,response.clone());}catch(_){}return response;
 })();tasks.set(url,task);try{return (await task).clone();}finally{tasks.delete(url);}
}
async function serve(request){
 const range=request.headers.get('range');let response;
 try{response=await complete(request.url);}catch(_){return fetch(request);}
 if(!range||!response.ok||response.status!==200)return response;
 const m=/^bytes=(\d*)-(\d*)$/.exec(range);if(!m||(!m[1]&&!m[2]))return fetch(request);
 const b=await response.arrayBuffer(),n=b.byteLength;
 let start=m[1]?Number(m[1]):Math.max(0,n-Number(m[2])),end=m[1]&&m[2]?Math.min(Number(m[2]),n-1):n-1;
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=n||start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+n,'Accept-Ranges':'bytes'}});
 return new Response(b.slice(start,end+1),{status:206,headers:{'Content-Type':'audio/mpeg','Content-Length':String(end-start+1),'Content-Range':`bytes ${start}-${end}/${n}`,'Accept-Ranges':'bytes'}});
}
self.addEventListener('fetch',event=>{if(event.request.method==='GET'&&matches(new URL(event.request.url)))event.respondWith(serve(event.request));});
