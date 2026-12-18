import json,glob,os,sys,statistics
cell = sys.argv[1] if len(sys.argv)>1 else 'desktop-4x-s41'
def rows(d):
    out=[]
    for f in sorted(glob.glob(os.path.join(d,cell+'-r*.json'))):
        j=json.load(open(f)); m=j['measurement']
        out.append(dict(rep=j['rep'], our=m['ourPerVsyncMs']['p95'], cast=m['castDrawMs']['p95'],
                        board=m['boardDrawMs']['p95'], vsync=m['vsyncDeltaMs']['p95'],
                        n=m['ourPerVsyncMs']['n'], chrome=j['chromeExeBeforeLaunch'],
                        hz=j['displayRefresh'].get('hz'), thr=j['throttleCheck'].get('ratio'),
                        valid=j['valid'], pauses=len(m['loopPauses']), verdict=j['verdict'],
                        mb=(j.get('dispCacheAfter') or {}).get('totalMb')))
    return out
A=rows('histogram-head'); B=rows('histogram-r13')
def med(v): return round(statistics.median(v),2) if v else None
print(cell)
print(' HEAD our/vsync P95:', [r['our'] for r in A], 'median', med([r['our'] for r in A]))
print(' r13  our/vsync P95:', [r['our'] for r in B], 'median', med([r['our'] for r in B]))
print(' HEAD castDraw  P95:', [r['cast'] for r in A], 'median', med([r['cast'] for r in A]))
print(' r13  castDraw  P95:', [r['cast'] for r in B], 'median', med([r['cast'] for r in B]))
print(' HEAD boardDraw P95:', [r['board'] for r in A], 'median', med([r['board'] for r in A]))
print(' r13  boardDraw P95:', [r['board'] for r in B], 'median', med([r['board'] for r in B]))
n=min(len(A),len(B))
pairs=[(A[i]['our'],B[i]['our']) for i in range(n)]
print(' pairs (head,r13):', pairs, ' r13 lower in', sum(1 for a,b in pairs if b<a), 'of', n)
cp=[(A[i]['cast'],B[i]['cast']) for i in range(n)]
print(' castDraw pairs:', cp, ' r13 lower in', sum(1 for a,b in cp if b<a), 'of', n)
print(' chrome.exe head', [r['chrome'] for r in A], 'r13', [r['chrome'] for r in B])
print(' Hz', set([r['hz'] for r in A]+[r['hz'] for r in B]), 'throttle', [r['thr'] for r in A]+[r['thr'] for r in B])
print(' callbacks n head', [r['n'] for r in A], 'r13', [r['n'] for r in B])
print(' valid', [r['valid'] for r in A]+[r['valid'] for r in B], 'pauses', [r['pauses'] for r in A]+[r['pauses'] for r in B])
print(' MB head', [r['mb'] for r in A], 'r13', [r['mb'] for r in B])
