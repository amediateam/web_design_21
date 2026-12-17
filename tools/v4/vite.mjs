import {member} from './scope.mjs';
const same=(g,n,b)=>n?.type==='Identifier'&&g.bindingAt(n)===b;
const file=n=>n?.type==='Literal'&&typeof n.value==='string'&&/^(?:\.\/)?(?:assets\/)?[\w./-]+\.(?:m?js|css)$/.test(n.value)&&!n.value.split('/').includes('..')?n.value:null;
function table(g,b){
 const f=b.init;if(b.kind!=='const'||b.redeclared||f?.type!=='ArrowFunctionExpression'||f.params.length!==3||f.body.type!=='CallExpression')return null;
 const [i,m,d]=f.params;if(i.type!=='Identifier'||m.type!=='AssignmentPattern'||d.type!=='AssignmentPattern'||m.left.type!=='Identifier'||d.left.type!=='Identifier')return null;
 const ib=g.declBinding.get(i),mb=g.declBinding.get(m.left),db=g.declBinding.get(d.left);
 if(!same(g,m.right,b))return null;
 const or=d.right;if(or.type!=='LogicalExpression'||or.operator!=='||')return null;
 const cache=n=>n?.type==='MemberExpression'&&same(g,n.object,mb)&&member(n)==='f';
 const a=or.right;if(!cache(or.left)||a.type!=='AssignmentExpression'||a.operator!=='='||!cache(a.left)||a.right.type!=='ArrayExpression')return null;
 const files=a.right.elements.map(file);if(files.some(x=>x===null))return null;
 const c=f.body;if(c.callee.type!=='MemberExpression'||!same(g,c.callee.object,ib)||member(c.callee)!=='map'||c.arguments.length!==1)return null;
 const cb=c.arguments[0];if(cb.type!=='ArrowFunctionExpression'||cb.params.length!==1||cb.params[0].type!=='Identifier'||cb.body.type!=='MemberExpression'||!cb.body.computed||!same(g,cb.body.object,db)||!same(g,cb.body.property,g.declBinding.get(cb.params[0])))return null;
 if(b.writes.length||ib.writes.length||db.writes.length||mb.writes.some(w=>w.offset!==a.start))return null;
 return files
}
export function decodeVite(g){
 const tables=new Map();for(const b of g.bindings){const files=table(g,b);if(files)tables.set(b.id,{bindingId:b.id,files})}
 const calls=[];for(const n of g.nodes){if(n.type!=='CallExpression'||n.callee.type!=='Identifier')continue;const b=g.bindingAt(n.callee),t=tables.get(b?.id);if(!t)continue;
 const arg=n.arguments[0],indices=arg?.type==='ArrayExpression'?arg.elements.map(x=>x?.type==='Literal'&&Number.isSafeInteger(x.value)?x.value:null):null;
 const valid=n.arguments.length===1&&indices!==null&&indices.every(i=>i!==null&&i>=0&&i<t.files.length);
 calls.push({offset:n.start,bindingId:b.id,indices,status:valid?'STATIC_TABLE_MATCH':'UNRESOLVED_ARGUMENTS',dependencies:valid?indices.map(i=>t.files[i]):[],confidence:'canonical structural pattern; runtime cache and mutation not proved'})
 }
 return {tables:[...tables.values()],calls}
}
