"""يحدّث قائمة الملفات والبصمات في sw.js. شغّله بعد أي تعديل وقبل النشر:  py tools/stamp-sw.py"""
import hashlib, json, re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
files = [root / 'index.html', root / 'manifest.webmanifest', *sorted(root.glob('icons/*.png')), *sorted(root.glob('vendor/**/*.js')),
         *[f for f in sorted(root.glob('src/*.js')) if f.name != 'selftest.js'], root / 'voice/index.json', *sorted(root.glob('voice/*.mp3'))]
h = {f.relative_to(root).as_posix(): hashlib.sha256(f.read_bytes()).hexdigest()[:12] for f in files}
v = hashlib.sha256(json.dumps(h).encode()).hexdigest()[:10]
p = root / 'sw.js'; s = p.read_bytes().decode('utf-8')
s = re.sub(r"/\*V\*/.*?/\*END\*/", lambda m: f"/*V*/'{v}'/*END*/", s, flags=re.S)
s = re.sub(r"/\*F\*/.*?/\*END\*/", lambda m: '/*F*/' + json.dumps(h) + '/*END*/', s, flags=re.S)
p.write_bytes(s.encode('utf-8')); print(v, len(h), 'files', sum(f.stat().st_size for f in files) // 1024, 'KB')
