var now=0,sh={},root={performance:{now:()=>now}},s41DispEvictNextMs=0,s41DispOff=false;
var S41_DISP_RETAIN_MS=250,S41_DISP_DEMAND_RETAIN_MS=1000,S41_DISP_EVICT_SWEEP_MS=250;
var s41DispQueue=[],s41DispShotQueue=[],s41DispEvictedBuckets={},s41DispShotBucket={};
var s41DispBuilding=0,s41DispBuilt=0,s41DispEvictedRecords=0,s41DispCancelledShots=0,s41DispCancelledQueued=0,s41DispOneShotAsync=0;
var S41_DISP_KEYS=24,S41_DISP_MAX_RATIO=.5,S41_DISP_BUCKET_RATIO=1,S41_DISP_LAZY_ONESHOTS=true,s41DispShotSyncControl=false,s41DispLastReq=0,s41DispScanWanted=false;
function CS41(){return {__sheets:()=>sh}};function s41DispKeyScale(s){return s};function s41Resample(){};
function rec(fig,clip,loop=false){var r={figure:fig,clip,loop,scale:2,img:{},cell:[120,120],cellBoard:[60,60],rootBoard:[30,30],disp:[]};if(!sh[fig])sh[fig]={};if(!sh[fig][clip])sh[fig][clip]={};sh[fig][clip].side=r;return r;}
function add(r,w,used=0,demanded=false,building=false){var d={cellW:w,cellH:w,used,demanded,building,img:building?null:{},evicted:false};r.disp.push(d);return d;}
function sweep(t){now=t;s41DispEvictNextMs=0;return s41DispEvictStale()};
