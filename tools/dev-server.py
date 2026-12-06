#!/usr/bin/env python3
"""Tiny static server for developing the game from the ES modules in src/.

ES modules cannot be loaded over file://, so this serves the repository root
and redirects `/` to the unbundled development page.

Usage:  python tools/dev-server.py [port]
"""
import http.server
import os
import socketserver
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000

MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
}


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def guess_type(self, path):
        ext = os.path.splitext(path)[1].lower()
        return MIME.get(ext, super().guess_type(path))

    def do_GET(self):
        # The dev page lives next to the modules in src/.
        if self.path in ('/', '/index.html'):
            self.path = '/src/index.dev.html'
        return super().do_GET()

    def end_headers(self):
        # Never cache while developing.
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


if __name__ == '__main__':
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('', PORT), Handler) as httpd:
        print('serving %s on http://localhost:%d/' % (ROOT, PORT))
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print('\nstopped')
