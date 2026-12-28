"""Build the offline Shenlong viewer, including its scan, timing atlas and narration."""
from pathlib import Path
import subprocess,os,base64
os.chdir(Path(__file__).resolve().parent)
subprocess.run(['node','node_modules/esbuild/bin/esbuild','src/main.js','--bundle','--minify','--target=es2022','--outfile=assets/stage.js'],check=True)
read=lambda p:Path(p).read_text(encoding='utf8')
s=read('index.html').replace('<link rel="stylesheet" href="./src/stage.css">','<style>'+read('src/stage.css')+'</style>')
s=s.replace('<script defer src="./assets/stage.js"></script>','<script>'+read('assets/stage.js')+'</script>')
for key,mime in [('title.png','image/png'),('shenlong.jpg','image/jpeg'),('paper.webp','image/webp'),('reveal.png','image/png'),('voice.mp3','audio/mpeg'),('music.mp3','audio/mpeg')]:
    path='./assets/'+key
    assert s.count(path)==1,path
    s=s.replace(path,'data:'+mime+';base64,'+base64.b64encode(Path(path).read_bytes()).decode())
s=s.replace('</html>','<!-- '+read('assets/THREE-LICENSE.txt').replace('--','—')+' -->\n</html>')
Path('兰亭集序.html').write_text(s,encoding='utf8')
