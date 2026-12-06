"""Generate src/melodies.js from vendor/Sound.java.

The three tunes of the original 1983 game were commented out in the Java port
but are still present in the source, so they are recovered verbatim:

    backgjingle  "Popcorn" (Gershon Kingsley)          - gameplay background
    bonusjingle  "William Tell" finale (Rossini)       - bonus mode
    dirge        "Funeral March" (Chopin)              - after the digger dies

Usage:  python tools/extract_music.py
"""
import re, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JAVA = os.path.join(ROOT, 'vendor', 'Sound.java')
OUT = os.path.join(ROOT, 'src', 'melodies.js')

with open(JAVA, 'r', encoding='utf-8', errors='replace') as f:
    text = f.read()

INT_RE = re.compile(r'0x[0-9a-fA-F]+|\d+')
PC_TIMER = 1193180.0

REST = 0x7d00
END = 0x7d64

def parse_vals(name):
    m = re.search(r'\b' + name + r'\s*\[\s*\]\s*=\s*\{(.*?)\};', text, flags=re.DOTALL)
    if not m:
        raise SystemExit('array %s not found' % name)
    body = m.group(1)
    body = re.sub(r'/\*.*?\*/', ' ', body, flags=re.DOTALL)  # strip /* */
    body = re.sub(r'//.*', ' ', body)                        # strip // and [N]
    toks = INT_RE.findall(body)
    return [int(t, 16) if t.lower().startswith('0x') else int(t) for t in toks]

def to_notes(name):
    """Return list of (frequency_hz, duration_units).

    The arrays are (divisor, duration) pairs optionally terminated by a lone
    0x7d64 end marker, so we walk pairs and stop as soon as a divisor token
    equals the end marker.
    """
    vals = parse_vals(name)
    notes = []
    i = 0
    while i + 1 < len(vals):
        div, dur = vals[i], vals[i + 1]
        if div == END:
            break
        i += 2
        if div == REST:
            notes.append((0.0, dur))
        else:
            notes.append((round(PC_TIMER / div, 2), dur))
    return notes

def fmt(notes):
    lines = []
    for i in range(0, len(notes), 6):
        chunk = notes[i:i + 6]
        lines.append('  ' + ', '.join('[%.2f,%d]' % (f, d) for f, d in chunk))
    return '[\n' + ',\n'.join(lines) + '\n]'

bonus = to_notes('bonusjingle')
backg = to_notes('backgjingle')
dirge = to_notes('dirge')

out = []
out.append('// AUTO-GENERATED from Sound.java by extract_music.py — do not edit.')
out.append('//')
out.append('// Original Digger melodies, as [frequency_hz, duration_units] pairs.')
out.append('// frequency 0 = rest. One duration unit = 60 ms (see Sound.js).')
out.append('//')
out.append('//   backgjingle  "Popcorn" (Gershon Kingsley)          - gameplay BGM')
out.append('//   bonusjingle  "William Tell" finale (Rossini)       - bonus mode')
out.append('//   dirge        "Funeral March" (Chopin)              - on death')
out.append('')
out.append('const bonusjingle = ' + fmt(bonus) + ';')
out.append('')
out.append('const backgjingle = ' + fmt(backg) + ';')
out.append('')
out.append('const dirge = ' + fmt(dirge) + ';')
out.append('')
out.append('export { bonusjingle, backgjingle, dirge };')
out.append('')

with open(OUT, 'w', encoding='utf-8') as f:
    f.write('\n'.join(out))

def summary(name, notes):
    played = [n for n in notes if n[0] > 0]
    rests = [n for n in notes if n[0] == 0]
    total = sum(d for _, d in notes)
    freqs = sorted(set(round(f, 1) for f, _ in played))
    print('%-12s notes=%-4d rests=%-3d total_units=%-4d dur=%5.2fs  freq_range=%.1f..%.1f Hz'
          % (name, len(played), len(rests), total, total * 0.060, freqs[0], freqs[-1]))

summary('bonusjingle', bonus)
summary('backgjingle', backg)
summary('dirge', dirge)
print('wrote src/melodies.js')
