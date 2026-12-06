#!/usr/bin/env python3
"""Generate src/gfxdata.js from the original Digger Java sources.

The sprites, font glyphs and the title-screen RLE data are lifted verbatim from
vendor/cgagrafx.java and vendor/alpha.java so that the port is pixel-exact
without any hand transcription.

Usage:  python tools/extract_data.py
"""
import re, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JAVA = os.path.join(ROOT, 'vendor')
OUT = os.path.join(ROOT, 'src', 'gfxdata.js')

INT_RE = re.compile(r'[-+]?(?:0x[0-9a-fA-F]+|\d+)', re.IGNORECASE)

def read(path):
    with open(path, 'r', encoding='utf-8', errors='replace') as f:
        return f.read()

def parse_int_literal(tok):
    tok = tok.strip()
    if tok.lower().startswith('0x'):
        return int(tok, 16)
    return int(tok)

def parse_short_array(text):
    """Parse a `static short name[] = { ... };` and return list of ints."""
    toks = INT_RE.findall(text)
    return [parse_int_literal(t) for t in toks]

def parse_byte_array(text):
    """Parse `byte emfield[]={0,0,...}` -> list of ints."""
    toks = INT_RE.findall(text)
    return [parse_int_literal(t) for t in toks]

def parse_float_array3(text):
    """Parse byte[][][]-like pal arrays -> list of lists of 4 ints."""
    # each entry: { 0, (byte)0x00, (byte)0xAA, (byte)0xAA }
    entries = re.findall(r'\{\s*((?:\(byte\))?0x[0-9a-fA-F]+\s*,\s*){3}(?:\(byte\))?0x[0-9a-fA-F]+\s*\}', text)
    out = []
    for e in entries:
        toks = INT_RE.findall(e)
        out.append([parse_int_literal(t) for t in toks])
    return out

def main():
    cga = read(os.path.join(JAVA, 'cgagrafx.java'))
    alpha = read(os.path.join(JAVA, 'alpha.java'))

    # ---- cgagrafx: every `static short NAME[]={...};` in source order ----
    declarations = re.findall(
        r'static\s+short\s+(\w+)\s*\[\s*\]\s*=\s*(\{.*?\});',
        cga, flags=re.DOTALL)

    # Build mapping name -> array (order preserved by first occurrence).
    arrays = {}
    for name, body in declarations:
        if name in arrays:
            continue
        arrays[name] = parse_short_array(body)

    # cgatable references names in order.
    table_body = re.search(r'static\s+short\[\]\s+cgatable\s*\[\s*\]\s*=\s*(\{.*?\});', cga, flags=re.DOTALL)
    if not table_body:
        print('ERROR: cgatable not found'); sys.exit(1)
    refs = re.findall(r'\b(\w+)\b', table_body.group(1).replace('/*',' ').replace('*/',' '))
    cgatable_names = [r for r in refs if r in arrays]

    cgatitledat = arrays.get('cgatitledat', [])

    # ---- alpha ----
    letters = ['A','B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z']
    digits = [str(i) for i in range(10)]
    alpha_arrays = {}
    for m in re.finditer(r'static\s+short\s+(\w+)\s*\[\s*\]\s*=\s*(\{.*?\});', alpha, flags=re.DOTALL):
        name, body = m.group(1), m.group(2)
        if name not in alpha_arrays:
            alpha_arrays[name] = parse_short_array(body)

    # ascii2cga references
    ascii_body = re.search(r'static\s+short\[\]\s+ascii2cga\s*\[\s*\]\s*=\s*(\{.*?\});', alpha, flags=re.DOTALL).group(1)
    ascii_refs = re.findall(r'\b(\w+)\b', ascii_body.replace('/*',' ').replace('*/',' '))
    ascii2cga_names = [r for r in ascii_refs if r in alpha_arrays or r == 'null']
    # ascii2cga has 0x5f = 95 entries (ch 32..126 mapped to ch-32 index)

    textoffdat = parse_short_array(
        re.search(r'static\s+int\s+textoffdat\s*\[\s*\]\s*=\s*(\{.*?\});', alpha, flags=re.DOTALL).group(1))

    # ---- emit JS ----
    def js_arr(name, vals, indent=''):
        if not vals:
            return f'{indent}const {name} = [];'
        # group by 12 per line for readability
        lines = []
        for i in range(0, len(vals), 12):
            chunk = vals[i:i+12]
            lines.append('  ' + ', '.join(str(v) for v in chunk))
        body = ',\n'.join(lines)
        return f'{indent}const {name} = [\n{body}\n{indent}];'

    out = []
    out.append('// AUTO-GENERATED from Digger Java sources by extract_data.py — do not hand-edit.')
    out.append("// Contains raw 2-bit-packed CGA sprite/mask data and font/title data.")
    out.append('')

    # Emit every cga array that cgatable references (definitions) FIRST so that
    # the cgatable literal below can reference them (avoids TDZ with const).
    out.append('// CGA table array definitions')
    seen_defs = set()
    for n in cgatable_names:
        if n in seen_defs:
            continue
        seen_defs.add(n)
        out.append(js_arr(n, arrays.get(n, [])))
    out.append('')

    # cgatable as array of array-references (flat: [spr0,mask0, spr1,mask1, ...])
    out.append('// CGA sprite/mask table (flat: [spr0,mask0, spr1,mask1, ...])')
    ref_names = ',\n'.join(f'  {n}' for n in cgatable_names)
    out.append(f'const cgatable = [\n{ref_names}\n];')
    out.append('')

    out.append(js_arr('cgatitledat', cgatitledat))
    out.append('')

    # alpha arrays (individual letters and digits)
    out.append('// Font glyphs (2-bit packed, 12x12 in 3 short rows x 12)')
    for let in letters + digits:
        # uppercase letters upper, lowercase map to same; digits
        key_lower = 'cgalet' + let
        key = 'cgalet' + let if let in ['A','B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z'] else 'cganum' + let
        vals = alpha_arrays.get(key, [])
        out.append(js_arr('_' + key, vals))
    # symbols
    for sym in ['cgasymdot','cgasymline','cgasymspace']:
        out.append(js_arr('_' + sym, alpha_arrays.get(sym, [])))
    out.append('')

    # ascii2cga as names mapping
    out.append('// ascii2cga: index = char - 32')
    ref_names2 = ',\n'.join(f'  {("_" + n) if n != "null" else "null"}' for n in ascii2cga_names)
    out.append(f'const ascii2cga = [\n{ref_names2}\n];')
    out.append('')

    out.append(js_arr('textoffdat', textoffdat))
    out.append('')

    # Exports
    out.append('export { cgatable, cgatitledat, ascii2cga, textoffdat };')
    out.append('')

    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('\n'.join(out))

    print(f'cgatable entries: {len(cgatable_names)}')
    print(f'cgatitledat entries: {len(cgatitledat)}')
    print(f'ascii2cga entries: {len(ascii2cga_names)}')
    print(f'textoffdat entries: {len(textoffdat)}')
    print('wrote src/gfxdata.js')

if __name__ == '__main__':
    main()
