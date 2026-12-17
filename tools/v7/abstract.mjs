// Mathematical integer interval domain, no IEEE-754 JavaScript generalization.
export const interval=(lo,hi)=>{if(typeof lo!=='number'||typeof hi!=='number'||Number.isNaN(lo)||Number.isNaN(hi)||lo>hi)throw Error('invalid interval');return {lo,hi}};
export const join=(a,b)=>interval(Math.min(a.lo,b.lo),Math.max(a.hi,b.hi));
export const widen=(a,b)=>interval(b.lo<a.lo?-Infinity:a.lo,b.hi>a.hi?Infinity:a.hi);
export const add=(a,b)=>{const lo=a.lo+b.lo,hi=a.hi+b.hi;return interval(Number.isNaN(lo)?-Infinity:lo,Number.isNaN(hi)?Infinity:hi)};
export const meet=(a,b)=>Math.max(a.lo,b.lo)>Math.min(a.hi,b.hi)?null:interval(Math.max(a.lo,b.lo),Math.min(a.hi,b.hi));
export const contains=(a,n)=>n>=a.lo&&n<=a.hi;
export function loopFixpoint(initial,step,{widenAfter=2,budget=32}={}){
 let state=initial;const history=[state];for(let i=0;i<budget;i++){const next=join(initial,step(state));if(next.lo>=state.lo&&next.hi<=state.hi)return {status:'INDUCTIVE_INTERVAL',state,history,iterations:i+1};state=i>=widenAfter?widen(state,next):join(state,next);history.push(state)}return {status:'HOLD_BUDGET',state,history,iterations:budget}
}
export class AbstractHeap{
 constructor(){this.sites=new Map()}
 allocate(site,fields={}){const prior=this.sites.get(site);if(!prior){this.sites.set(site,{multiplicity:'one',fields:new Map(Object.entries(fields)),unknownFields:false});return site}
 prior.multiplicity='many';for(const k of new Set([...prior.fields.keys(),...Object.keys(fields)])){const a=prior.fields.get(k),b=Object.hasOwn(fields,k)?fields[k]:null;prior.fields.set(k,a&&b?join(a,b):null)}return site}
 write(targets,key,value){const ids=[...new Set(targets)];if(!ids.length||ids.some(x=>!this.sites.has(x)))throw Error('unknown allocation');const strong=ids.length===1&&this.sites.get(ids[0]).multiplicity==='one';
 for(const id of ids){const s=this.sites.get(id),old=s.fields.get(key);s.fields.set(key,strong?value:old?join(old,value):null)}return strong?'STRONG_UPDATE':'WEAK_UPDATE'}
 read(targets,key){let result=null,first=true;for(const id of new Set(targets)){const site=this.sites.get(id),v=site?.fields.get(key);if(!v||site.unknownFields)return null;result=first?v:join(result,v);first=false}return result}
 clobber(targets){for(const id of targets){const s=this.sites.get(id);if(s){s.unknownFields=true;for(const k of s.fields.keys())s.fields.set(k,null)}}}
}
