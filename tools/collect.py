"""Bounded public resource inventory. No authentication, no access-control bypass."""
import hashlib, json, re, urllib.request, urllib.error, urllib.parse, base64
from html.parser import HTMLParser
from pathlib import Path
from collections import deque

ORIGIN = 'https://snew.ai'
MAX_REQUESTS = 100
MAX_BYTES = 12 * 1024 * 1024
class Links(HTMLParser):
    def __init__(self):
        super().__init__(); self.assets=[]
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag=='script' and a.get('src'): self.assets.append(a['src'])
        if tag=='link' and a.get('href') and any(x in a.get('rel','') for x in ('stylesheet','modulepreload','preload')): self.assets.append(a['href'])

def allowed(url):
    p=urllib.parse.urlsplit(url)
    return p.scheme=='https' and p.hostname=='snew.ai' and p.username is None and p.password is None and p.port in (None,443)

class Redirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not allowed(newurl): raise urllib.error.HTTPError(req.full_url,code,'Off-origin redirect blocked',headers,fp)
        return super().redirect_request(req,fp,code,msg,headers,newurl)

def classify_map(raw):
    try:
        m=json.loads(raw)
        if not isinstance(m,dict) or m.get('version')!=3 or not ('mappings' in m or 'sections' in m): return {'valid':False}
        sources=m.get('sources',[])
        content=m.get('sourcesContent') or []
        return {'valid':True,'source_count':len(sources),'embedded_source_count':sum(isinstance(x,str) for x in content),'indexed_sections':len(m.get('sections',[]))}
    except (ValueError,TypeError): return {'valid':False}

def main():
    queue=deque([ORIGIN+'/',ORIGIN+'/robots.txt',ORIGIN+'/sitemap.xml',ORIGIN+'/assets/index-nqOizKbO.js',ORIGIN+'/assets/index-nqOizKbO.js.map'])
    seen=set(); records=[]; edges=[]
    opener=urllib.request.build_opener(Redirect())
    def add(parent, value, kind):
        url=urllib.parse.urljoin(parent,value)
        if allowed(url) and not urllib.parse.urlsplit(url).query and not urllib.parse.urlsplit(url).fragment:
            edges.append({'from':parent,'to':url,'kind':kind})
            if url not in seen: queue.append(url)
    while queue and len(seen)<MAX_REQUESTS:
        url=queue.popleft()
        if url in seen or not allowed(url): continue
        seen.add(url); rec={'url':url}
        records.append(rec)
        try:
            req=urllib.request.Request(url,headers={'User-Agent':'SNEW-Recovery-Audit/1.0','Accept':'*/*'})
            with opener.open(req,timeout=12) as res:
                raw=res.read(MAX_BYTES+1)
                rec.update(status=res.status,content_type=res.headers.get_content_type(),final_url=res.geturl())
                if len(raw)>MAX_BYTES: rec['error']='size_limit'; continue
                rec.update(bytes=len(raw),sha256=hashlib.sha256(raw).hexdigest())
                text=raw.decode('utf-8',errors='replace'); actual=res.geturl()
                if url.endswith('.map'):
                    rec['map']=classify_map(raw); continue
                if rec['content_type']=='text/html':
                    if not urllib.parse.urlsplit(url).path.endswith(('.js','.css')):
                        parser=Links(); parser.feed(text)
                        for ref in parser.assets: add(actual,ref,'html_asset')
                    else: rec['error']='html_fallback_not_bundle'
                    continue
                if not url.endswith(('.js','.mjs','.css')): continue
                for h in ('SourceMap','X-SourceMap'):
                    if res.headers.get(h): add(actual,res.headers[h],'map_header')
                for ref in re.findall(r'[#@]\s*sourceMappingURL\s*=\s*([^\s*]+)',text):
                    if ref.startswith('data:'):
                        try: rec['inline_map']=classify_map(base64.b64decode(ref.split(',',1)[1]) if ';base64,' in ref else urllib.parse.unquote_to_bytes(ref.split(',',1)[1]))
                        except Exception: rec['inline_map']={'valid':False}
                    else: add(actual,ref,'map_comment')
                add(actual,urllib.parse.urlsplit(actual).path+'.map','adjacent_map_candidate')
                # Candidate chunk references, not AST-proven module edges.
                for ref in sorted(set(re.findall(r'["\x27]((?:\.{0,2}/|assets/)[A-Za-z0-9_./-]+\.(?:m?js|css))["\x27]',text))):
                    if ref.startswith('assets/'): ref='/'+ref
                    add(actual,ref,'literal_candidate')
                rec['vite_marker']= '__vite__mapDeps' in text or '__vitePreload' in text or 'vite/modulepreload' in text
        except urllib.error.HTTPError as exc:
            rec['status']=exc.code
            if exc.code in (403,429): rec['error']='access_restricted'; break
        except (OSError,ValueError) as exc: rec['error']=type(exc).__name__
    result={'records':records,'candidate_edges':edges,'remaining_queue':len(queue),'limits':{'requests':MAX_REQUESTS,'bytes_per_response':MAX_BYTES},'status':'metadata_only'}
    Path('evidence').mkdir(exist_ok=True)
    Path('evidence/inventory.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))
if __name__=='__main__': main()
