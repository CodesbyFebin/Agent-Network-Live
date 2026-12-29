from pathlib import Path
import json,csv,base64
root=Path(__file__).resolve().parent
upload=root.parent/'upload'
p=upload/'AgentNetwork-Live-G4-Cumulative-Function-Inventory.csv'
data=p.read_text() if not (root/'reference.json').exists() else json.loads((root/'reference.json').read_text())['csv']
inventory=list(csv.reader(data.splitlines()))[1:]
audit=Path('/mnt/data/AgentNetwork-Live-Fourth-Generation-Master-Audit.md').read_text() if not (root/'reference.json').exists() else json.loads((root/'reference.json').read_text())['audit']
ref={'count':len(inventory),'inventory':inventory,'csv':data,'audit':audit,'roadmap':'RC1 Build and migration\nRC2 Auth / tenancy\nRC3 Rust policy\nRC4 Actual MCP and artifact verification\nRC5 Durable admission & leases\nRC6 Isolated worker\nRC7 Signed, externally pinned evidence\nRC8 Real orchestration and CI\nRC9 Real Git and workspace\nRC10 Replay capture and safe re-execution\nRC11 Browser/accessibility\nRC12 Production qualification'}
if (root/'reference.json').exists(): ref.update({k:v for k,v in json.loads((root/'reference.json').read_text()).items() if k not in ref})
vendor=root.parent/'federation'/'vendor'
ref['federation']={'schemas':{'lad':json.loads((vendor/'lad/spec/schemas/discovery-response.json').read_text()),'agentizable':json.loads((vendor/'agentizable/schemas/discovery-manifest.v2.json').read_text())},'sources':json.loads((root.parent/'federation/sources.json').read_text())}
(root/'reference.json').write_text(json.dumps(ref,ensure_ascii=False,separators=(',',':')))
html=(root/'shell.html').read_text().replace('/*STYLE*/',(root/'style.css').read_text().replace('/*HERO*/','data:image/webp;base64,'+base64.b64encode((root/'hero.webp').read_bytes()).decode()).replace('/*BOOT_HERO*/','data:image/webp;base64,'+base64.b64encode((root/'boot-hero.webp').read_bytes()).decode())).replace('/*REFERENCE*/',json.dumps(ref,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')).replace('/*SCRIPT*/','\n'.join((root/f).read_text() for f in ['sha.js','core.js','ui.js','aev.js','g6.js','g7.js','g8.js','boot.js','g9.js','g10.js','../federation/core.js','g11.js']).replace('</script','<\\/script'))
import sys
out=Path(sys.argv[1]) if len(sys.argv)>1 else root/'AgentNetwork-Live-Ultimate-7.0-MAX-Standalone.html'
out.write_text(html)
print(out,len(html.encode()),'bytes')
