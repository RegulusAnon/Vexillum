"""Build the offline HTML and optionally repackage an edited JSON catalog."""
import base64,gzip,json,pathlib,sys
root=pathlib.Path(__file__).resolve().parent.parent
catalog=root/'catalog.js'
if '--unpack' in sys.argv:
 data=gzip.decompress(base64.b64decode(catalog.read_text().split("'")[1]))
 (root/'catalog.json').write_bytes(data)
 sys.exit()
if '--pack' in sys.argv:
 raw=(root/'catalog.json').read_bytes()
 assert 'items' in json.loads(raw)
 data=base64.b64encode(gzip.compress(raw,compresslevel=9,mtime=0)).decode()
 catalog.write_text("// Offline flag data. See windows/pack.py to edit.\nconst flagDB=JSON.parse(new TextDecoder().decode(fflate.gunzipSync(Uint8Array.from(atob('"+data+"'),v=>v.charCodeAt(0)))));\n",encoding='utf8')
def read(name):
 return (root/name).read_text(encoding='utf8')
s=read('index.html').replace('<link rel="stylesheet" href="style.css" />','<style>'+read('style.css')+'</style>')
for name in ['vendor/fflate.js','catalog.js','translations.js','locale.js','flags.js','parts.js','symbols.js','studio.js','export.js','tools.js']:
 code=read(name)
 assert '</script' not in code.lower()
 s=s.replace(f'<script src="{name}"></script>','<script>'+code+'</script>')
assert '<script src=' not in s
(root/'windows'/'Vexillum.html').write_bytes(s.encode('utf8'))
