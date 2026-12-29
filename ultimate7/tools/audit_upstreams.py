#!/usr/bin/env python3
"""Read-only audit of the supplied source snapshots. Never extracts or executes members."""
import argparse, collections, hashlib, json, re, stat, unicodedata, zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
def digest(data): return hashlib.sha256(data).hexdigest()
def file_digest(path):
    h=hashlib.sha256()
    with path.open('rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''): h.update(b)
    return h.hexdigest()
def scan(archives, output):
    configs=json.loads((ROOT/'qualification/upstream/source-pins.json').read_text())
    records=[]; skills=[]
    for cfg in configs:
        path=archives/(cfg['id']+'-main.zip')
        with zipfile.ZipFile(path) as z:
            entries=z.infolist(); sizes=sum(x.file_size for x in entries)
            if len(entries)>100000 or sizes>2_000_000_000: raise ValueError('archive budget exceeded')
            expected=cfg['id']+'-main/'
            if z.comment.decode('ascii')!=cfg['commit']: raise ValueError('snapshot commit mismatch')
            bad=[]; special=[]; seen=set(); folded=set(); collisions=0; counts=collections.Counter()
            for e in entries:
                name=e.filename
                if not name.startswith(expected) or '\\' in name or '\x00' in name or name.startswith('/') or any(p in ('.','..') for p in name.split('/')) or re.match(r'^[A-Za-z]:',name):
                    bad.append(name[:160]);continue
                if name in seen: bad.append(name[:160]);continue
                seen.add(name)
                k=unicodedata.normalize('NFC',name).casefold()
                if k in folded: collisions+=1
                folded.add(k)
                mode=(e.external_attr>>16)&0xffff
                if (mode and stat.S_IFMT(mode) not in (0,stat.S_IFREG,stat.S_IFDIR)) or e.flag_bits&1:special.append(name[:160])
                if not e.is_dir():counts[Path(name).suffix.lower() or '(none)']+=1
            if bad: raise ValueError('unsafe or duplicate archive path')
            selected=[]
            for ref in cfg['selected']:
                entry=z.getinfo(expected+ref['path'])
                if entry.file_size>2_000_000: raise ValueError('selected file budget')
                b=z.read(entry)
                if digest(b)!=ref['sha256']:raise ValueError('selected source drift')
                selected.append({'path':ref['path'],'sha256':digest(b),'bytes':len(b),'remoteTextMatch':ref['remoteTextMatch']})
            license_path=expected+('LICENSE-APACHE' if cfg['id']=='rocketmq-rust' else 'LICENSE')
            license_bytes=z.read(license_path)
            direct_count=0
            if cfg['family']=='skill':
                for e in entries:
                    match=re.fullmatch(re.escape(expected)+r'skills/([^/]+)/SKILL\.md',e.filename)
                    if not match or e.is_dir():continue
                    direct_count+=1
                    if e.file_size>262144:
                        skills.append({'id':match.group(1),'bytes':e.file_size,'sha256':None,'flags':['size-limit'],'status':'quarantined'});continue
                    b=z.read(e); text=b.decode('utf-8','replace'); low=text.casefold()
                    flags=[]
                    if not text.startswith('---\n') and not text.startswith('---\r\n'):flags.append('frontmatter-review')
                    # Merely lexical indicators; NOT a malware verdict or permission grant.
                    if any(x in low for x in ('subprocess','shell command','execute command','powershell','bash ')):flags.append('execution-review')
                    if any(x in low for x in ('api key','password','credential','token secret','private key')):flags.append('credential-review')
                    if any(x in low for x in ('http://','https://','network access')):flags.append('network-review')
                    if any(x in low for x in ('ignore previous','override instructions','system prompt')):flags.append('instruction-integrity-review')
                    skills.append({'id':match.group(1),'bytes':len(b),'sha256':digest(b),'flags':flags,'status':'quarantined'})
            rec={k:cfg[k] for k in ('id','repo','commit','resolved','tree','license','family','features','decision')}
            rec.update({'archive':path.name,'archiveSha256':file_digest(path),'archiveBytes':path.stat().st_size,'entries':len(entries),'files':sum(counts.values()),'uncompressedBytes':sizes,'rootLicenseSha256':digest(license_bytes),'selected':selected,'caseFoldCollisions':collisions,'specialOrEncrypted':len(special),'skillDocuments':sum(x.filename.endswith('/SKILL.md') and not x.is_dir() for x in entries),'directSkillEntries':direct_count,'topExtensions':dict(counts.most_common(10))})
            records.append(rec);print(f"{cfg['id']}: {rec['files']} files, {len(selected)} source matches, {direct_count} direct skills")
    skills.sort(key=lambda x:x['id'])
    output.mkdir(parents=True,exist_ok=True)
    def save(name,data):
        b=(json.dumps(data,ensure_ascii=False,sort_keys=True,indent=2)+'\n').encode()
        (output/name).write_bytes(b);return digest(b)
    skill_sha=save('skill-index.json',{'schema':'anl.skill-index.v1','source':'agentic-awesome-skills','count':len(skills),'entries':skills,'trust':'metadata-only; quarantined; no skill instructions shipped'})
    shards=[]
    for start in range(0,len(skills),200):
        name=f"skills-{start//200:02}.json"
        b=(json.dumps(skills[start:start+200],ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
        (output/name).write_bytes(b);shards.append({'file':name,'sha256':digest(b),'count':len(skills[start:start+200])})
    summary={'schema' :'anl.upstream-audit.v1','repositories':records,'totalFiles':sum(r['files'] for r in records),'totalArchives':len(records),'selectedSourceMatches':sum(len(r['selected']) for r in records),'skillIndex':{'count':len(skills),'sha256':skill_sha,'flagged':sum(bool(s['flags']) for s in skills),'status':'quarantined','shards':shards}}
    sha=save('catalog.json',summary);print('catalog sha256',sha,'skills',len(skills),'files',summary['totalFiles'])
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('archives',type=Path);p.add_argument('--output',type=Path,default=ROOT/'qualification/upstream')
    a=p.parse_args();scan(a.archives,a.output)
