import {parse} from 'acorn';
import postcss from 'postcss';
export const origin='https://snew.ai';
export function assetUrl(parent,ref){
  if(typeof ref!=='string'||ref.length>240)return null;
  try{const u=new URL(ref.startsWith('assets/')?'/'+ref:ref,parent);
    return u.origin===origin&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/(?:assets\/)?[A-Za-z0-9_.\/-]+\.(?:m?js|css|map)$/.test(u.pathname)?u.href:null;
  }catch{return null}
}
const literal=n=>n?.type==='Literal'&&typeof n.value==='string'?n.value:null;
const key=n=>n?.type==='Identifier'?n.name:literal(n);
const count=(o,k)=>{if(k&&/^[A-Za-z_$][\w$]{0,79}$/.test(k))o[k]=(o[k]||0)+1};
const route=v=>typeof v==='string'&&v.length<=100&&/^\/(?:[a-zA-Z0-9_-]+|:[A-Za-z_]\w*|\*)(?:\/(?:[a-zA-Z0-9_-]+|:[A-Za-z_]\w*|\*))*\/?$/.test(v)||v==='/';
export function analyzeJS(source,url){
  const out={imports:[],exports:[],candidates:[],routeLiterals:[],hooks:{},jsxProps:{},jsxCalls:0,functions:0,topLevel:0,envKeys:[],networkCalls:{},stateSignals:{},parse:'PASS'};
  let ast;try{ast=parse(source,{ecmaVersion:'latest',sourceType:'module',locations:true,allowHashBang:true})}catch(e){return {...out,parse:'FAIL',error:{line:e.loc?.line,column:e.loc?.column}}}
  out.topLevel=ast.body.length;
  const routes=new Map(),candidate=new Set(),env=new Set(), stack=[ast];
  const addImport=(n,kind)=>{const ref=literal(n.source);if(ref!==null){const target=assetUrl(url,ref);out.imports.push({kind,target,specifiers:(n.specifiers||[]).map(s=>({imported:key(s.imported)||'default-or-namespace',local:key(s.local),exported:key(s.exported)})),offset:n.start})}else if(kind==='dynamic')out.imports.push({kind:'dynamic-expression',offset:n.start})};
  while(stack.length){const n=stack.pop();if(!n||typeof n.type!=='string')continue;
    if(n.type==='ImportDeclaration')addImport(n,'static');
    if(n.type==='ImportExpression')addImport(n,'dynamic');
    if(n.type==='ExportAllDeclaration'||n.type==='ExportNamedDeclaration'){if(n.source)addImport(n,'reexport');for(const s of n.specifiers||[])out.exports.push({local:key(s.local),exported:key(s.exported)});if(n.declaration?.id)out.exports.push({local:key(n.declaration.id),exported:key(n.declaration.id)});for(const d of n.declaration?.declarations||[])if(d.id?.type==='Identifier')out.exports.push({local:d.id.name,exported:d.id.name})}
    if(n.type==='ExportDefaultDeclaration')out.exports.push({exported:'default'});
    if(/Function/.test(n.type))out.functions++;
    if(n.type==='Literal'&&typeof n.value==='string'&&/^(?:\.\/|\/assets\/|assets\/)[\w./-]+\.(?:m?js|css)$/.test(n.value)){const a=assetUrl(url,n.value);if(a)candidate.add(a)}
    if(n.type==='Property'&&['path','to','href'].includes(key(n.key))&&route(literal(n.value))){const v=literal(n.value);routes.set(key(n.key)+':'+v,{kind:key(n.key),value:v,offset:n.start})}
    if(n.type==='MemberExpression'&&key(n.property)?.match(/^(?:VITE_|REACT_APP_|NEXT_PUBLIC_)[A-Z0-9_]+$/))env.add(key(n.property));
    if(n.type==='CallExpression'){
      const callee=key(n.callee)||key(n.callee?.property);
      if(/^use[A-Z]/.test(callee||''))count(out.hooks,callee);
      if(['useState','useReducer','useContext','useRef','useEffect','useMemo','useCallback','lazy','createContext'].includes(callee))count(out.stateSignals,callee);
      if(['fetch','axios','XMLHttpRequest','sendBeacon','WebSocket'].includes(callee))count(out.networkCalls,callee);
      if(['jsx','jsxs','jsxDEV','createElement'].includes(callee)){out.jsxCalls++;for(const p of n.arguments[1]?.properties||[])if(p.type==='Property')count(out.jsxProps,key(p.key))}
    }
    for(const [k,v] of Object.entries(n)){if(k==='loc')continue;if(Array.isArray(v)){for(const x of v)if(x&&typeof x.type==='string')stack.push(x)}else if(v&&typeof v.type==='string')stack.push(v)}
  }
  out.candidates=[...candidate].sort();out.routeLiterals=[...routes.values()].sort((a,b)=>a.offset-b.offset);out.envKeys=[...env].sort();return out
}
export function analyzeCSS(source){
 const out={parse:'PASS',rules:0,declarations:0,media:[],customProperties:{},colors:{},fonts:{},keyframes:0};
 try{const root=postcss.parse(source);root.walkRules(()=>out.rules++);root.walkAtRules('media',a=>{if(/^[\w\s():.,/-]{1,160}$/.test(a.params))out.media.push(a.params)});root.walkAtRules(/keyframes$/,()=>out.keyframes++);root.walkDecls(d=>{out.declarations++;const v=d.value.trim();if(/^--[\w-]{1,100}$/.test(d.prop)){const a=out.customProperties[d.prop]??=[];if(/^(?:#[\da-fA-F]{3,8}|-?\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|ms|s)?|var\(--[\w-]+\))$/.test(v)&&!a.includes(v)&&a.length<8)a.push(v)}if(/^#[\da-fA-F]{3,8}$/.test(v))out.colors[v.toLowerCase()]=(out.colors[v.toLowerCase()]||0)+1;if(d.prop==='font-family'&&/^[\w\s,'"-]{1,120}$/.test(v))out.fonts[v]=(out.fonts[v]||0)+1});out.media=[...new Set(out.media)]}catch{out.parse='FAIL'}return out
}
export function analyzeMap(source){try{const m=JSON.parse(source);if(m.version!==3||!(typeof m.mappings==='string'||Array.isArray(m.sections)))return {valid:false};const visit=x=>({sources:Array.isArray(x.sources)?x.sources.length:0,embedded:Array.isArray(x.sourcesContent)?x.sourcesContent.filter(y=>typeof y==='string').length:0});const a=[visit(m),...(m.sections||[]).filter(x=>x.map).map(x=>visit(x.map))];return {valid:true,sources:a.reduce((s,x)=>s+x.sources,0),embedded:a.reduce((s,x)=>s+x.embedded,0),sections:m.sections?.length||0}}catch{return {valid:false}}}
export function mapRefs(source,headers,url){
 const refs=[];for(const h of ['sourcemap','x-sourcemap'])if(headers.get(h))refs.push(headers.get(h));
 for(const m of source.matchAll(/[#@]\s*sourceMappingURL\s*=\s*([^\s*]+)/g))refs.push(m[1]);
 const inline=[];const external=new Set([url+'.map']);for(const ref of refs){if(ref.startsWith('data:')){try{const pos=ref.indexOf(',');inline.push(analyzeMap(ref.slice(0,pos).includes(';base64')?Buffer.from(ref.slice(pos+1),'base64').toString():decodeURIComponent(ref.slice(pos+1))))}catch{inline.push({valid:false})}}else{const u=assetUrl(url,ref);if(u)external.add(u)}}
 return {inline,external:[...external]};
}
