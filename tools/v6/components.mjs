import {semanticGraph} from '../v4/semantic.mjs';
import {member,name,pattern} from '../v4/scope.mjs';
export function componentOracle(sources){
 const {graphs,modules}=semanticGraph(sources),result={};
 for(const [id,g] of Object.entries(graphs)){
  const owner=n=>{for(let p=n;p;p=g.parents.get(p))if(/Function/.test(p.type))return p;return null};
  const byOffset=new Map(g.nodes.filter(n=>n.type==='CallExpression').map(n=>[n.start,n])),group=new Map();
  for(const call of modules[id].calls){const node=byOffset.get(call.offset),f=owner(node);if(!f)continue;
   if(!group.has(f))group.set(f,[]);group.get(f).push({call,node})}
  const out=[];
  for(const [f,cs] of group){const jsx=cs.filter(x=>['jsx','jsxs','jsxDEV','createElement'].includes(x.call.symbol));if(!jsx.length)continue;
   const first=f.params[0],props=new Set(),propBindings=new Set(),reads=[],effects=[];
   if(first?.type==='Identifier')propBindings.add(g.declBinding.get(first)?.id);
   if(first?.type==='ObjectPattern')for(const p of first.properties){if(p.type==='Property'&&(!p.computed||p.key.type==='Literal')){const k=name(p.key);if(k)props.add(k)}}
   for(const n of g.nodes){if(owner(n)!==f||n.type!=='MemberExpression'||n.object.type!=='Identifier')continue;if(propBindings.has(g.bindingAt(n.object)?.id)){const k=member(n);if(k){props.add(k);reads.push({key:k,offset:n.start})}}}
   for(const {call,node} of cs){if(!['useEffect','useLayoutEffect','useMemo','useCallback'].includes(call.symbol))continue;
    const a=node.arguments[1];effects.push({offset:call.offset,hook:call.symbol,dependencyKind:a?.type==='ArrayExpression'?'literal-array':a?'dynamic':'omitted',dependencies:a?.type==='ArrayExpression'?a.elements.map(x=>x?.type==='Identifier'?{binding:g.bindingAt(x)?.id??null}:x?.type==='MemberExpression'&&x.object.type==='Identifier'?{binding:g.bindingAt(x.object)?.id??null,member:member(x)}:{kind:x?.type??'hole'}):[]})
   }
   const p=g.parents.get(f);out.push({offset:f.start,name:f.id?.name??(p?.type==='VariableDeclarator'?p.id.name:null)??null,inboundPropCandidates:[...props].sort(),propReads:reads,outboundJSXKeys:[...new Set(jsx.flatMap(x=>x.call.props))].sort(),effects,status:'LEXICAL_CONTRACT_CANDIDATE'})
  }result[id]=out
 }
 return result
}
