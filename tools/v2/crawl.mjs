import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {assetUrl,origin,analyzeJS,analyzeCSS,analyzeMap,mapRefs} from './analyze.mjs';
const v1=JSON.parse(await readFile('evidence/v1/inventory.json','utf8'));
const limit=1500, maxBytes=12*1024*1024, deadline=Date.now()+8*60*1000;
const pending=new Map(),seen=new Set(),records=[],modules={},styles={},edges=[];
let restricted=false,deadlineReached=false;
function add(url,priority=1){if(url&&!seen.has(url))pending.set(url,Math.min(priority,pending.get(url)??Infinity))}
for(const r of v1.records)if(r.status===200){const u=assetUrl(origin,r.url);if(u)add(u,1)}
add(origin+'/',0);add(origin+'/assets/index-nqOizKbO.js',0);add(origin+'/assets/index-nqOizKbO.js.map',0);
for(const e of v1.candidate_edges){const u=assetUrl(origin,e.to);if(u)add(u,u.endsWith('.map')?0:3)}
async function request(url){
 const rec={url};records.push(rec);
 try{
  let actual=url,response;
  for(let i=0;i<4;i++){
   response=await fetch(actual,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{'User-Agent':'SNEW-Recovery-Audit/2.0','Accept':'*/*'}});
   if(response.status>=300&&response.status<400&&response.headers.has('location')){const next=new URL(response.headers.get('location'),actual);if(next.origin!==origin||next.username||next.password){rec.error='off-origin redirect';return}actual=next.href;await response.body?.cancel();continue}break;
  }
  rec.status=response.status;rec.contentType=response.headers.get('content-type')?.split(';')[0];rec.finalPath=new URL(actual).pathname;
  if([403,429].includes(response.status)){restricted=true;rec.error='access restricted';await response.body?.cancel();return}
  if(!response.ok){await response.body?.cancel();return}
  const reader=response.body.getReader();let size=0;const chunks=[];
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>maxBytes){rec.error='size limit';await reader.cancel();return}chunks.push(Buffer.from(value))}
  const bytes=Buffer.concat(chunks),source=bytes.toString('utf8');rec.bytes=size;rec.sha256=createHash('sha256').update(bytes).digest('hex');
  if(url===origin+'/'){for(const m of source.matchAll(/(?:src|href)=["']([^"']+)["']/g)){const u=assetUrl(actual,m[1]);if(u)add(u,1)}return}
  if(url.endsWith('.map')){rec.map=analyzeMap(source);return}
  if(rec.contentType==='text/html'||/^\s*<!doctype html/i.test(source)){rec.error='HTML fallback';return}
  const maps=mapRefs(source,response.headers,url);rec.inlineMaps=maps.inline;for(const u of maps.external){add(u,0);edges.push({from:url,to:u,kind:'map-probe'})}
  if(/\.m?js$/.test(url)){
   const data=analyzeJS(source,url);modules[url]=data;
   for(const i of data.imports)if(i.target){add(i.target,1);edges.push({from:url,to:i.target,kind:i.kind,offset:i.offset})}
   for(const u of data.candidates){add(u,2);edges.push({from:url,to:u,kind:'ast-literal-candidate'})}
  }else if(url.endsWith('.css'))styles[url]=analyzeCSS(source);
 }catch(e){rec.error=e.name||'request failure'}
}
while(pending.size&&seen.size<limit&&!restricted){
 if(Date.now()>deadline){deadlineReached=true;break}
 // Small bounded batches; no retries or access-control bypass.
 const batch=[...pending].sort((a,b)=>a[1]-b[1]).slice(0,Math.min(3,limit-seen.size));
 for(const [u] of batch){pending.delete(u);seen.add(u)}
 await Promise.all(batch.map(([u])=>request(u)));
}
const unique=new Set(edges.map(e=>JSON.stringify([e.from,e.to,e.kind])));
const js=Object.entries(modules),css=Object.entries(styles);
const summary={requests:records.length,http:records.reduce((a,r)=>(a[r.status??'error']=(a[r.status??'error']||0)+1,a),{}),js:js.length,jsParsed:js.filter(([,m])=>m.parse==='PASS').length,css:css.length,cssParsed:css.filter(([,m])=>m.parse==='PASS').length,mapProbes:records.filter(r=>r.url.endsWith('.map')).length,validMaps:records.filter(r=>r.map?.valid).length,validInlineMaps:records.reduce((s,r)=>s+(r.inlineMaps||[]).filter(x=>x.valid).length,0),edges:edges.length,uniqueTypedEdges:unique.size,astImportEdges:edges.filter(e=>['static','dynamic','reexport'].includes(e.kind)).length,unresolvedImportTargets:[...new Set(edges.filter(e=>['static','dynamic','reexport'].includes(e.kind)&&!modules[e.to]&&!styles[e.to]).map(e=>e.to))].length,pending:pending.size,restricted,deadlineReached,limit,routeLiteralCount:js.reduce((s,[,m])=>s+m.routeLiterals.length,0),cssCustomPropertyNames:new Set(css.flatMap(([,m])=>Object.keys(m.customProperties))).size,requestErrors:records.filter(r=>r.error).length};
const entry=records.find(r=>r.url.endsWith('/index-nqOizKbO.js'));summary.entryMatchesV1=entry?.sha256===v1.records.find(r=>r.url===entry?.url)?.sha256;
await mkdir('evidence/v2',{recursive:true});
for(const [name,value] of Object.entries({summary,inventory:{records,pending:[...pending.keys()]},'ast-graph':{modules,edges},'css-design':styles}))await writeFile('evidence/v2/'+name+'.json',JSON.stringify(value,null,2)+'\n');
const landing=js.filter(([u])=>/\/(?:App|LandingPage|LandingMainPage|LandingHeading|FaqSection|HowItWorks|PublicTopBar|ProductFeaturesGrid|FinalCtaSection)-/.test(u)).map(([u,m])=>({chunk:u.split('/').pop(),imports:m.imports.length,jsxCalls:m.jsxCalls,functions:m.functions,routeLiterals:m.routeLiterals.slice(0,35),hooks:m.hooks,props:Object.keys(m.jsxProps).slice(0,35)}));
console.log('V2_SUMMARY '+JSON.stringify(summary));console.log('V2_LANDING '+JSON.stringify(landing));
