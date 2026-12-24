# Локальный сервер для тестов и просмотра: как python -m http.server 8000, только с длинной очередью соединений.
# У http.server очередь — 5: при параллельных тестах Windows отказывает в соединении (ERR_CONNECTION_REFUSED),
# и часть скриптов страницы не загружается. Запуск из корня репозитория: python tests/serve.py
# Порт — из PORT (по умолчанию 8000).
# Кроме чтения умеет POST /api/save: кладёт разметку мастерской в workshop-m3k8w/markup/<dir>/<name>.<n>.json
# и обновляет index.json каталога. Писать можно только с loopback, со своего Host и Origin (см. allowed()).
import http.server
import json
import os
import re
import socket
import socketserver
import threading
import time

MAX_BODY = 2 * 1024 * 1024
DIRS = ('horse', 'shepherd', 'bonya')
# как в спеке плюс длинное тире: имя Овчарки 7 — «Овчарка 7 — оригинал»
NAME_RE = re.compile(r'[\w .()\-—а-яА-ЯёЁ]{1,120}', re.ASCII)
RESERVED = {'CON', 'PRN', 'AUX', 'NUL', *('COM%d' % i for i in range(1, 10)), *('LPT%d' % i for i in range(1, 10))}
LOOPBACK = ('::1', '127.0.0.1', '::ffff:127.0.0.1')
WRITE_LOCK = threading.Lock()


def allowed(client, host, origin, port):
    """Можно ли принимать запись: клиент с loopback, Host и (если есть) Origin — свои."""
    if client not in LOOPBACK:
        return False
    if host not in ('localhost:%d' % port, '127.0.0.1:%d' % port):
        return False
    if origin is not None and origin not in ('http://localhost:%d' % port, 'http://127.0.0.1:%d' % port):
        return False
    return True


def valid_name(name):
    if not isinstance(name, str) or not NAME_RE.fullmatch(name) or '..' in name:
        return False
    return name.split('.')[0].strip().upper() not in RESERVED


def write_atomic(path, text):
    tmp = '%s.tmp%d-%d' % (path, os.getpid(), threading.get_ident())
    try:
        with open(tmp, 'w', encoding='utf-8', newline='') as f:
            f.write(text)
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)


def read_index(folder):
    try:
        with open(os.path.join(folder, 'index.json'), encoding='utf-8') as f:
            items = json.load(f)
        if isinstance(items, list):
            return items
    except (OSError, ValueError):
        pass
    # нет файла или он битый: пересобираем по каталогу
    items = []
    for f in os.listdir(folder) if os.path.isdir(folder) else []:
        m = re.fullmatch(r'(.*)\.(\d+)\.json', f)
        if m:
            items.append({'n': int(m.group(2)), 'base': '', 'name': m.group(1), 'file': f,
                          'at': int(os.path.getmtime(os.path.join(folder, f)) * 1000)})
    return items


def save_markup(root, req):
    """Возвращает (код, ответ). root — корень проекта, req — разобранное тело."""
    if not isinstance(req, dict):
        return 400, {'err': 'bad body'}
    d, base, name, n, data = (req.get(k) for k in ('dir', 'base', 'name', 'n', 'data'))
    if d not in DIRS:
        return 400, {'err': 'bad dir'}
    if not isinstance(base, str) or len(base) > 120:
        return 400, {'err': 'bad base'}
    if not valid_name(name):
        return 400, {'err': 'bad name'}
    if type(n) is not int or n < 1:
        return 400, {'err': 'bad n'}
    if not isinstance(data, dict):
        return 400, {'err': 'bad data'}
    top = os.path.realpath(os.path.join(root, 'workshop-m3k8w', 'markup'))
    folder = os.path.join(top, d)
    fname = '%s.%d.json' % (name, n)
    path = os.path.join(folder, fname)
    with WRITE_LOCK:
        os.makedirs(folder, exist_ok=True)
        # имя уже проверено, но каталог мог оказаться ссылкой наружу
        if os.path.dirname(os.path.realpath(path)) != os.path.join(top, d):
            return 400, {'err': 'bad path'}
        if os.path.exists(path):
            return 409, {'err': 'exists'}
        items = [i for i in read_index(folder) if isinstance(i, dict) and i.get('file') != fname]
        items.append({'n': n, 'base': base, 'name': name, 'file': fname, 'at': int(time.time() * 1000)})
        items.sort(key=lambda i: (i.get('n', 0), str(i.get('file'))))
        write_atomic(path, json.dumps(data, ensure_ascii=False))
        write_atomic(os.path.join(folder, 'index.json'), json.dumps(items, ensure_ascii=False, indent=1))
    return 200, {'file': 'markup/%s/%s' % (d, fname), 'n': n}


class Handler(http.server.SimpleHTTPRequestHandler):
    def reply(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Connection', 'close')
        self.end_headers()
        self.wfile.write(body)
        self.close_connection = True

    def do_POST(self):
        if self.path.split('?')[0] != '/api/save':
            return self.reply(404, {'err': 'not found'})
        if not allowed(self.client_address[0], self.headers.get('Host'), self.headers.get('Origin'), self.server.server_port):
            return self.reply(403, {'err': 'forbidden'})
        try:
            length = int(self.headers.get('Content-Length', ''))
        except ValueError:
            return self.reply(400, {'err': 'no length'})
        if length < 0:
            return self.reply(400, {'err': 'no length'})
        if length > MAX_BODY:
            left = min(length, 8 * MAX_BODY)  # вычитываем тело, чтобы клиент увидел ответ, а не обрыв
            while left > 0:
                chunk = self.rfile.read(min(65536, left))
                if not chunk:
                    break
                left -= len(chunk)
            return self.reply(413, {'err': 'too large'})
        if self.headers.get_content_type() != 'application/json':
            return self.reply(400, {'err': 'not json'})
        raw = self.rfile.read(length)
        try:
            req = json.loads(raw.decode('utf-8'))
        except ValueError:
            return self.reply(400, {'err': 'not json'})
        try:
            code, obj = save_markup(self.directory, req)
        except Exception:
            code, obj = 500, {'err': 'write failed'}
        self.reply(code, obj)


class Server(http.server.ThreadingHTTPServer):
    address_family = socket.AF_INET6
    request_queue_size = 128

    def server_bind(self):
        # и IPv6, и IPv4: браузер ходит на localhost то через ::1, то через 127.0.0.1
        self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
        # HTTPServer.server_bind зовёт getfqdn, на этой машине это секунды; имя серверу не нужно
        socketserver.TCPServer.server_bind(self)
        self.server_name, self.server_port = 'localhost', self.socket.getsockname()[1]


if __name__ == '__main__':
    port = int(os.environ.get('PORT', '8000'))
    print('http://localhost:%d/' % port, flush=True)
    Server(('::', port), lambda *a, **k: Handler(*a, directory=os.getcwd(), **k)).serve_forever()
