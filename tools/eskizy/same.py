# собранное заново совпало с файлом страницы: python same.py <id> … — .superpowers/eskizy/mesh-<id>.json против eskizy-t8w2k/models/<id>.json
import sys,json
from add import pack,PAGE
bad=0
for i in sys.argv[1:]:
    ok=pack(json.load(open('.superpowers/eskizy/mesh-%s.json'%i)))==json.load(open(PAGE+'models/%s.json'%i));bad+=not ok;print(i,'совпало' if ok else 'РАЗНОЕ')
sys.exit(bool(bad))
