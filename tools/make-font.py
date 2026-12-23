"""Builds fonts/laststraw.ttf from the pixel grids below.  python3 tools/make-font.py
Each glyph is rows of hex, top to bottom: 5 bits per row, left pixel = 16.
Rows 1-7 are capital height; rows 8-9 hang below the line. No libraries needed."""
import os, struct

G = {}
def add(s):
    for line in s.strip().split('\n'):
        ch, *rows = line.split()
        G[ch] = [int(r, 16) for r in rows]
add('''
A 0E 11 11 1F 11 11 11
B 1E 11 11 1E 11 11 1E
C 0E 11 10 10 10 11 0E
D 1E 11 11 11 11 11 1E
E 1F 10 10 1E 10 10 1F
F 1F 10 10 1E 10 10 10
G 0E 11 10 17 11 11 0E
H 11 11 11 1F 11 11 11
I 1C 08 08 08 08 08 1C
J 07 02 02 02 02 12 0C
K 11 12 14 18 14 12 11
L 10 10 10 10 10 10 1F
M 11 1B 15 15 11 11 11
N 11 19 15 13 11 11 11
O 0E 11 11 11 11 11 0E
P 1E 11 11 1E 10 10 10
Q 0E 11 11 11 15 12 0D
R 1E 11 11 1E 14 12 11
S 0F 10 10 0E 01 01 1E
T 1F 04 04 04 04 04 04
U 11 11 11 11 11 11 0E
V 11 11 11 11 11 0A 04
W 11 11 11 15 15 1B 11
X 11 11 0A 04 0A 11 11
Y 11 11 0A 04 04 04 04
Z 1F 01 02 04 08 10 1F
a 00 00 0E 01 0F 11 0F
b 10 10 1E 11 11 11 1E
c 00 00 0E 11 10 11 0E
d 01 01 0F 11 11 11 0F
e 00 00 0E 11 1F 10 0E
f 0C 10 1C 10 10 10 10
g 00 00 0F 11 11 11 0F 01 0E
h 10 10 1E 11 11 11 11
i 10 00 10 10 10 10 10
j 04 00 04 04 04 04 04 14 08
k 10 10 12 14 18 14 12
l 10 10 10 10 10 10 08
m 00 00 1A 15 15 15 15
n 00 00 1E 11 11 11 11
o 00 00 0E 11 11 11 0E
p 00 00 1E 11 11 11 1E 10 10
q 00 00 0F 11 11 11 0F 01 01
r 00 00 16 18 10 10 10
s 00 00 0F 10 0E 01 1E
t 10 10 1C 10 10 10 0C
u 00 00 11 11 11 11 0F
v 00 00 11 11 11 0A 04
w 00 00 11 11 15 15 0A
x 00 00 11 0A 04 0A 11
y 00 00 11 11 11 11 0F 01 0E
z 00 00 1F 02 04 08 1F
0 0E 11 11 11 11 11 0E
1 04 0C 04 04 04 04 0E
2 0E 11 01 06 08 10 1F
3 0E 11 01 06 01 11 0E
4 02 06 0A 12 1F 02 02
5 1F 10 1E 01 01 11 0E
6 06 08 10 1E 11 11 0E
7 1F 01 02 04 04 04 04
8 0E 11 11 0E 11 11 0E
9 0E 11 11 0F 01 02 0C
. 00 00 00 00 00 18 18
, 00 00 00 00 00 18 18 08 10
! 18 18 18 18 00 18 18
? 0E 11 01 02 04 00 04
' 10 10
’ 10 10
" 14 14
: 00 18 18 00 18 18 00
; 00 18 18 00 18 18 08 10
- 00 00 00 1C
– 00 00 00 1E
— 00 00 00 1F
+ 00 04 04 1F 04 04
= 00 00 1E 00 1E
/ 01 01 02 04 08 10 10
\\ 10 10 08 04 02 01 01
# 0A 0A 1F 0A 1F 0A 0A
( 08 10 10 10 10 10 08
) 10 08 08 08 08 08 10
[ 18 10 10 10 10 10 18
] 18 08 08 08 08 08 18
< 04 08 10 08 04
> 10 08 04 08 10
% 18 19 02 04 08 13 03
& 0C 12 14 08 15 12 0D
* 00 15 0E 1F 0E 15
_ 00 00 00 00 00 00 00 1F
| 10 10 10 10 10 10 10
~ 00 00 00 0D 16
@ 0E 11 17 15 17 10 0E
$ 04 0F 14 0E 05 1E 04
· 00 00 00 18 18
… 00 00 00 00 00 00 15
▶ 10 18 1C 1E 1C 18 10
✓ 00 01 03 16 1C 08
✗ 00 11 0A 04 0A 11
♪ 04 06 05 04 1C 1C 18
''')
U = 100                      # font units per pixel; 10 pixels per em

def contours(rows):
    cells = {(x, 6 - y) for y, r in enumerate(rows) for x in range(5) if r >> (4 - x) & 1}
    left = min((x for x, _ in cells), default=0)
    cells = {(x - left, y) for x, y in cells}
    edges = {}
    for x, y in cells:       # clockwise edges, skipping those shared with a neighbour
        for (nx, ny), a, b in (((x-1, y), (x, y), (x, y+1)), ((x, y+1), (x, y+1), (x+1, y+1)),
                               ((x+1, y), (x+1, y+1), (x+1, y)), ((x, y-1), (x+1, y), (x, y))):
            if (nx, ny) not in cells: edges.setdefault(a, []).append(b)
    out = []
    while edges:
        start = at = next(iter(edges)); loop = []
        while True:
            loop.append(at)
            nxt = edges[at].pop()
            if not edges[at]: del edges[at]
            at = nxt
            if at == start: break
        n = len(loop)
        out.append([p for i, p in enumerate(loop)
                    if not (loop[i-1][0] == p[0] == loop[(i+1) % n][0] or loop[i-1][1] == p[1] == loop[(i+1) % n][1])])
    return out, max((x for x, _ in cells), default=-1) + 1

def glyf(cs):
    if not cs: return b''
    pts = [(x * U, y * U) for c in cs for x, y in c]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    d = struct.pack('>5h', len(cs), min(xs), min(ys), max(xs), max(ys))
    end = -1
    for c in cs: end += len(c); d += struct.pack('>H', end)
    d += struct.pack('>H', 0) + b'\x01' * len(pts)
    for axis in (0, 1):
        prev = 0
        for p in pts: d += struct.pack('>h', p[axis] - prev); prev = p[axis]
    return d + b'\0' * (-len(d) % 4)

chars = sorted(G, key=ord)
data, adv = [glyf([[(0, 0), (0, 7), (4, 7), (4, 0)]]), b''], [5, 3]   # .notdef, space
npts = [4, 0]; ncon = [1, 0]; lsb = [0, 0]
for ch in chars:
    cs, w = contours(G[ch])
    if ch.isdigit():         # digits share a width so scores don't jiggle
        pad = (5 - w) // 2
        cs = [[(x + pad, y) for x, y in c] for c in cs]; w = 5; lsb.append(pad * U)
    else: lsb.append(0)
    data.append(glyf(cs)); adv.append(w + 1); npts.append(sum(map(len, cs))); ncon.append(len(cs))
n = len(data)
loca = [0]
for d in data: loca.append(loca[-1] + len(d))
codes = [(32, 1)] + [(ord(c), i + 2) for i, c in enumerate(chars)] + [(160, 1)]
codes.sort(); segs = codes + [(0xFFFF, 0)]
sc = len(segs); e = 1
while e * 2 <= sc: e *= 2
sub = struct.pack('>HHHHHHH', 4, 16 + 8 * sc, 0, sc * 2, e * 2, e.bit_length() - 1, sc * 2 - e * 2)
sub += b''.join(struct.pack('>H', c) for c, _ in segs) + b'\0\0' + b''.join(struct.pack('>H', c) for c, _ in segs)
sub += b''.join(struct.pack('>H', (g - c) & 0xFFFF) for c, g in segs) + b'\0\0' * sc
cmap = struct.pack('>HHHHIHHI', 0, 2, 0, 3, 20, 3, 1, 20) + sub
names = {1: 'Last Straw', 2: 'Regular', 3: 'Last Straw Pixel 1', 4: 'Last Straw', 5: 'Version 1.0', 6: 'LastStraw-Regular'}
recs = strs = b''
for i, s in names.items():
    b = s.encode('utf-16-be'); recs += struct.pack('>6H', 3, 1, 0x409, i, len(b), len(strs)); strs += b
ASC, DESC = 900, -300
T = {
 'OS/2': struct.pack('>HhHHHhhhhhhhhhhh10sIIII4sHHHhhhHHIIhhHHH', 4, 550, 400, 5, 0, 650, 600, 0, 75, 650, 600, 0, 350, 100, 300, 0,
         b'\0' * 10, 1, 0, 0, 0, b'LSTR', 0x40, 32, 0x2717, ASC, DESC, 0, ASC, -DESC, 1, 0, 500, 700, 0, 32, 1),
 'cmap': cmap, 'glyf': b''.join(data),
 'head': struct.pack('>IIIIHHQQhhhhHHhhh', 0x10000, 0x10000, 0, 0x5F0F3CF5, 3, 1000, 0, 0, 0, -200, 500, 700, 0, 8, 2, 1, 0),
 'hhea': struct.pack('>IhhhHhhhhhh4hhH', 0x10000, ASC, DESC, 0, 600, 0, 0, 500, 1, 0, 0, 0, 0, 0, 0, 0, n),
 'hmtx': b''.join(struct.pack('>Hh', a * U, l) for a, l in zip(adv, lsb)),
 'loca': b''.join(struct.pack('>I', x) for x in loca),
 'maxp': struct.pack('>IHHHHHHHHHHHHHH', 0x10000, n, max(npts), max(ncon), 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0),
 'name': struct.pack('>HHH', 0, len(names), 6 + 12 * len(names)) + recs + strs,
 'post': struct.pack('>IIhhIIIII', 0x30000, 0, -100, 100, 0, 0, 0, 0, 0),
}
def total(b):
    b += b'\0' * (-len(b) % 4)
    return sum(struct.unpack(f'>{len(b) // 4}I', b)) & 0xFFFFFFFF
k = len(T); e = 1
while e * 2 <= k: e *= 2
head = struct.pack('>IHHHH', 0x10000, k, e * 16, e.bit_length() - 1, k * 16 - e * 16)
off = 12 + 16 * k; body = b''; spot = 0
for tag in sorted(T):
    b = T[tag]
    if tag == 'head': spot = off + 8
    head += tag.encode() + struct.pack('>III', total(b), off, len(b))
    b += b'\0' * (-len(b) % 4); body += b; off += len(b)
font = bytearray(head + body)
struct.pack_into('>I', font, spot, (0xB1B0AFBA - total(bytes(font))) & 0xFFFFFFFF)
path = os.path.join(os.path.dirname(__file__), '..', 'fonts', 'laststraw.ttf')
open(path, 'wb').write(font)
print(f'{n} glyphs, {len(font)} bytes')
