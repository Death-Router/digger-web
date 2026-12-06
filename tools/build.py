#!/usr/bin/env python3
"""Bundle the Digger web port into a single self-contained static build.

Reads the ES modules from src/, strips their import/export statements (the game
is small enough that plain concatenation in dependency order is all we need),
injects the result into tools/index.template.html and writes:

    dist/index.html      the whole game: markup, CSS, JS, sprites, music

The output has no external requests at all, so it can be dropped on any static
web server (or even opened straight from disk).

Usage:  python tools/build.py
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src')
DIST = os.path.join(ROOT, 'dist')
TEMPLATE = os.path.join(ROOT, 'tools', 'index.template.html')
OUTPUT = os.path.join(DIST, 'index.html')

# Dependency order. Data first, then the engine, then gameplay, then the boot
# driver which instantiates everything and starts the requestAnimationFrame loop.
MODULE_ORDER = [
    'gfxdata.js',    # sprite/font/title data
    'melodies.js',   # original tunes
    'RendererHD.js', # Full HD 1920x1080 32-bit RGBA renderer
    'Pc.js',         # framebuffer + palettes + HD layer state
    'Sprite.js',
    'Drawing.js',
    'Input.js',
    'Music.js',      # Web Audio sequencer
    'Sound.js',      # SFX + music bus
    'Bags.js',
    'Monster.js',
    'Scores.js',
    'Main.js',
    'Digger.js',     # game state machine
    'driver.js',     # DOM wiring, UI, main loop
]

# Statements our bundler can simply drop because the binding is already in
# scope after concatenation, or because nothing else needs the export list.
EXPORT_LIST_RE = re.compile(r'^export\s*\{[^}]*\}\s*;?\s*$')


def read_module(name):
    path = os.path.join(SRC, name)
    with open(path, 'r', encoding='utf-8') as f:
        return f.read()


def strip_module(src):
    """Inline a module body: drop imports, unwrap `export` declarations."""
    out = []
    for line in src.split('\n'):
        stripped = line.strip()
        if stripped.startswith('import '):
            # All bindings are provided by concatenation order.
            continue
        if EXPORT_LIST_RE.match(stripped):
            # `export { a, b as c };` — the declarations already exist in scope.
            continue
        if stripped.startswith('export '):
            rest = stripped[len('export '):]
            if rest.startswith(('class ', 'const ', 'let ', 'var ', 'function ')):
                # Keep the declaration itself, minus the `export` keyword.
                indent = line[:len(line) - len(line.lstrip())]
                out.append(indent + rest)
                continue
            # `export default ...` and anything unexpected: keep the payload.
            out.append(rest)
            continue
        out.append(line)
    return '\n'.join(out)


def build():
    missing = [m for m in MODULE_ORDER if not os.path.isfile(os.path.join(SRC, m))]
    if missing:
        sys.exit('missing source modules: ' + ', '.join(missing))

    bundle = '\n\n'.join(
        '// ===== %s =====\n%s' % (m, strip_module(read_module(m)).strip())
        for m in MODULE_ORDER
    )

    with open(TEMPLATE, 'r', encoding='utf-8') as f:
        html = f.read()

    marker = re.search(r'<script type="module">.*?</script>', html, flags=re.DOTALL)
    if not marker:
        sys.exit('template has no <script type="module"> block to fill')

    script = '<script type="module">\n' + bundle + '\n</script>'
    html = html[:marker.start()] + script + html[marker.end():]

    os.makedirs(DIST, exist_ok=True)
    with open(OUTPUT, 'w', encoding='utf-8', newline='\n') as f:
        f.write(html)

    size_kb = len(html.encode('utf-8')) / 1024
    print('wrote %s (%.1f KiB, %d modules)' % (
        os.path.relpath(OUTPUT, ROOT), size_kb, len(MODULE_ORDER)))


if __name__ == '__main__':
    build()
