"""Inspect an explicitly authorized local ZIP without extracting or executing."""
import argparse, hashlib, json, pathlib, stat, zipfile
from urllib.parse import urlsplit, unquote
from audit import ROOT, read
MAX_FILE=12*1024*1024
MAX_TOTAL=128*1024*1024
MAX_ENTRIES=10000
def safe_name(name):
    return bool(name) and not name.startswith('/') and '\\' not in name and ':' not in name and '\x00' not in name and all(s not in ('','.','..') for s in name.rstrip('/').split('/'))
def inspect_archive(path,inventory,authorized=False):
    if not authorized: raise ValueError('explicit authorization required')
    known={}
    for r in inventory['records']:
        u=urlsplit(r['url'])
        if r['status']==200 and u.scheme=='https' and u.netloc=='snew.ai' and not u.query and r.get('sha256'):
            k=unquote(u.path).lstrip('/')
            if k: known[k]=(r.get('bytes'),r['sha256'])
    out=[];total=0;seen=set()
    with zipfile.ZipFile(path) as z:
        infos=z.infolist()
        if len(infos)>MAX_ENTRIES: raise ValueError('entry limit')
        for i in infos:
            n=i.filename
            if not safe_name(n) or n.rstrip('/') in seen: raise ValueError('unsafe or duplicate member')
            seen.add(n.rstrip('/'))
            mode=stat.S_IFMT(i.external_attr>>16)
            if mode not in (0,stat.S_IFREG,stat.S_IFDIR) or i.flag_bits&1: raise ValueError('special or encrypted member')
            if i.is_dir(): continue
            total+=i.file_size
            if i.file_size>MAX_FILE or total>MAX_TOTAL: raise ValueError('size limit')
            if pathlib.PurePosixPath(n).suffix.lower() not in ('.js','.mjs','.css','.map'): continue
            h=hashlib.sha256();size=0
            with z.open(i) as f:
                while chunk:=f.read(65536):
                    size+=len(chunk)
                    if size>MAX_FILE: raise ValueError('stream limit')
                    h.update(chunk)
            sha=h.hexdigest()
            status='VERIFIED_HISTORICAL' if known.get(n)==(size,sha) else 'QUARANTINED_UNVERIFIED'
            out.append({'path':n,'bytes':size,'sha256':sha,'status':status})
    return {'files':out,'verified':sum(r['status']=='VERIFIED_HISTORICAL' for r in out),'quarantined':sum(r['status']!='VERIFIED_HISTORICAL' for r in out),'executed':0,'extracted':0,'productionRequests':0,'status':'METADATA_GATE_ONLY; NO_SOURCE_PARITY_CLAIM'}
def main():
    p=argparse.ArgumentParser();p.add_argument('archive',type=pathlib.Path);p.add_argument('--authorized',action='store_true');p.add_argument('--output',type=pathlib.Path,required=True);a=p.parse_args()
    r=inspect_archive(a.archive,read('evidence/v1/inventory.json'),a.authorized)
    a.output.write_text(json.dumps(r,indent=2)+'\n')
if __name__=='__main__':main()
