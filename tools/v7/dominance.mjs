// Graph algorithms operate on explicit directed graphs, not on implicit JS exceptions.
const sorted=s=>[...s].sort((a,b)=>String(a).localeCompare(String(b)));
const equal=(a,b)=>a.size===b.size&&[...a].every(x=>b.has(x));
export function topology(nodes,edges,entry){
 const ids=new Set(nodes);if(ids.size!==nodes.length||!ids.has(entry))throw Error('invalid nodes/entry');
 const pred=new Map(nodes.map(x=>[x,new Set()])),succ=new Map(nodes.map(x=>[x,new Set()]));
 for(const e of edges){if(!ids.has(e.from)||!ids.has(e.to))throw Error('invalid edge');pred.get(e.to).add(e.from);succ.get(e.from).add(e.to)}
 const reachable=new Set(),q=[entry];while(q.length){const x=q.pop();if(reachable.has(x))continue;reachable.add(x);q.push(...succ.get(x))}
 return {ids,pred,succ,reachable}
}
export function dominance(nodes,edges,entry){
 const {pred,succ,reachable}=topology(nodes,edges,entry),dom=new Map([...reachable].map(n=>[n,n===entry?new Set([n]):new Set(reachable)]));
 let changed=true;while(changed){changed=false;for(const n of reachable){if(n===entry)continue;const ps=[...pred.get(n)].filter(p=>reachable.has(p));const v=new Set(dom.get(ps[0]));for(const p of ps.slice(1))for(const x of v)if(!dom.get(p).has(x))v.delete(x);v.add(n);if(!equal(v,dom.get(n))){dom.set(n,v);changed=true}}}
 const idom=new Map([[entry,null]]);for(const n of reachable)if(n!==entry){const strict=[...dom.get(n)].filter(x=>x!==n);idom.set(n,strict.find(d=>strict.every(x=>x===d||dom.get(d).has(x)))??null)}
 const tree=new Map([...reachable].map(x=>[x,[]]));for(const [n,p] of idom)if(p!==null)tree.get(p).push(n);
 const frontier=new Map([...reachable].map(x=>[x,new Set()]));
 // Definition works for self-loops and entry back edges.
 for(const y of reachable)for(const p of pred.get(y))if(reachable.has(p))for(const x of dom.get(p))if(x===y||!dom.get(y).has(x))frontier.get(x).add(y);
 const backEdges=edges.filter(e=>reachable.has(e.from)&&dom.get(e.from).has(e.to));
 const loops=backEdges.map(({from,to})=>{const body=new Set([to,from]),work=from===to?[]:[from];while(work.length){const n=work.pop();for(const p of pred.get(n))if(reachable.has(p)&&!body.has(p)){body.add(p);if(p!==to)work.push(p)}}return {header:to,latch:from,body:sorted(body)}});
 return {entry,reachable:sorted(reachable),unreachable:sorted(nodes.filter(n=>!reachable.has(n))),dom:Object.fromEntries([...dom].map(([n,v])=>[n,sorted(v)])),idom:Object.fromEntries(idom),tree:Object.fromEntries(tree),frontier:Object.fromEntries([...frontier].map(([n,v])=>[n,sorted(v)])),backEdges,loops}
}
export function postDominance(nodes,edges,entry,exits){
 const t=topology(nodes,edges,entry),live=[...t.reachable],end='@virtual-exit';if(nodes.includes(end)||exits.some(x=>!t.reachable.has(x)))throw Error('invalid exits');
 if(!exits.length)return {status:'HOLD_NO_EXIT',excluded:live};
 const rev=edges.filter(e=>t.reachable.has(e.from)&&t.reachable.has(e.to)).map(e=>({from:e.to,to:e.from}));rev.push(...exits.map(x=>({from:end,to:x})));
 const r=dominance([...live,end],rev,end);const excluded=r.unreachable;
 // This is exit-reaching postdominance, not an all-executions termination claim.
 return {status:excluded.length?'PARTIAL_EXIT_REACHING':'EXIT_REACHING_ONLY',excluded,...r}
}
