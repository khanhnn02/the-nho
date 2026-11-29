# Dựng pron.txt (từ điển phát âm gọn) từ cmudict.dict:  python -X utf8 tools/make-pron.py <cmudict.dict>
import sys, re, pathlib
V = 'AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW'.split()
C = 'B CH D DH F G HH JH K L M N NG P R S SH T TH V W Y Z ZH'.split()
SYM = C + [v + s for v in V for s in '012']
CODE = {p: chr(40 + i) for i, p in enumerate(SYM)}   # 40..108, không có tab/xuống dòng
EXTRA = '''
accesses AE1 K S EH2 S AH0 Z
adware AE1 D W EH2 R
authorised AO1 TH ER0 AY2 Z D
backspace B AE1 K S P EY2 S
biometrics B AY2 OW0 M EH1 T R IH0 K S
bitmap B IH1 T M AE2 P
bitmaps B IH1 T M AE2 P S
blackberrys B L AE1 K B EH2 R IY0 Z
cashpoint K AE1 SH P OY2 N T
compositing K AH0 M P AA1 Z AH0 T IH0 NG
coreldraw K AO1 R AH0 L D R AO2
ctrl K AH0 N T R OW1 L
cybercafe S AY1 B ER0 K AE0 F EY2
cybercrime S AY1 B ER0 K R AY2 M
cyberslacker S AY1 B ER0 S L AE2 K ER0
debugger D IY0 B AH1 G ER0
decryption D IY0 K R IH1 P SH AH0 N
emoticon IH0 M OW1 T AH0 K AA2 N
emoticons IH0 M OW1 T AH0 K AA2 N Z
executable EH2 K S AH0 K Y UW1 T AH0 B AH0 L
favourites F EY1 V ER0 AH0 T S
firewalls F AY1 R W AO2 L Z
fortran F AO1 R T R AE2 N
fractal F R AE1 K T AH0 L
fractals F R AE1 K T AH0 L Z
gif G IH1 F
hypermedia HH AY1 P ER0 M IY2 D IY0 AH0
inboxes IH1 N B AA2 K S AH0 Z
intranet IH1 N T R AH0 N EH2 T
intranets IH1 N T R AH0 N EH2 T S
jpeg JH EY1 P EH2 G
jpegs JH EY1 P EH2 G Z
nanobot N AE1 N OW0 B AA2 T
nanometre N AE1 N OW0 M IY2 T ER0
nanotube N AE1 N OW0 T UW2 B
newsreader N UW1 Z R IY2 D ER0
primitives P R IH1 M AH0 T IH0 V Z
runtime R AH1 N T AY2 M
slideshow S L AY1 D SH OW2
smiley S M AY1 L IY0
smileys S M AY1 L IY0 Z
tailer T EY1 L ER0
teleworking T EH1 L AH0 W ER2 K IH0 NG
telnet T EH1 L N EH2 T
texturing T EH1 K S CH ER0 IH0 NG
tiff T IH1 F
tiffs T IH1 F S
toolbar T UW1 L B AA2 R
toolbars T UW1 L B AA2 R Z
uninstalling AH2 N IH0 N S T AO1 L IH0 NG
videoblog V IH1 D IY0 OW0 B L AO2 G
videoblogs V IH1 D IY0 OW0 B L AO2 G Z
webcam W EH1 B K AE2 M
webcams W EH1 B K AE2 M Z
webcast W EH1 B K AE2 S T
weblog W EH1 B L AO2 G
whiteboard W AY1 T B AO2 R D
wi W AY1
fi F AY1
wifi W AY1 F AY2
voip V OY1 P
widescreen W AY1 D S K R IY2 N
wimp W IH1 M P
wireframe W AY1 R F R EY2 M
phishing F IH1 SH IH0 NG
wiki W IH1 K IY0
midi M IH1 D IY0
daw D AO1
'''
d = {}
for l in open(sys.argv[1], encoding='utf-8'):
    l = l.split('#')[0].split()
    if len(l) < 2 or '(' in l[0] or not re.fullmatch(r"[a-z][a-z']*", l[0]): continue
    d[l[0]] = l[1:]
for l in EXTRA.split('\n'):
    if l.strip(): w, *p = l.split(); d[w] = p
out = '\n' + '\n'.join(f"{w}\t{''.join(CODE[x] for x in p)}" for w, p in sorted(d.items())) + '\n'
root = pathlib.Path(__file__).parent.parent
(root / 'pron.txt').write_bytes(out.encode('ascii'))
print(len(d), 'từ,', len(out), 'byte;', ' '.join(SYM))
