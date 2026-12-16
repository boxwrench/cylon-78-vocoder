"""Shrink espeak-ng.wasm to the English dictionary.

The Emscripten build embeds every eSpeak data file in the wasm data section and lists them in a
table that the runtime reads at start-up. This keeps every file except the other languages'
dictionaries (*_dict) and MBROLA data: it rewrites the table without them and re-emits the data
section without their bytes. Code and memory addresses are unchanged.

    python3 trim-languages.py espeak-ng-full.wasm espeak-ng.wasm          # trim
    python3 trim-languages.py espeak-ng-full.wasm /dev/null list          # list the largest files

To restore a language, add its dictionary to keep() and run this again on the npm package's
original dist/espeak-ng.wasm.
"""
import sys,struct,re
src,dst=sys.argv[1],sys.argv[2]; listonly=len(sys.argv)>3
d=bytearray(open(src,'rb').read())
def leb(b,i):
    r=s=0
    while True:
        x=b[i];i+=1;r|=(x&0x7f)<<s;s+=7
        if x<0x80:return r,i
def sleb(b,i):
    r=s=0
    while True:
        x=b[i];i+=1;r|=(x&0x7f)<<s;s+=7
        if x<0x80:
            if x&0x40:r-=1<<s
            return r,i
def uleb(v):
    o=bytearray()
    while True:
        x=v&0x7f;v>>=7
        if v:o.append(x|0x80)
        else:o.append(x);return bytes(o)
def sleb_enc(v):
    o=bytearray()
    while True:
        x=v&0x7f;v>>=7
        if (v==0 and not x&0x40) or (v==-1 and x&0x40):o.append(x);return bytes(o)
        o.append(x|0x80)
i=8;secs=[]
while i<len(d):
    sid=d[i];sz,j=leb(d,i+1);secs.append((sid,i,j,sz));i=j+sz
sid,st,j,sz=[s for s in secs if s[0]==11][0]
n,k=leb(d,j);segs=[]
for _ in range(n):
    flag,k=leb(d,k);assert flag==0
    assert d[k]==0x41;off,k=sleb(d,k+1);assert d[k]==0x0b;k+=1
    ln,k=leb(d,k);segs.append((off,bytes(d[k:k+ln])));k+=ln
base=min(o for o,_ in segs);end=max(o+len(b) for o,b in segs)
mem=bytearray(end-base)
for o,b in segs: mem[o-base:o-base+len(b)]=b
u32=lambda a:struct.unpack_from('<I',mem,a-base)[0]
cstr=lambda a:bytes(mem[a-base:mem.index(0,a-base)]).decode()
# ___emscripten_embedded_file_data in espeak-ng.js
TABLE=18226032;p=TABLE;files=[]
while True:
    files.append((cstr(u32(p)),u32(p+4),u32(p+8),u32(p)));p+=12
    if u32(p)==0:break
tablend=p+4
def keep(name):
    b=name.split('/')[-1]
    if b.endswith('_dict'): return b=='en_dict'
    if '/mbrola' in name: return False
    return True
kept=[f for f in files if keep(f[0])]
print('files',len(files),'kept',len(kept),'dropped bytes',sum(f[1] for f in files if not keep(f[0])))
if listonly:
    for f in sorted(files,key=lambda f:-f[1])[:25]: print(f[1],f[0])
    sys.exit()
for name,ln,c,na in files:
    if not keep(name):
        mem[c-base:c-base+ln]=bytes(ln)
        a=na-base;e=mem.index(0,a);mem[a:e]=bytes(e-a)
mem[TABLE-base:tablend-base]=bytes(tablend-TABLE)
p=TABLE
for name,ln,c,na in kept:
    struct.pack_into('<III',mem,p-base,na,ln,c);p+=12
# emit segments for nonzero runs, merging gaps < 256
runs=[];i=0;L=len(mem)
nz=[m.span() for m in re.finditer(rb'[^\x00]+',bytes(mem))]
for a,b in nz:
    if runs and a-runs[-1][1]<256: runs[-1][1]=b
    else: runs.append([a,b])
body=bytearray(uleb(len(runs)))
for a,b in runs:
    body+=b'\x00\x41'+sleb_enc(base+a)+b'\x0b'+uleb(b-a)+mem[a:b]
newsec=bytes([11])+uleb(len(body))+body
out=bytearray(d[:st])
# patch datacount section (12) if present
for s in secs:
    if s[0]==12: raise SystemExit('datacount present; handle')
out+=newsec+d[j+sz:]
open(dst,'wb').write(out)
print('segments',len(runs),'size',len(d),'->',len(out))
