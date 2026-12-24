"""Build BlockShire Pixel with Python 3 and fontTools. Generate the sandbox stylesheet and the toolbox webfont."""
from base64 import b64encode
from io import BytesIO
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

HERE = Path(__file__).resolve().parent
FAMILY = 'BlockShire Pixel'
POSTSCRIPT = 'BlockShirePixel-Regular'
UNIT = 144
EM = 1024
ASCENT, DESCENT = 810, -214
STAMP = 3849984000  # Fixed OpenType timestamp for reproducible binaries
GLYPHS = {}

def put(chars, bitmap, top=5, advance=None):
    rows = bitmap.split()
    assert all(len(row) == len(rows[0]) and set(row) <= {'0','1'} for row in rows)
    width = len(rows[0])
    for c in chars:
        assert c not in GLYPHS
        GLYPHS[c] = (rows, top, width, advance or width+1)

# The block capitals sit on a five-cell grid. Narrow and wide forms keep optical spacing.
put('A', '0110 1001 1001 1111 1001')
put('B', '1110 1001 1110 1001 1110')
put('C', '0110 1001 1000 1001 0110')
put('D', '1110 1001 1001 1001 1110')
put('E', '0111 1000 1110 1000 0111')
put('F', '0111 1000 1110 1000 1000')
put('G', '0111 1000 1011 1001 0110')
put('H', '1001 1001 1111 1001 1001')
put('I', '111 010 010 010 111')
put('J', '111 001 001 101 010')
put('K', '1001 1010 1100 1010 1001')
put('L', '1000 1000 1000 1000 1111')
put('M', '01010 10101 10101 10001 10001')
put('N', '1001 1101 1011 1001 1001')
put('O', '0110 1001 1001 1001 0110')
put('P', '0110 1001 1110 1000 1000')
put('Q', '01100 10010 10010 10110 01101')
put('R', '1110 1001 1110 1001 1001')
put('S', '0111 1000 0110 0001 1110')
put('T', '111 010 010 010 010')
put('U', '1001 1001 1001 1001 0110')
put('V', '10001 10001 10001 01010 00100')
put('W', '10001 10001 10101 10101 01110')
put('X', '1001 1001 0110 1001 1001')
put('Y', '101 101 010 010 010')
put('Z', '1111 0001 0110 1000 1111')

# Mixed case for proper names, chat and wallet addresses.
put('a', '0111 1001 1001 0111',4)
put('b', '1000 1110 1001 1001 1110')
put('c', '011 100 100 011',4)
put('d', '0001 0111 1001 1001 0111')
put('e', '0110 1001 1110 0111',4)
put('f', '011 010 111 010 010')
put('g', '0111 1001 1001 0111 1110',4)
put('h', '1000 1110 1001 1001 1001')
put('i', '1 0 1 1 1')
put('j', '01 00 01 01 01 10')
put('k', '100 101 110 101 101')
put('l', '10 10 10 10 01')
put('m', '11010 10101 10101 10101',4)
put('n', '1110 1001 1001 1001',4)
put('o', '0110 1001 1001 0110',4)
put('p', '1110 1001 1001 1110 1000',4)
put('q', '0111 1001 1001 0111 0001',4)
put('r', '101 110 100 100',4)
put('s', '0111 1100 0011 1110',4)
put('t', '010 111 010 010 001')
put('u', '1001 1001 1001 0111',4)
put('v', '101 101 101 010',4)
put('w', '10001 10101 10101 01010',4)
put('x', '1001 0110 0110 1001',4)
put('y', '1001 1001 1001 0111 1110',4)
put('z', '1111 0010 0100 1111',4)

# Digits are tabular, including narrower 0 and 1.
for i, bits in enumerate((
 '010 101 101 101 010',
 '010 110 010 010 111',
 '110 001 011 100 111',
 '1110 0001 0110 0001 1110',
 '0010 0110 1010 1111 0010',
 '111 100 110 001 110',
 '011 100 111 101 011',
 '111 101 001 001 001',
 '0110 1001 0110 1001 0110',
 '0110 1001 0111 0001 0110',
)):
    put(str(i),bits,advance=5)

put(' \u00a0\u2002', '0',advance=3)
put('!', '1 1 1 0 1')
put('"“”', '101 101')
put('#', '01010 11111 01010 11111 01010')
put('$', '010 111 110 011 111 010')
put('%', '10001 00010 00100 01000 10001')
put('&', '01100 10010 01100 10010 01101')
put("'’", '01 10')
put('(', '01 10 10 10 01')
put(')', '10 01 01 01 10')
put('*', '10101 01110 10101',4)
put('+', '010 111 010',4)
put(',‚', '01 10',1)
put('-‐‑−', '111',3)
put('.', '1',1)
put('/', '00001 00010 00100 01000 10000')
put(':', '1 0 1',4)
put(';', '01 00 01 10',4)
put('<‹', '001 010 100 010 001')
put('=', '1111 0000 1111',4)
put('>›', '100 010 001 010 100')
put('?', '110 001 010 000 010')
put('@', '01110 10001 10111 10101 10010 01111')
put('[', '11 10 10 10 11')
put('\\', '10000 01000 00100 00010 00001')
put(']', '11 01 01 01 11')
put('^', '010 101')
put('_', '1111',0)
put('`‘', '10 01')
put('{', '011 010 100 010 011')
put('|', '1 1 1 1 1')
put('}', '110 010 001 010 110')
put('~', '0101 1010',4)
put('·∙⋅', '1',3)
put('•', '11 11',3.5)
put('…', '10101',1)
put('–', '1111',3)
put('—', '111111',3)
put('×', '101 010 101',4)
put('÷', '010 000 111 000 010')
put('±', '010 111 010 000 111')
put('≈', '0101 1010 0000 0101 1010')
put('≤', '001 010 100 010 001 111')
put('≥', '100 010 001 010 100 111')
put('≠', '00010 11111 00100 11111 01000')
put('∞', '0100010 1010101 1001001 1010101 0100010')
put('°', '010 101 010')
put('¼', '100001 100010 100101 001101 010111 100001')
put('½', '100001 100010 100111 001001 010010 100111')
put('£', '0110 1001 1110 1000 1111')
put('€', '00111 11110 01000 11110 00111')
put('¥', '10001 01010 11111 00100 11111')
put('¢', '0010 0111 1010 1010 0111 0010')
put('₿', '01010 11110 01001 01110 01001 11110 01010',6)
put('Ξ', '11111 00000 11111 00000 11111')
put('←', '00100 01000 11111 01000 00100')
put('→', '00100 00010 11111 00010 00100')
put('↑', '00100 01110 10101 00100 00100')
put('↓', '00100 00100 10101 01110 00100')
put('↻', '01101 10011 10111 10000 01110')
put('✓✔', '00001 00010 10100 01000',4)
put('◆', '00100 01110 11111 01110 00100')
put('◇', '00100 01010 10001 01010 00100')
put('✦', '00100 00100 11111 00100 00100')
put('★', '00100 11111 01110 01110 10001')
put('☆', '00100 11011 10001 01010 10001')
put('♥', '01010 11111 11111 01110 00100')
put('▶', '100 110 111 110 100')
put('◀', '001 011 111 011 001')
put('▲', '00100 01110 11111',4)
put('▼', '11111 01110 00100',4)
put('■', '1111 1111 1111 1111',4)
put('□', '1111 1001 1001 1111',4)

def draw(record):
    rows, top, width, advance = record
    margin = (advance-width)*UNIT//2
    pen = TTGlyphPen(None)
    # Cancel internal edges, keep diagonally touching squares on separate contours.
    edges = set()
    for j, row in enumerate(rows):
        for i,c in enumerate(row):
            if c == '0':
                continue
            x,y = margin+i*UNIT, int((top-j)*UNIT)
            rect = [(x,y),(x+UNIT,y),(x+UNIT,y-UNIT),(x,y-UNIT)]
            for start,end in zip(rect,rect[1:]+rect[:1]):
                if (end,start) in edges:
                    edges.remove((end,start))
                else:
                    edges.add((start,end))
    left = min((p[0] for p,_ in edges),default=0)
    while edges:
        start,end = min(edges)
        pts = [start]
        while True:
            edges.remove((start,end))
            if end == pts[0]:
                break
            pts.append(end)
            dx,dy=end[0]-start[0],end[1]-start[1]
            choices=[(end[0]+u,end[1]+v) for u,v in ((dy,-dx),(dx,dy),(-dy,dx))]
            start,end = end,next(p for p in choices if (end,p) in edges)
        corners = [p for i,p in enumerate(pts)
                   if all(a!=b for a,b in zip(pts[i-1],pts[(i+1)%len(pts)]))]
        pen.moveTo(corners[0])
        for p in corners[1:]:
            pen.lineTo(p)
        pen.closePath()
    return pen.glyph(), (advance*UNIT,left)

def build():
    assert all(chr(i) in GLYPHS for i in range(32,127))
    builder=FontBuilder(EM,isTTF=True)
    cmap={ord(c):'space' if c==' ' else 'uni%04X'%ord(c) for c in sorted(GLYPHS)}
    records={'.notdef':('1111 1001 1001 1001 1111'.split(),5,4,5)}
    records.update({name:GLYPHS[chr(key)] for key,name in cmap.items()})
    builder.setupGlyphOrder(list(records))
    builder.setupCharacterMap(cmap)
    parts={key:draw(data) for key,data in records.items()}
    builder.setupGlyf({key:r[0] for key,r in parts.items()})
    builder.setupHorizontalMetrics({key:r[1] for key,r in parts.items()})
    builder.setupHorizontalHeader(ascent=ASCENT,descent=DESCENT,lineGap=0)
    builder.setupNameTable(dict(familyName=FAMILY,styleName='Regular',
        fullName=FAMILY+' Regular',psName=POSTSCRIPT,uniqueFontIdentifier='1.000;BSHR;'+POSTSCRIPT,
        version='Version 1.000'))
    builder.setupOS2(version=4,fsSelection=0xc0,usWeightClass=400,fsType=0,
        sTypoAscender=ASCENT,sTypoDescender=DESCENT,sTypoLineGap=0,
        usWinAscent=UNIT*6,usWinDescent=-DESCENT,sCapHeight=UNIT*5,
        sxHeight=UNIT*4,achVendID='BSHR',yStrikeoutSize=UNIT,yStrikeoutPosition=2*UNIT)
    builder.setupPost(underlinePosition=-UNIT,underlineThickness=UNIT//2)
    builder.setupMaxp()
    font=builder.font
    font['head'].created=font['head'].modified=STAMP
    font.recalcTimestamp=False
    binaries={}
    for fmt in ['ttf','woff']:
        font.flavor=None if fmt=='ttf' else fmt
        out=BytesIO()
        font.save(out)
        binaries[fmt]=out.getvalue()
    return binaries

def validate(binaries):
    reference = None
    for fmt,blob in binaries.items():
        font=TTFont(BytesIO(blob),recalcTimestamp=False,checkChecksums=2)
        assert font['name'].getDebugName(1)==FAMILY
        cmap=font.getBestCmap()
        assert set(cmap)==set(map(ord,GLYPHS))
        assert len({font['hmtx'][cmap[ord(d)]][0] for d in '0123456789'})==1
        tables={tag:font.getTableData(tag) for tag in ('glyf','hmtx','cmap','name')}
        if reference:
            assert reference==tables
        reference=tables
        for k,name in cmap.items():
            glyph=font['glyf'][name]
            if not glyph.numberOfContours:
                assert chr(k).isspace()
                continue
            advance,left=font['hmtx'][name]
            assert 0 <= left == glyph.xMin < glyph.xMax <= advance
            assert -UNIT <= glyph.yMin < glyph.yMax <= 6*UNIT
            # The filled area must equal the number of inked cells.
            area=0
            start=0
            for end in glyph.endPtsOfContours:
                pts=list(glyph.coordinates[start:end+1])
                area+=sum(b*c-a*d for (a,b),(c,d) in zip(pts,pts[1:]+pts[:1]))
                start=end+1
            assert area == 2*UNIT*UNIT*''.join(GLYPHS[chr(k)][0]).count('1')
        print(fmt,len(blob),'bytes,',len(cmap),'characters checked')

if __name__=='__main__':
    binary=build()
    validate(binary)
    assert binary==build()
    root = HERE.parents[1]
    woff = binary['woff']
    (root / 'tools/toolbox/studio/blockshire-pixel.woff').write_bytes(woff)
    # One shared face for the main page, shadow DOM and the opaque scene sandbox.
    # Embedded bytes also work in local previews without cross-origin font requests.
    style = (
        '/* Generated by frontend/brand/build-pixel.py */\n'
        '@font-face{font-family:"BlockShire Pixel";font-style:normal;font-weight:400 900;'
        'font-display:swap;src:url(data:font/woff;base64,' + b64encode(woff).decode('ascii') + ') format("woff")}\n'
        ':root{--pixel:"BlockShire Pixel","PingFang SC","Microsoft YaHei",sans-serif;font-synthesis:none}\n'
        'code,kbd,samp,pre,textarea,option{font-family:var(--pixel)}\n'
    )
    (root / 'frontend/ver-004/game/pixel.css').write_text(style, encoding='utf-8')
