import subprocess, sys, zlib, base64, re, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
EB = '/tmp/eb/node_modules/.bin/esbuild'
game = ''.join(open('src/' + f).read() + '\n' for f in ['p1_city.js', 'p2_vehicles.js', 'p3_world.js', 'p4_game.js'])
names = sorted(set(re.findall(r'THREE\.([A-Za-z0-9_]+)', game)))
entry = 'import {' + ','.join(names) + "} from 'three';\nconst THREE = {" + ','.join(names) + '};\n' + game
open('/tmp/eb/entry.js', 'w').write(entry)
r = subprocess.run([EB, '/tmp/eb/entry.js', '--bundle', '--minify', '--format=iife', '--target=es2019', '--legal-comments=none', '--outfile=/tmp/eb/out.js'], capture_output=True, text=True, cwd='/tmp/eb')
if r.returncode: print(r.stderr); sys.exit(1)
js = open('/tmp/eb/out.js').read()
# loader: LZMA-JS decoder (pure JS, ~7 KB)
import lzma
dec = open('/tmp/eb/node_modules/lzma/src/lzma-d-min.js').read().strip()
raw = js.encode('utf-8')
comp = lzma.compress(raw, format=lzma.FORMAT_ALONE, preset=9 | lzma.PRESET_EXTREME)
b64 = base64.encodebytes(comp).decode()
loader = (dec + '\n;(function(){function fail(e){var p=document.getElementById("play");if(p)p.textContent="Load nahi hua \\uD83D\\uDE22";var er=document.getElementById("err");if(er){er.classList.remove("hidden");er.textContent="Load error: "+e;}}'
  'var go=function(){try{'
  'var b=atob(document.getElementById("gz").textContent.replace(/\\s+/g,"")),n=b.length,u=new Array(n);for(var i=0;i<n;i++){var c=b.charCodeAt(i);u[i]=c>127?c-256:c;}'
  'window.LZMA.decompress(u,function(r,e){try{if(e)throw e;var s=typeof r==="string"?r:new TextDecoder("utf-8").decode(new Uint8Array(r));'
  'var sc=document.createElement("script");sc.textContent=s;document.body.appendChild(sc);}catch(x){fail(x);}});'
  '}catch(e){fail(e);}};'
  'requestAnimationFrame(function(){setTimeout(go,30);});})();')
shell = open('src/shell.html').read()
assert '<script>/*THREE*/</script>' in shell and '<script>/*GAME*/</script>' in shell
out = shell.replace('<script>/*THREE*/</script>', '<script type="text/plain" id="gz">' + b64 + '</script>', 1)
out = out.replace('<script>/*GAME*/</script>', '<script>' + loader + '</script>', 1)
open('index.html', 'w').write(out)
# syntax check of the bundle
open('/tmp/game_check.js', 'w').write(js)
r = subprocess.run(['node', '--check', '/tmp/game_check.js'], capture_output=True, text=True)
if r.returncode: print(r.stderr); sys.exit(1)
print('ok bundle', len(raw), 'compressed', len(comp), 'html', len(out.encode()))
