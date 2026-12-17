import {scopeGraph,children} from '../v4/scope.mjs';
const fn=n=>/Function/.test(n?.type||'');
const U=Object.freeze({kind:'unknown'}),C=value=>({kind:'constant',value});
const eq=(a,b)=>a?.kind===b?.kind&&(a.kind!=='constant'||Object.is(a.value,b.value));
const merge=(a,b)=>eq(a,b)?a:U;
const scalar=v=>v===null||typeof v==='boolean'||typeof v==='string'||typeof v==='number'&&Number.isFinite(v);
const key=n=>n?.type==='Identifier'?n.name:null;
function expr(n,g,state){
 if(!n)return U;
 if(n.type==='Literal'&&scalar(n.value))return C(n.value);
 if(n.type==='Identifier')return state.get(g.bindingAt(n)?.id)?.value??U;
 if(n.type==='UnaryExpression'&&['!','+','-','typeof'].includes(n.operator)){
  const a=expr(n.argument,g,state);if(a.kind!=='constant')return U;
  const v=n.operator==='!'?!a.value:n.operator==='+'?+a.value:n.operator==='-'?-a.value:typeof a.value;return scalar(v)?C(v):U;
 }
 if(n.type==='BinaryExpression'){
  const a=expr(n.left,g,state),b=expr(n.right,g,state);if(a.kind!=='constant'||b.kind!=='constant')return U;
  let v;switch(n.operator){case '+':v=a.value+b.value;break;case '-':v=a.value-b.value;break;case '*':v=a.value*b.value;break;case '/':v=a.value/b.value;break;case '%':v=a.value%b.value;break;case '===':v=a.value===b.value;break;case '!==':v=a.value!==b.value;break;case '<':v=a.value<b.value;break;case '<=':v=a.value<=b.value;break;case '>':v=a.value>b.value;break;case '>=':v=a.value>=b.value;break;default:return U}return scalar(v)?C(v):U
 }
 return U
}
function pure(n){if(!n)return false;if(n.type==='Literal')return scalar(n.value);if(n.type==='Identifier')return true;if(n.type==='UnaryExpression')return ['!','+','-','typeof'].includes(n.operator)&&pure(n.argument);if(n.type==='BinaryExpression')return ['+','-','*','/','%','===','!==','<','<=','>','>='].includes(n.operator)&&pure(n.left)&&pure(n.right);return false}
export function flowOracle(id,source){
 const g=scopeGraph(id,source),regions=[];
 const candidates=[g.ast,...g.nodes.filter(n=>fn(n)&&n.body?.type==='BlockStatement')];
 for(const owner of candidates){
  const body=owner.type==='Program'?owner.body:owner.body.body;
  const nodes=[],edges=[],unsupported=[];
  const add=(type,n=null,data={})=>{const x={id:nodes.length,type,offset:n?.start??null,n,...data};nodes.push(x);return x.id};
  const edge=(from,to,kind='next')=>edges.push({from,to,kind});
  const entry=add('entry'),exit=add('exit');
  function statement(n,prev){
   if(!prev.length)return [];
   if(n.type==='BlockStatement')return sequence(n.body,prev);
   if(n.type==='EmptyStatement'||n.type==='FunctionDeclaration'||n.type==='ImportDeclaration')return prev;
   if(n.type==='ExportNamedDeclaration'&&!n.source&&n.declaration)return statement(n.declaration,prev);
   if(n.type==='ExportNamedDeclaration'&&!n.declaration)return prev;
   if(n.type==='IfStatement'||n.type==='WhileStatement'){
    if(!pure(n.test))unsupported.push({offset:n.start,type:'impure test'});
    const t=add('test',n.test);for(const p of prev)edge(p,t);const a=add('branch',n,{branch:true}),b=add('branch',n,{branch:false});edge(t,a,'true');edge(t,b,'false');
    const yes=statement(n.type==='IfStatement'?n.consequent:n.body,[a]);if(n.type==='WhileStatement'){for(const p of yes)edge(p,t,'back');return [b]}
    return [...yes,...(n.alternate?statement(n.alternate,[b]):[b])]
   }
   if(n.type==='ReturnStatement'){
    if(n.argument&&!pure(n.argument))unsupported.push({offset:n.start,type:'impure return'});
    const r=add('return',n,{expression:n.argument});for(const p of prev)edge(p,r);edge(r,exit,'return');return []
   }
   if(n.type==='VariableDeclaration'){
    if(n.kind==='var')unsupported.push({offset:n.start,type:'var semantics'});
    let tail=prev;
    for(const d of n.declarations){if(d.id.type!=='Identifier'||!pure(d.init))unsupported.push({offset:d.start,type:'non-scalar declaration'});const b=g.declBinding.get(d.id),x=add('define',d,{binding:b?.id??null,expression:d.init});for(const p of tail)edge(p,x);tail=[x]}return tail
   }
   if(n.type==='ExpressionStatement'&&n.expression.type==='AssignmentExpression'&&n.expression.operator==='='&&n.expression.left.type==='Identifier'&&pure(n.expression.right)){
    const a=n.expression,x=add('define',a,{binding:g.bindingAt(a.left)?.id??null,expression:a.right});for(const p of prev)edge(p,x);return [x]
   }
   unsupported.push({offset:n.start,type:n.type});const x=add('unsupported',n);for(const p of prev)edge(p,x);return [x]
  }
  function sequence(list,prev){for(const n of list)prev=statement(n,prev);return prev}
  for(const p of sequence(body,[entry]))edge(p,exit);
  // Restrict evaluation to local, simple lexical bindings; no closure writes or imported state.
  const local=new Set(g.bindings.filter(b=>{const s=g.scopes[b.scope];for(let p=s;p;p=p.parent){if(p.type==='function-body')return p.node===owner.body;if(p.type==='parameters')return p.node===owner}return owner===g.ast}).map(b=>b.id));
  for(const n of nodes)if(n.binding&&!local.has(n.binding))unsupported.push({offset:n.offset,type:'nonlocal write'});
  const reads=n=>{const a=[];if(!n)return a;const q=[n];while(q.length){const x=q.pop();if(x.type==='Identifier'){const b=g.bindingAt(x);if(b)a.push({binding:b.id,offset:x.start})}else q.push(...children(x))}return a};
  const incoming=new Map(),outgoing=new Map(),queue=[entry];incoming.set(entry,new Map());
  const combine=(a,b)=>{const m=new Map();for(const k of new Set([...a.keys(),...b.keys()])){const x=a.get(k),y=b.get(k);m.set(k,{value:x&&y?merge(x.value,y.value):U,defs:new Set([...(x?.defs??[]),...(y?.defs??[])])})}return m};
  const same=(a,b)=>a&&b&&a.size===b.size&&[...a].every(([k,x])=>{const y=b.get(k);return y&&eq(x.value,y.value)&&x.defs.size===y.defs.size&&[...x.defs].every(d=>y.defs.has(d))});
  let iterations=0;
  while(queue.length&&iterations++<20000){
   const i=queue.shift(),n=nodes[i],state=incoming.get(i),next=new Map(state);
   if(n.type==='define'&&n.binding)next.set(n.binding,{value:expr(n.expression,g,state),defs:new Set([i])});
   if(same(outgoing.get(i),next))continue;outgoing.set(i,next);
   // Both branch edges retained: no path-sensitive pruning.
   for(const e of edges.filter(e=>e.from===i)){const old=incoming.get(e.to),joined=old?combine(old,next):next;if(!same(old,joined)){incoming.set(e.to,joined);queue.push(e.to)}}
  }
  const complete=unsupported.length===0&&queue.length===0;
  const uses=[],returns=[];
  for(const n of nodes){const st=incoming.get(n.id);if(!st)continue;const expression=n.type==='test'?n.n:n.expression;for(const r of reads(expression)){const x=st.get(r.binding);uses.push({...r,node:n.id,definitions:[...(x?.defs??[])].sort((a,b)=>a-b),value:complete?x?.value??U:U})}
   if(n.type==='return')returns.push({node:n.id,value:complete?expr(n.expression,g,st):U})
  }
  regions.push({offset:owner.start,kind:owner.type,status:complete?'SUPPORTED_SUBSET':'HOLD_UNSUPPORTED',unsupported,iterations,nodes:nodes.map(({n,expression,...x})=>x),edges,uses,returns});
 }
 return regions
}
