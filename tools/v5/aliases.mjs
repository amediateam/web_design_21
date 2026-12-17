import {scopeGraph,children,pattern} from '../v4/scope.mjs';
const fn=n=>/Function/.test(n?.type||'');
export function aliasOracle(id,source){
 const g=scopeGraph(id,source),links=[],hazards=[],groups=new Map(g.bindings.map(b=>[b.id,new Set([b.id])]));
 const bOf=n=>g.bindingAt(n)?.id;
 const root=n=>{while(n?.type==='MemberExpression')n=n.object;return bOf(n)};
 const link=(a,b,offset)=>{if(!a||!b)return;links.push({from:a,to:b,offset});const union=new Set([...groups.get(a),...groups.get(b)]);for(const k of union)groups.set(k,union)};
 // Flow-insensitive may-alias closure; reassignment never removes earlier aliases.
 for(const n of g.nodes){if(n.type==='VariableDeclarator'&&n.id.type==='Identifier'&&n.init?.type==='Identifier')link(g.declBinding.get(n.id)?.id,bOf(n.init),n.start);if(n.type==='AssignmentExpression'&&n.operator==='='&&n.left.type==='Identifier'&&n.right.type==='Identifier')link(bOf(n.left),bOf(n.right),n.start)}
 const mark=(b,kind,offset)=>{if(b)hazards.push({binding:b,kind,offset})};
 function referenced(n,kind,offset){if(!n)return;const q=[n];while(q.length){const x=q.pop();if(x.type==='Identifier'){mark(bOf(x),kind,offset);continue}if(fn(x))continue;if(x.type==='MemberExpression'){mark(root(x),kind,offset);continue}q.push(...children(x))}}
 for(const n of g.nodes){
  if(n.type==='AssignmentExpression'||n.type==='UpdateExpression'||n.type==='UnaryExpression'&&n.operator==='delete'){
   const l=n.left??n.argument;if(l?.type==='MemberExpression'){mark(root(l),'member-mutation',n.start);if(n.right)referenced(n.right,'property-store-escape',n.start)}else pattern(l,x=>mark(bOf(x),'binding-write',n.start))
  }
  if(n.type==='CallExpression'||n.type==='NewExpression'){for(const a of n.arguments)referenced(a,'unknown-call-escape',n.start);if(n.callee.type==='MemberExpression')mark(root(n.callee),'receiver-call-escape',n.start)}
  if(n.type==='ReturnStatement'||n.type==='ThrowStatement')referenced(n.argument,'return-or-throw-escape',n.start);
  if(n.type==='ExportNamedDeclaration'){for(const s of n.specifiers)mark(bOf(s.local),'export-escape',n.start);const d=n.declaration;for(const x of d?.declarations||[])pattern(x.id,y=>mark(g.declBinding.get(y)?.id,'export-escape',n.start))}
  if(n.type==='ExportDefaultDeclaration')referenced(n.declaration,'export-escape',n.start);
 }
 const unique=[...new Set(groups.values())].map(s=>[...s].sort());
 return {links,groups:unique.map(members=>({members,hazards:hazards.filter(h=>members.includes(h.binding)),status:hazards.some(h=>members.includes(h.binding))?'HAZARD_OBSERVED':'NO_OBSERVED_HAZARD_NOT_PROOF'})),limitations:'flow-insensitive direct identifier aliases only; no property points-to, closure capture or reflective proof'}
}
