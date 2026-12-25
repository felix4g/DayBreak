import subprocess,struct,sys,collections
subprocess.run(['sips','-s','format','bmp',sys.argv[1],'--out','shot.bmp'],check=True,capture_output=True)
b=open('shot.bmp','rb').read()
off,=struct.unpack_from('<I',b,10); w,h=struct.unpack_from('<ii',b,18); bits,=struct.unpack_from('<H',b,28)
n=bits//8; row=(w*n+3)//4*4; H=abs(h)
want={'Claude hair':(220,95,45),'Grok jacket and hair':(39,52,95),'Muse hair':(150,75,205),'Codex hair':(50,175,150),'wood floor':(235,165,110),'studio rug':(56,91,124),'Send button':(79,70,214)}
hit=collections.Counter(); colors=set()
for y in range(0,H,2):
    for x in range(0,w,2):
        o=off+y*row+x*n; B,G,R=b[o:o+3]; colors.add((R>>3,G>>3,B>>3))
        for k,(r,g,l) in want.items():
            if abs(R-r)<26 and abs(G-g)<26 and abs(B-l)<26: hit[k]+=1
print('LOOK',w,H,'distinct colors',len(colors)); [print('LOOK',k,hit[k]) for k in want]
