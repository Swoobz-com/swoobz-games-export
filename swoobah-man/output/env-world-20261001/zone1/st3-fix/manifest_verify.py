import json,difflib,hashlib,importlib,re
exec(open('manifest_edit.py').read().split("REMOVE =")[0].split("b = open(src")[0])  # imports only
import sys
BS=bytes([92]); QUOTE=bytes([34])
def spans(b,key):
    i=b.find(('"%s": ['%key).encode()); k=b.find(b'[',i)+1; out=[]; depth=0; instr=False; esc=False; start=None
    while True:
        c=b[k:k+1]
        if instr:
            if esc: esc=False
            elif c==BS: esc=True
            elif c==QUOTE: instr=False
        else:
            if c==QUOTE: instr=True
            elif c==b'{':
                if depth==0: start=k
                depth+=1
            elif c==b'}':
                depth-=1
                if depth==0: out.append((start,k+1))
            elif c==b']' and depth==0: return out,k
        k+=1
B=open('manifest.before.json','rb').read(); A=open(sys.argv[1],'rb').read()
rep={}
for key in ('cleanPatches','layers'):
    sb,_=spans(B,key); sa,_=spans(A,key)
    eb={json.loads(B[s:e])['id']:B[s:e] for s,e in sb}; ea={json.loads(A[s:e])['id']:A[s:e] for s,e in sa}
    ident=[i for i in ea if i in eb and ea[i]==eb[i]]
    changed=[i for i in ea if i in eb and ea[i]!=eb[i]]
    removed=[i for i in eb if i not in ea]; added=[i for i in ea if i not in eb]
    rep[key]={'before_n':len(eb),'after_n':len(ea),'byte_identical_n':len(ident),'changed':changed,'removed':removed,'added':added,'order_preserved':[i for i in eb if i in ea]==list(ea)}
# everything outside the two arrays + other arrays: compare text with the two arrays blanked
def blank(b):
    for key in ('cleanPatches','layers'):
        sp,end=spans(b,key); st=b.find(('"%s": ['%key).encode())
        j=b.find(b'[',st)+1
        b=b[:j]+b'<ARR>'+b[end:]
    return b
rep['outside_arrays_identical']=blank(B)==blank(A)
rep['parse_ok']=bool(json.loads(A.decode()))
rep['crlf_preserved']=(A.count(b'\r\n')==A.count(b'\n'))
bad=[l for l in difflib.unified_diff(B.decode().splitlines(),A.decode().splitlines(),lineterm='',n=0) if l[:1] in '+-' and l[:3] not in ('+++','---')]
rep['diff_added_lines']=[l for l in bad if l[0]=='+']
rep['diff_removed_line_count']=len([l for l in bad if l[0]=='-'])
print(json.dumps(rep,indent=1))
json.dump(rep,open('manifest_diff_summary.json','w'),indent=1)
