from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from os import chdir

class Site(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()

chdir('preview')
ThreadingHTTPServer(('127.0.0.1',8731), Site).serve_forever()
