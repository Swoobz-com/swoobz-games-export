(function (root) {
'use strict';
var B = root.SwoobahBoardXL;
if (!B) throw new Error('swoobah-xlplay: js/boardxl.js must load first');
var RD = root.SwoobahXLRound;
if (!RD) throw new Error('swoobah-xlplay: js/xlround.js must load first');
var XL = root.SwoobahXL;
if (!XL) throw new Error('swoobah-xlplay: js/xlmath.js must load first');
var COLS = B.MOVE.cols, ROWS = B.MOVE.rows;
var TAU = 6.283185307179586;
var PLAYER_FILL = '#9a9b88';
var PLAYER_PLACEHOLDER_FILL = '#00f0ff';
var PLAYER_CORE = '#eafeff';
var PLAYER_RIM = 'rgba(4,10,16,0.88)';
var PLAYER_RADIUS_CELLS = 0.70;
var PLAYER_RIM_CELLS = 0.08;
var PLAYER_CORE_FRAC = 0.34;
var PLAYER_IDLE_ALPHA = 0.55;
var PLAYER_ART_SRC = {
U: 'assets/player/walk_U.png', D: 'assets/player/walk_D.png',
L: 'assets/player/walk_L.png', R: 'assets/player/walk_R.png',
};
var PLAYER_ART_KEYS = ['U', 'D', 'L', 'R'];
var PLAYER_ART_BOX = 128;
var PLAYER_ART_COLS = 6;
var PLAYER_ART_FRAMES = 12;
var PLAYER_ART_FPS = 24;
var WALK_CELLS_PER_CYCLE = 4.0;
var HUNTER_WALK_CELLS_PER_CYCLE = 8.0;
var WALK_CELLS_WRAP = 1024;
var PLAYER_ART_FIT_FRAC = 111 / 128;
var PLAYER_ART_RADIUS_CELLS = 1.6479;
var PLAYER_ART_LIFT_CELLS = 0.320;
var PLAYER_WALK_HZ = 2.6;
var PLAYER_BOB_FRAC = 0.0;
var PLAYER_SHADOW_RX_CELLS = 0.62;
var PLAYER_SHADOW_RY_CELLS = 0.26;
var PLAYER_SHADOW_FILL = 'rgba(0,0,0,0.42)';
var PLAYER_SHADOW_RISE_SHRINK = 0.35;
var PLAYER_FACING_AT_SPAWN = 'D';
var PLAYER_ART_LIGHT = '#8e9ab4';
var PLAYER_ART_LIGHT_ALPHA = 0;
var PLAYER_SHADOW_DROP_CELLS = 1.18;
var ALIVE_START_MS = 140;
var ALIVE_STOP_MS = 240;
var ALIVE_SQUASH = 0.06;
var ALIVE_LEAN_DEG = 5;
var ALIVE_BREATH_HZ = 0.9;
var ALIVE_BREATH = 0.03;
var PLAYER_BREATH_PHASE = 5.6916;
var HUNTER_BREATH_PHASE = 4.6125;
function breathSine(hz, phase) { return Math.sin(play.clockMs / 1000 * hz * TAU + phase); }
var ALIVE_HIT_MS = 420;
var ALIVE_HIT_SQUASH = 0.20;
var ALIVE_HIT_FLASH_RGB = '#fff0dc';
var ALIVE_HIT_FLASH_ALPHA = 0.55;
var SPOT_HZ = 1.0;
var SPOT_R_CELLS = 0.78;
var SPOT_RGB = '255,190,110';
var SPOT_ALPHA_MIN = 0.10, SPOT_ALPHA_MAX = 0.26;
var PLAYER_CLIPS = ['idle_break', 'hit', 'celebrate'];
var PLAYER_HOT_CLIPS = ['hit'];
var PLAYER_CLIP_FRAMES = { idle_break: 30, hit: 72, celebrate: 30 };
function clipFrame(frames, t, span) {
return Math.max(0, Math.min(frames - 1, Math.floor(t / span * frames)));
}
var PLAYER_CLIP_SRC = function (clip, k) { return 'assets/player-clips/' + clip + '/walk_' + k + '.png'; };
var IDLE_FIRST_MS = 2600;
var IDLE_BREAK_EVERY_MS = 4800;
var CLIP_MS = 1250;
var ROPE_RADIUS_CELLS = 0.55;
var ROPE_RING_FRAC = 0.72;
var ROPE_DEAD_STROKE = '#775343';
var ROPE_DEAD_FILL = 'rgba(9,11,16,0.72)';
var ROPE_DEAD_WIDTH_FRAC = 0.34;
var ROPE_LIVE_FILL = '#ff7a33';
var ROPE_LIVE_CORE = ROPE_LIVE_FILL;
function ropeLiveRGBA(a) {
return 'rgba(' + parseInt(ROPE_LIVE_FILL.slice(1, 3), 16) + ',' +
parseInt(ROPE_LIVE_FILL.slice(3, 5), 16) + ',' +
parseInt(ROPE_LIVE_FILL.slice(5, 7), 16) + ',' + a + ')';
}
var ROPE_LIVE_HALO = ropeLiveRGBA(0.42);
var ROPE_LIVE_HALO_EDGE = ropeLiveRGBA(0);
var ROPE_LIVE_HALO_FRAC = 1.40;
var ROPE_LIVE_CORE_FRAC = 0.34;
var ROPE_ART_DROP_SRC = 'assets/rope/drop.png';
var ROPE_ART_HANG_SRC = 'assets/rope/hang.png';
var ROPE_ART_DROP_LIVE_SRC = 'assets/rope/drop-live.png';
var ROPE_ART_HANG_LIVE_SRC = 'assets/rope/hang-live.png';
var ROPE_ART_BOX = 256;
var ROPE_ART_COLS = 6;
var ROPE_ART_FRAMES = 30;
var ROPE_ART_FPS = 24;
var ROPE_ART_ANCHOR_X_FRAC = 0.4969;
var ROPE_ART_ANCHOR_Y_FRAC = 0.6318;
var ROPE_ART_COIL_TILE_FRAC = 0.7293;
var ROPE_ART_COIL_CELLS = 1.35;
var ROPE_ART_OUT_CELLS = 0.0;
var ROPE_ART_PLANE_FOLLOW = 0;
var ROPE_SHADOW_DROP_CELLS = 0.47;
var ROPE_SHADOW_RX_CELLS = 0.62;
var ROPE_SHADOW_RY_CELLS = 0.145;
var ROPE_SHADOW_SIZE_FRAC = 1.0;
var ROPE_DEAD_LIGHT = '#8e9ab4';
var ROPE_DEAD_LIGHT_ALPHA = 0;
var ROPE_LIVE_IGNITE_ALPHA = 0.36;
var APPENDIX_GLOW_CELLS = 0.66;
var APPENDIX_SQUARE_CELLS = 1.15;
var APPENDIX_GLOW_CORE = ropeLiveRGBA(0.42);
var APPENDIX_GLOW_EDGE = ropeLiveRGBA(0);
var APPENDIX_EDGE_FRAC = 0.075;
var SIGN_ART_SRC = 'output/rope-preview/sign-plate.png';
var SIGN_FONT_SRC = 'output/font/geist.woff2';
var SIGN_FONT_FAMILY = 'Geist';
var SIGN_FONT_STACK = 'Geist, ui-sans-serif, system-ui, sans-serif';
var SIGN_TEXT = 'CASHOUT';
var SIGN_TEXT_FILL = '#ff9a52';
var SIGN_TEXT_GROOVE = '#3a1a20';
var SIGN_TEXT_HOT = '#ffb070';
var SIGN_PLATE_LIT = '#8a4a5e';
var SIGN_PLATE_SHADOW = '#612c41';
var SIGN_PLATE_RECESS = '#4a2333';
var SIGN_PLATE_EMBER = 'rgba(255,122,51,0.55)';
var SIGN_H_CELLS = 1.25;
var SIGN_CORNER_CELLS = 0.16;
var SIGN_PROJ_K = 100;
var SIGN_SHADOW_RX_FRAC = 0.85;
var SIGN_W_CELLS = 3.30;
var SIGN_OUT_CELLS = 2.15;
var SIGN_TEXT_CY_FRAC = 0.44;
var SIGN_TEXT_H_FRAC = 0.34;
var SIGN_TEXT_MAX_FRAC = 0.74;
var SIGN_PLATE_DEAD_ALPHA = 0.62;
var SIGN_PLATE_LIVE_ALPHA = 1.00;
var SIGN_WORD_DEAD_ALPHA = 0.42;
var SIGN_BLINK_MS = 1100;
var SIGN_BLINK_FLOOR = 0.55;
var SIGN_GLOW_FRAC = 0.55;
var HUNTER_FILL = '#9f5448';
var HUNTER_PLACEHOLDER_FILL = '#ff5d5d';
var HUNTER_CORE = '#ffe3e3';
var HUNTER_RIM = 'rgba(16,2,4,0.88)';
var HUNTER_RADIUS_CELLS = 0.78;
var HUNTER_RIM_CELLS = 0.09;
var HUNTER_CORE_FRAC = 0.32;
var HUNTER_ART_SRC = { U: 'assets/hunter/walk_U.png', D: 'assets/hunter/walk_D.png',
L: 'assets/hunter/walk_L.png', R: 'assets/hunter/walk_R.png' };
var HUNTER_ART_RADIUS_CELLS = 1.9806;
var HUNTER_ART_LIFT_CELLS = 0.1595;
var HUNTER_ART_BOB_FRAC = 0.0;
var HUNTER_ART_SHADOW_DROP_CELLS = 0.97;
var HUNTER_ART_LIGHT = '#8e9ab4';
var HUNTER_ART_LIGHT_ALPHA = 0;
var HUNTER_FACING_AT_SPAWN = 'D';
var HUNTER_LOOM_SRC = { U: 'assets/hunter-loom/walk_U.png', D: 'assets/hunter-loom/walk_D.png',
L: 'assets/hunter-loom/walk_L.png', R: 'assets/hunter-loom/walk_R.png' };
var HUNTER_LOOM_PITCH_DEG = 13;
var HUNTER_LOOM_CELLS = 6;
var HUNTER_LOOM_HARD = 0.995;
var HUNTER_LOOM_VISOR = { D: [0.4965, 0.6013], U: null, L: [0.2149, 0.4452], R: [0.7770, 0.4452] };
var HUNTER_LOOM_GLOW_RGB = '255,42,26';
var HUNTER_LOOM_GLOW_ALPHA = 0.40;
var HUNTER_LOOM_GLOW_R_CELLS = 0.430;
var HUNTER_LOOM_PULSE_HZ = 1.6;
var HUNTER_CLIPS = ['search', 'lunge', 'caught', 'withdraw'];
var HUNTER_CLIP_FRAMES = { search: 30, lunge: 60, caught: 30, withdraw: 30 };
var HUNTER_CLIP_SRC = function (clip, k) { return 'assets/hunter-clips/' + clip + '/walk_' + k + '.png'; };
var HUNTER_CLIP_LUNGE_MS = 750;
var HUNTER_CLIP_CAUGHT_MS = 2000;
var HUNTER_CLIP_WITHDRAW_MS = 700;
var HUNTER_ALIVE_START_MS = 180;
var HUNTER_ALIVE_SETTLE_MS = 220;
var HUNTER_ALIVE_SQUASH = 0.10;
var HUNTER_ALIVE_LEAN_DEG = 7;
var HUNTER_ALIVE_LEAN_REF = 16;
var HUNTER_BREATH_HZ = 0.55;
var HUNTER_BREATH = 0.03;
var GHOST_COLOURS = ['cyan', 'violet', 'pink', 'white'];
var GHOST_ART_SRC = function (c, k) { return 'assets/ghosts-small/' + c + '_' + k + '.png'; };
var GHOST_ART_BOX = 128;
var GHOST_ART_FRAMES = 12;
var GHOST_ART_RADIUS_CELLS = 1.8889;
var GHOST_ART_LIFT_CELLS = 0.5659;
var GHOST_SPEED_CELLS_PER_S = 3.6;
var GHOST_SEED = 0x5aab;
var GHOST_SHADOW_ALPHA = 0.42;
var GHOST_SHADOW_SIZE_FRAC = 1.0;
var GHOST_SHADOW_DROP_CELLS = 0.90;
var ART_FOOT_FRAC = {
'ghost': {
'D': 0.8086,
'L': 0.8242,
'R': 0.8164,
'U': 0.8281
},
'hunter': {
'D': 0.7031,
'L': 0.7812,
'R': 0.7852,
'U': 0.6875
},
'player': {
'D': 0.8516,
'L': 0.8672,
'R': 0.8672,
'U': 0.8047
}
};
function shadowDrop(set, facing, lift, radius, ry, fallback) {
var row = ART_FOOT_FRAC[set];
var f = row ? row[facing] : null;
if (typeof f !== 'number') return fallback;
return (-lift + (2 * f - 1) * radius) + ry;
}
var CAST_SET_DEFAULT = 's38';
var castSet = CAST_SET_DEFAULT;
var castVariant = null;
var layersOff = false;
var s41RimFill = false;
var s41DispOff = false;
var s41LeversArg = null;
var s41DispShotSyncControl = false;
var s41DrawnOn = false;
(function () {
try {
var q = root.location && root.location.search;
if (q && /[?&]cast=s41\b/.test(q)) castSet = 's41';
if (q) {
var mv = /[?&]variant=([A-Za-z0-9_-]+)/.exec(q);
if (mv) castVariant = mv[1];
if (/[?&]layers=off\b/.test(q)) layersOff = true;
if (/[?&]drawn=on\b/.test(q)) s41DrawnOn = true;
if (/[?&]rimfill=on/.test(q)) s41RimFill = true;
if (/[?&]disp=off\b/.test(q)) s41DispOff = true;
if (/[?&]shotsync=on\b/.test(q)) s41DispShotSyncControl = true;
var ml = /[?&]levers=([a-z]+)/.exec(q);
if (ml) s41LeversArg = ml[1];
}
} catch (e) {   }
})();
function s41() { return castSet === 's41'; }
var S41_TILE_BOARD_PX = 27.5;
function s41TileBoardPx() {
var C = CS41(), m = C && C.manifest();
return (m && m.tile_board_px) || S41_TILE_BOARD_PX;
}
var S41_GHOST_FIGURES = { 0: 'cyan', 1: 'violet' };
var S41_BLINK_MS = { cyan: 3200, violet: 4000, pink: 4800, white: 3600 };
var S41_WALK_TILES_PER_CYCLE = { cyan: 2, violet: 2 };
var S41_RIM_FRAC = 0.30;
var S41_RIM_FADE = 1.8;
var S41_RIM_HUE_DEG = 21;
var S41_RIM_CHROMA_MUL = 1.30;
var S41_RIM_CHROMA_ADD = 14;
var S41_RIM_CHROMA_MIN = 6;
var S41_RIM_DL = 14;
var S41_RIM_ALPHA = 0.85;
var castS41Started = false;
var s41Drawn = [];
var s41CellScratch = [0, 0];
var S41_DISP_MAX_RATIO = 0.5;
var S41_DISP_RIM_HALF_RES = false;
var S41_DISP_LAZY_ONESHOTS = s41LeverOn('b');
var S41_DISP_BUCKET_RATIO = 1;
var S41_DISP_SHOT_BUDGET_MS = 3;
var s41DispShotQueue = [];
var s41DispShotBucket = {};
var s41DispOneShotSync = 0;
var s41DispOneShotAsync = 0;
var s41DispSyncBuilds = 0;
var s41DispInBlit = false;
var s41DispDraining = false;
var s41DispBlitSource = null;
var s41DispDrawSource = [null, null, null, null];
var s41DispPaintDepth = 0;
var s41DispShotDeadline = 0;
var s41DispShotAttempted = false;
var s41DispShotPaintMs = 0;
var s41DispShotBuildMsMax = 0;
var s41DispShotSliceMsMax = 0;
var s41DispDemandSync = 0;
var s41DispDemandMsMax = 0;
var s41DispDemandFailed = 0;
var s41DispInDemandBuild = false;
var S41_DISP_DEMAND_PER_PAINT = 1;
var s41DispDemandPaint = -1;
var s41DispDemandLeft = 0;
var s41DispDemandCapped = 0;
var s41DispDecodeRejected = 0;
var S41_DISP_DECODE_TRIES = 3;
var s41DispDecodeOptional = 0;
var s41DispDecodeRetried = 0;
var s41DispDecodeDead = 0;
var s41DispRimDecodeDead = 0;
var s41DispCellFills = 0, s41DispRimCellFills = 0, s41DispCellProofs = 0, s41DispCellUnproved = 0;
var s41DispRebuilt = 0, s41DispFillMsMax = 0;
var s41DispWantFrame = 0;
function s41DispWantCell(rec, d) {
var i = d && d.wantFrame !== undefined ? d.wantFrame : s41DispWantFrame;
return (i >= 0 && i < rec.frames) ? i : 0;
}
var s41DispRimRecords = 0, s41DispRimUnproved = 0, s41DispRimDeferred = 0, s41DispRimDecodeRejected = 0;
var s41DispEvictBy = { lru: 0, stale: 0, decode: 0, other: 0 };
var s41DispGeomScratch = [0, 0, 0, 0, 0, 0];
var S41_DISP_KEYS = 1;
var S41_DISP_RECORDS_MAX = 2, s41DispRecordsStarted = 0;
function s41DispKeyCap() { return S41_DISP_KEYS; }
var S41_DISP_RETAIN_MS = 250;
var S41_DISP_DEMAND_RETAIN_MS = 1000;
var S41_DISP_EVICT_SWEEP_MS = 250;
var S41_DISP_NOMINAL_HZ = 60;
var S41_DISP_RETAIN_PAINTS = Math.round(S41_DISP_RETAIN_MS * S41_DISP_NOMINAL_HZ / 1000);
var S41_DISP_DEMAND_RETAIN_PAINTS = Math.round(S41_DISP_DEMAND_RETAIN_MS * S41_DISP_NOMINAL_HZ / 1000);
var S41_DISP_EVICT_SWEEP_PAINTS = Math.round(S41_DISP_EVICT_SWEEP_MS * S41_DISP_NOMINAL_HZ / 1000);
function s41DispWarmStart() {   }
function s41DispRetainedSetComplete() {
var C = CS41(), complete = 0;
if (!C || s41DispRecordsStarted < S41_DISP_RECORDS_MAX) return false;
var sh = C.__sheets(), fig, clip, skin, q;
for (fig in sh) for (clip in sh[fig]) for (skin in sh[fig][clip]) {
var rec = sh[fig][clip][skin], list = rec && rec.disp;
for (q = 0; list && q < list.length; q++) {
var d = list[q];
if (!d || d.evicted || !d.img) continue;
complete += 1;
if ((d.filled || 0) < rec.frames) return false;
}
}
return complete >= S41_DISP_RECORDS_MAX;
}
function s41DispWarmComplete() {
return s41DispRetainedSetComplete()
&& s41DispBuilding === 0
&& (!s41DispQueue || s41DispQueue.length === 0)
&& (!s41DispFillQueue || s41DispFillQueue.length === 0);
}
function s41DispWarmOpen() { return !s41DispWarmComplete(); }
var S41_DISP_PER_PAINT = 6;
var s41DispBuilding = 0;
var s41DispBuilt = 0;
var s41DispBuiltEver = 0;
var s41DispQueue = [];
var s41DispPaintSeq = 0;
var s41DispEvictNextPaint = 0, s41DispEvictedBuckets = {}, s41DispEvictedRecords = 0, s41DispCancelledShots = 0, s41DispCancelledQueued = 0;
var s41RectScratch = [0, 0, 0, 0];
function CS41() { return root.SwoobahCastS41 || null; }
function s41LeverOn(letter) {
if (s41LeversArg === null) return true;
if (s41LeversArg === 'off') return false;
return s41LeversArg.indexOf(letter) >= 0;
}
function s41Ready(fig) { var C = CS41(); return !!(C && C.figureReady(fig)); }
var S41_MODULE_SRC = 'js/castset-s41.js';
function s41Load() {
if (castS41Started) return false;
castS41Started = true;
var start = function () {
var C = CS41();
if (!C) { console.error('swoobah-xlplay: ' + S41_MODULE_SRC + ' loaded but defined nothing'); return; }
C.load({
figures: s41BaseFigures(), variant: castVariant,
rim: s41RimSprite,
onProgress: function () { if (needsPaint) needsPaint(); },
});
};
if (CS41()) { start(); return true; }
if (!root.document || !root.document.head) return false;
var sc = root.document.createElement('script');
sc.src = S41_MODULE_SRC;
sc.onload = start;
sc.onerror = function () {
console.error('swoobah-xlplay: could not load ' + S41_MODULE_SRC + ' — cyan stays on s38');
};
root.document.head.appendChild(sc);
return true;
}
function s41DispCensus() {
var C = CS41();
var out = { figures: {}, totalBytes: 0, building: s41DispBuilding, built: s41DispBuilt,
queued: s41DispQueue.length / 3, paintDepth: s41DispPaintDepth, draining: s41DispDraining,
off: s41DispOff, keysCap: S41_DISP_KEYS, builtEver: s41DispBuiltEver,
maxRatio: S41_DISP_MAX_RATIO, retainMs: S41_DISP_RETAIN_MS, demandRetainMs: S41_DISP_DEMAND_RETAIN_MS,
paintSeq: s41DispPaintSeq, sweepPaints: S41_DISP_EVICT_SWEEP_PAINTS,
retainPaints: S41_DISP_RETAIN_PAINTS, demandRetainPaints: S41_DISP_DEMAND_RETAIN_PAINTS,
evictedRecords: s41DispEvictedRecords, cancelledShots: s41DispCancelledShots, cancelledQueued: s41DispCancelledQueued,
evictBy: { lru: s41DispEvictBy.lru, stale: s41DispEvictBy.stale,
decode: s41DispEvictBy.decode, other: s41DispEvictBy.other },
levers: { arg: s41LeversArg, rimHalf: S41_DISP_RIM_HALF_RES, lazyOneShots: S41_DISP_LAZY_ONESHOTS,
bucketRatio: S41_DISP_BUCKET_RATIO },
oneShotSync: s41DispOneShotSync, oneShotAsync: s41DispOneShotAsync,
syncBuilds: s41DispSyncBuilds, oneShotQueued: s41DispShotQueue.length / 2,
demandSync: s41DispDemandSync, demandFailed: s41DispDemandFailed,
demandMsMax: Math.round(s41DispDemandMsMax * 100) / 100,
demandPerPaint: S41_DISP_DEMAND_PER_PAINT, demandCapped: s41DispDemandCapped,
decodeRejected: s41DispDecodeRejected,
decodeRetried: s41DispDecodeRetried, decodeDead: s41DispDecodeDead,
decodeOptional: s41DispDecodeOptional,
decodeTries: S41_DISP_DECODE_TRIES, copyCells: s41DispCopyCells,
rimRecords: s41DispRimRecords, rimUnproved: s41DispRimUnproved,
rimDeferred: s41DispRimDeferred, rimDecodeRejected: s41DispRimDecodeRejected,
rimScratchBlits: s41DispRimScratchBlits, rimCopyCells: s41DispRimCopyCells,
rimDecodeDead: s41DispRimDecodeDead,
cellFills: s41DispCellFills, rimCellFills: s41DispRimCellFills,
cellProofs: s41DispCellProofs, cellUnproved: s41DispCellUnproved,
rebuilt: s41DispRebuilt, fillMsMax: Math.round(s41DispFillMsMax * 100) / 100,
fillsInPaint: s41DispFillsInPaint, buildFillsInPaint: s41DispBuildFillsInPaint,
fillsOffPaint: s41DispFillsOffPaint, fillSlices: s41DispFillSlices,
fillQueued: s41DispFillQueue.length / 3, fillWants: s41DispFillWants,
fillDropped: s41DispFillDropped, directCells: s41DispDirectCells,
directBodyCells: s41DispDirectCells, directRimCells: s41DispDirectRimCells,
fillSliceMsMax: Math.round(s41DispFillSliceMsMax * 100) / 100,
fillSliceBudgetMs: S41_DISP_FILL_SLICE_MS, fillTimeoutMs: S41_DISP_FILL_TIMEOUT_MS,
warmOpen: s41DispWarmOpen(), warmComplete: s41DispWarmComplete(),
recordsStarted: s41DispRecordsStarted, recordsMax: S41_DISP_RECORDS_MAX,
scratchBlits: s41DispScratchBlits,
lateBytes: s41DispLateBytes, lateMb: Math.round(s41DispLateBytes / 1048576 * 100) / 100,
lateMaxBytes: s41DispLateBudgetBytes(), lateReady: s41DispLateReady,
recordBytesCached: s41DispRecordBytesCached,
recordByteSheetWalkIters: s41DispRecordByteSheetWalkIters,
recordByteWalkItersInPaint: s41DispRecordByteWalkItersInPaint,
recordByteUpdates: s41DispRecordByteUpdates,
recordBytesWalked: s41DispRecordBytesWalk(),
latePending: s41DispLatePending, lateQueued: s41DispLateFillQueue.length,
lateHits: s41DispLateHits, lateEvicted: s41DispLateEvicted,
lateFillsOffPaint: s41DispLateFillsOffPaint,
observedBytes: s41DispRecordBytes() + s41DispLateObservedBytes(),
observedMb: Math.round((s41DispRecordBytes() + s41DispLateObservedBytes()) / 1048576 * 1000) / 1000,
residentCells: s41DispResidentCells(),
inBlit: s41DispInBlit, inDemandBuild: s41DispInDemandBuild,
shotBudgetMs: S41_DISP_SHOT_BUDGET_MS, shotBuildMsMax: Math.round(s41DispShotBuildMsMax * 100) / 100,
shotSliceMsMax: Math.round(s41DispShotSliceMsMax * 100) / 100 };
if (!C) return out;
var sh = C.__sheets(), fig, clip, skin, q;
for (fig in sh) {
var f = { sheets: 0, cached: 0, scale: null, sizes: {}, records: 0, oneShotRecords: 0, bytes: 0, rimBytes: 0, srcBytes: 0,
cellsFilled: 0, cellsTotal: 0, rimCellsFilled: 0 };
for (clip in sh[fig]) for (skin in sh[fig][clip]) {
var rec = sh[fig][clip][skin];
f.sheets += 1;
if (f.scale === null) f.scale = rec.scale;
if (rec.img) f.srcBytes += rec.cell[0] * rec.frames * rec.cell[1] * 4 * (rec.rim ? 2 : 1);
if (!rec.disp) continue;
f.cached += 1;
for (q = 0; q < rec.disp.length; q++) {
var d = rec.disp[q];
if (!d.img) continue;
f.records += 1;
if (!rec.loop) f.oneShotRecords += 1;
f.sizes[d.key] = (f.sizes[d.key] || 0) + 1;
if (d.filled) f.bytes += d.cellW * rec.frames * d.cellH * 4;
f.cellsFilled += d.filled || 0; f.cellsTotal += rec.frames;
if (d.rimFilled) { var rb = d.rimW * rec.frames * d.rimH * 4; f.bytes += rb; f.rimBytes += rb; }
if (d.rim) { f.rimCellsFilled += d.rimFilled || 0; f.cellsTotal += rec.frames; }
}
}
f.lateBytes = s41DispLateByFigure[fig] || 0;
f.bytes += f.lateBytes;
f.mb = Math.round(f.bytes / 1048576 * 100) / 100;
f.srcMb = Math.round(f.srcBytes / 1048576 * 100) / 100;
out.figures[fig] = f;
out.totalBytes += f.bytes;
}
out.totalMb = Math.round(out.totalBytes / 1048576 * 100) / 100;
out.cellsFilled = 0; out.cellsTotal = 0;
for (fig in out.figures) {
out.cellsFilled += out.figures[fig].cellsFilled + out.figures[fig].rimCellsFilled;
out.cellsTotal += out.figures[fig].cellsTotal;
}
return out;
}
function s41BaseFigures() {
var out = [], k;
for (k in S41_GHOST_FIGURES) if (out.indexOf(S41_GHOST_FIGURES[k]) < 0) out.push(S41_GHOST_FIGURES[k]);
return out;
}
function s41Figure(i) {
var base = S41_GHOST_FIGURES[i];
if (!base) return null;
var C = CS41();
return C ? C.figureFor(base, castVariant) : base;
}
function s41MsPerCell(i) {
var chasing = !!play.tik && play.tik.ghost === i;
return 1000 / (chasing ? TIK_RUN_CELLS_PER_S : GHOST_SPEED_CELLS_PER_S);
}
function s41TurnMs(i) {
var g = play.ghosts && play.ghosts[i];
if (!g || !g.pdir || !g.dir) return -1;
return g.prog * s41MsPerCell(i);
}
function s41BlinkMs(i, fig, t, closedMs) {
if (prefersReducedMotionXL()) return -1;
var base = S41_GHOST_FIGURES[i];
var p = S41_BLINK_MS[base] || BLINK_PERIOD_MS[i];
var u = ((t - BLINK_OFFSET_MS[i]) % p + p) % p;
return u < closedMs ? u : -1;
}
function s41BlinkCheck() {
var out = [], k;
for (k in S41_GHOST_FIGURES) {
var f = S41_GHOST_FIGURES[k];
out.push({ index: +k, figure: f, s41Ms: S41_BLINK_MS[f], s38Ms: BLINK_PERIOD_MS[+k],
offsetMs: BLINK_OFFSET_MS[+k], agree: S41_BLINK_MS[f] === BLINK_PERIOD_MS[+k] });
}
return out;
}
function s41DispKeyScale(s) {
var v = B.view;
var m = (v && v.w > 0 && v.baseW > 0) ? v.baseW / v.w : 1;
return s * m / s41TileBoardPx();
}
function s41DispFind(rec, cw, ch) {
var list = rec.disp;
if (!list) return null;
for (var q = 0; q < list.length; q++) {
if (list[q].cellW === cw && list[q].cellH === ch) return list[q];
}
return null;
}
function s41DispBucketKey(fig, rw) { return fig + '/' + rw; }
function s41DispNow() { return root.performance ? root.performance.now() : play.clockMs; }
function s41DispDrop(rec, d, cause) {
if (d.evicted) return false;
s41DispEvictBy[cause || 'other'] = (s41DispEvictBy[cause || 'other'] || 0) + 1;
var list = rec.disp || [], at = list.indexOf(d);
if (at >= 0) list.splice(at, 1);
d.evicted = true;
for (var q = s41DispShotQueue.length - 2; q >= 0; q -= 2) {
if (s41DispShotQueue[q + 1] !== d) continue;
s41DispShotQueue.splice(q, 2);
s41DispCancelledShots += 1;
}
if (d.building) { d.building = false; s41DispBuilding -= 1; }
if (d.filled) s41DispRecordBudgetInvalidate(-(d.cellW * rec.frames * d.cellH * 4));
if (d.rimFilled) s41DispRecordBudgetInvalidate(-(d.rimW * rec.frames * d.rimH * 4));
if (d.img && s41DispBuilt > 0) s41DispBuilt -= 1;
d.want = null; d.rimWant = null;
s41DispEvictedRecords += 1;
return true;
}
function s41DispEvictStale() {
var seq = s41DispPaintSeq;
if (!s41DispWarmOpen()) return 0;
if (seq < s41DispEvictNextPaint) return 0;
s41DispEvictNextPaint = seq + S41_DISP_EVICT_SWEEP_PAINTS;
var C = CS41();
if (!C || s41DispOff) return 0;
var sh = C.__sheets(), buckets = {}, served = {}, touched = {}, fig, clip, skin, q, d, key;
for (fig in sh) for (clip in sh[fig]) for (skin in sh[fig][clip]) {
var rec = sh[fig][clip][skin], list = rec.disp || [];
for (q = 0; q < list.length; q++) {
d = list[q]; key = s41DispBucketKey(fig, d.cellW);
if (d.demanded && d.img && (served[key] === undefined || d.usedPaint > served[key])) served[key] = d.usedPaint;
if (touched[key] === undefined || d.usedPaint > touched[key]) touched[key] = d.usedPaint;
if (!rec.loop && buckets[key] === undefined) buckets[key] = 1;
}
}
var dropped = 0, cutoff = seq - S41_DISP_RETAIN_PAINTS, demandCutoff = seq - S41_DISP_DEMAND_RETAIN_PAINTS;
for (key in buckets) {
var slash = key.lastIndexOf('/'), oldFig = key.slice(0, slash), rw = +key.slice(slash + 1);
if (s41DispShotBucket[oldFig] === rw) continue;
if (served[key] !== undefined && served[key] > demandCutoff) continue;
if (touched[key] !== undefined && touched[key] > cutoff) continue;
s41DispEvictedBuckets[key] = seq;
for (q = s41DispQueue.length - 3; q >= 0; q -= 3) {
if (!s41DispQueue[q].loop && s41DispQueue[q].figure === oldFig && s41DispQueue[q + 1] === rw) {
s41DispQueue.splice(q, 3); s41DispCancelledQueued += 1;
}
}
var oldSheets = sh[oldFig];
if (!oldSheets) continue;
for (clip in oldSheets) for (skin in oldSheets[clip]) {
var oldRec = oldSheets[clip][skin], oldList = oldRec.disp || [];
if (oldRec.loop) continue;
for (q = oldList.length - 1; q >= 0; q--) {
d = oldList[q];
if (d.cellW !== rw || d.building) continue;
if (s41DispDrop(oldRec, d, 'stale')) dropped += 1;
}
}
}
return dropped;
}
function s41DispWants(rec, cw) {
return rec.scale > 1 && cw <= rec.cell[0] * S41_DISP_MAX_RATIO;
}
function s41DispHeight(rec, cw) {
return Math.max(1, Math.round(rec.cellBoard[1] * cw / rec.cellBoard[0]));
}
function s41DispReqW(rec, s) {
return Math.max(1, Math.round(rec.cellBoard[0] * s41DispKeyScale(s)));
}
function s41DispRefW(cw) {
var R = S41_DISP_BUCKET_RATIO;
if (!(R > 1)) return cw;
var b = Math.floor(Math.log(cw) / Math.log(R));
var ref = Math.ceil(Math.pow(R, b + 1)) - 1;
return ref < cw ? cw : ref;
}
function s41DispBlitW(rec, s) {
if (!rec || !(rec.scale > 1) || !rec.cellBoard || !rec.rootBoard) return 0;
return s41DispReqW(rec, s);
}
var s41DispPads = [{ c: null, g: null }, { c: null, g: null }];
var s41DispScratchBlits = 0, s41DispRimScratchBlits = 0;
var s41DispCopyCells = 0, s41DispRimCopyCells = 0;
var s41DispInCopy = false;
var S41_DISP_LATE_BYTES_PER_FIGURE = 12 * 1024 * 1024;
var s41DispLateBytes = 0, s41DispLateReady = 0, s41DispLatePending = 0, s41DispLateHits = 0;
var s41DispLateByFigure = {}, s41DispLateWasHit = false, s41DispLateSeq = 0;
var s41DispLateList = [], s41DispLateEvicted = 0, s41DispLateFillQueue = [], s41DispLateFillsOffPaint = 0;
function s41DispKernel(slot, img, sx, sw, sh, cw, ch) {
var pad = s41DispPads[slot];
var c = pad.c;
if (!c) { c = pad.c = root.document.createElement('canvas'); c.width = 0; }
if (c.width !== cw || c.height !== ch) {
c.width = cw; c.height = ch;
pad.g = null;
}
var g2 = pad.g;
if (!g2) { g2 = pad.g = c.getContext('2d', { willReadFrequently: true }); }
else g2.clearRect(0, 0, cw, ch);
g2.imageSmoothingEnabled = true;
g2.imageSmoothingQuality = 'high';
g2.drawImage(img, sx, 0, sw, sh, 0, 0, cw, ch);
if (s41DispInCopy === 2) {   }
else if (s41DispInCopy) { if (slot) s41DispRimCopyCells += 1; else s41DispCopyCells += 1; }
else if (slot) s41DispRimScratchBlits += 1; else s41DispScratchBlits += 1;
return c;
}
function s41DispScratch(rec, i, cw, ch) {
return s41DispKernel(0, rec.img, i * rec.cell[0], rec.cell[0], rec.cell[1], cw, ch);
}
function s41DispRimScratch(rec, i, cw, ch) {
return s41DispKernel(1, rec.rim, i * rec.cell[0], rec.cell[0], rec.cell[1], cw, ch);
}
var s41DispRecordBytesCached = 0, s41DispRecordByteSheetWalkIters = 0;
var s41DispRecordByteWalkItersInPaint = 0, s41DispRecordByteUpdates = 0;
var s41DispActiveFigureCountCached = null;
function s41DispRecordBudgetInvalidate(bytes, figureSetChanged) {
s41DispRecordBytesCached = Math.max(0, s41DispRecordBytesCached + (bytes || 0));
if (figureSetChanged) s41DispActiveFigureCountCached = null;
s41DispRecordByteUpdates += 1;
}
function s41DispRecordBytes() { return s41DispRecordBytesCached; }
function s41DispRecordBytesWalk() {
var C = CS41(), total = 0;
if (!C) return 0;
var sh = C.__sheets(), fig, clip, skin, q;
for (fig in sh) for (clip in sh[fig]) for (skin in sh[fig][clip]) {
s41DispRecordByteSheetWalkIters += 1;
if (s41DispPaintDepth > 0) s41DispRecordByteWalkItersInPaint += 1;
var rec = sh[fig][clip][skin], list = rec && rec.disp;
for (q = 0; list && q < list.length; q++) {
var d = list[q];
if (!d || !d.img) continue;
if (d.filled) total += d.cellW * rec.frames * d.cellH * 4;
if (d.rimFilled) total += d.rimW * rec.frames * d.rimH * 4;
}
}
return total;
}
function s41DispLateBudgetBytes() {
if (s41DispActiveFigureCountCached === null) s41DispActiveFigureCountCached = Math.max(1, s41BaseFigures().length);
return Math.max(0, S41_DISP_LATE_BYTES_PER_FIGURE * s41DispActiveFigureCountCached - s41DispRecordBytesCached);
}
function s41DispLateObservedBytes() {
var total = 0;
for (var q = 0; q < s41DispLateList.length; q++) if (s41DispLateList[q].bmp) total += s41DispLateList[q].bytes;
return total;
}
function s41DispResidentCells() {
var out = { body: 0, rim: 0 }, C = CS41();
if (C) {
var sh = C.__sheets(), fig, clip, skin, q, i;
for (fig in sh) for (clip in sh[fig]) for (skin in sh[fig][clip]) {
var rec = sh[fig][clip][skin], list = rec && rec.disp;
for (q = 0; list && q < list.length; q++) {
var d = list[q]; if (!d || d.evicted) continue;
for (i = 0; d.cells && i < d.cells.length; i++) if (d.cells[i]) out.body += 1;
for (i = 0; d.rimCells && i < d.rimCells.length; i++) if (d.rimCells[i]) out.rim += 1;
}
}
}
for (var n = 0; n < s41DispLateList.length; n++) if (s41DispLateList[n].bmp) {
if (s41DispLateList[n].slot) out.rim += 1; else out.body += 1;
}
out.total = out.body + out.rim;
return out;
}
function s41DispLateRemove(e, closeBitmap) {
if (!e) return;
var at = s41DispLateList.indexOf(e); if (at >= 0) s41DispLateList.splice(at, 1);
var qi = s41DispLateFillQueue.indexOf(e); if (qi >= 0) s41DispLateFillQueue.splice(qi, 1);
if (e.map && e.map[e.key] === e) delete e.map[e.key];
if (closeBitmap && e.bmp && e.bmp.close) e.bmp.close();
s41DispLateBytes = Math.max(0, s41DispLateBytes - e.bytes);
if (e.bmp) s41DispLateReady = Math.max(0, s41DispLateReady - 1);
else s41DispLatePending = Math.max(0, s41DispLatePending - 1);
s41DispLateByFigure[e.figure] = Math.max(0, (s41DispLateByFigure[e.figure] || 0) - e.bytes);
}
function s41DispLateReserve(rec, i, cw, ch, slot, map, key) {
var bytes = cw * ch * 4, budget = s41DispLateBudgetBytes();
if (bytes > budget) return null;
while (s41DispLateBytes + bytes > budget && s41DispLateList.length) {
var oldest = -1;
for (var q = 0; q < s41DispLateList.length; q++) if (s41DispLateList[q].bmp &&
(oldest < 0 || s41DispLateList[q].used < s41DispLateList[oldest].used)) oldest = q;
if (oldest < 0) return null;
s41DispLateRemove(s41DispLateList[oldest], true);
s41DispLateEvicted += 1;
}
if (s41DispLateBytes + bytes > budget) return null;
var e = map[key] = { bmp: null, bytes: bytes, used: ++s41DispLateSeq, map: map, key: key,
figure: rec.figure, rec: rec, frame: i, cellW: cw, cellH: ch, slot: slot };
s41DispLateList.push(e); s41DispLateFillQueue.push(e);
s41DispLateBytes += bytes; s41DispLatePending += 1;
s41DispLateByFigure[rec.figure] = (s41DispLateByFigure[rec.figure] || 0) + bytes;
s41DispFillSchedule();
return e;
}
function s41DispLateCell(rec, i, cw, ch, slot) {
s41DispLateWasHit = false;
if (!rec || s41DispOff || typeof root.createImageBitmap !== 'function') return null;
var key = slot + '/' + cw + 'x' + ch + '/' + i;
var map = rec.dispLate, e = map && map[key];
if (e && e.bmp) { e.used = ++s41DispLateSeq; s41DispLateHits += 1; s41DispLateWasHit = true; return e.bmp; }
return null;
}
function s41DispWantLateCell(rec, i, cw, ch, slot) {
if (!rec || s41DispOff || typeof root.createImageBitmap !== 'function') return;
var key = slot + '/' + cw + 'x' + ch + '/' + i;
var map = rec.dispLate || (rec.dispLate = {});
if (!map[key]) s41DispLateReserve(rec, i, cw, ch, slot, map, key);
}
function s41DispLateFillOne() {
var e = s41DispLateFillQueue.shift();
if (!e || !e.map || e.map[e.key] !== e || e.bmp) return 0;
var rec = e.rec, cw = e.cellW, ch = e.cellH, pad;
s41DispInCopy = 2;
try { pad = e.slot ? s41DispRimScratch(rec, e.frame, cw, ch) : s41DispScratch(rec, e.frame, cw, ch); }
finally { s41DispInCopy = false; }
s41DispLateFillsOffPaint += 1;
root.createImageBitmap(pad, 0, 0, cw, ch).then(function (bmp) {
if (!e.map || e.map[e.key] !== e) { if (bmp.close) bmp.close(); return; }
e.bmp = bmp; e.rec = null; s41DispLatePending -= 1; s41DispLateReady += 1;
if (needsPaint) needsPaint();
}, function () { s41DispLateRemove(e, false); });
return 1;
}
function s41DispGeom(rec, cw) {
var g = s41DispGeomScratch;
var w = cw, h = s41DispHeight(rec, cw);
var rx = w / rec.cellBoard[0], ry = h / rec.cellBoard[1];
g[0] = w; g[1] = h; g[2] = rec.rootBoard[0] * rx; g[3] = rec.rootBoard[1] * ry; g[4] = rx; g[5] = ry;
return g;
}
function s41Display(rec, s) {
if (!rec || !rec.img || s41DispOff || !(rec.scale > 1)) return null;
s41DispWarmStart();
var cw = s41DispReqW(rec, s);
if (!s41DispWants(rec, cw)) return null;
var rw = s41DispRefW(cw), rh = s41DispHeight(rec, rw);
delete s41DispEvictedBuckets[s41DispBucketKey(rec.figure, rw)];
if (S41_DISP_LAZY_ONESHOTS && rec.loop) s41DispShotBucket[rec.figure] = rw;
var d = s41DispFind(rec, rw, rh);
if (d) {
d.used = s41DispNow(); d.usedPaint = s41DispPaintSeq;
if (!d.img && s41DispWarmOpen()) s41DispBuildDemanded(rec, d);
if (d.img) d.demanded = true;
return d.img ? d : null;
}
if (!s41DispWarmOpen()) return null;
if (S41_DISP_LAZY_ONESHOTS && !rec.loop) {
var demanded = s41DispQueueShot(rec, rw, rh);
if (demanded) demanded.demanded = true;
return null;
}
s41DispStart(rec, rw, rh, false);
return null;
}
function s41DispQueueShot(rec, rw, rh) {
if (rec.dispDecodeDead) return;
if (s41DispFind(rec, rw, rh)) return;
var d = s41DispStart(rec, rw, rh, true);
if (!d) return null;
d.ready = false; d.attempt = 0; d.decodeFailed = false;
d.decodeOptional = !!rec.dispDecodeOptional;
var arm = function () { d.ready = true; };
var rejected = function () {
d.decodeFailed = true; s41DispDecodeRejected += 1;
rec.dispDecodeFails = (rec.dispDecodeFails || 0) + 1;
if (rec.dispDecodeFails >= S41_DISP_DECODE_TRIES) {
if (!rec.dispDecodeOptional) { rec.dispDecodeOptional = true; s41DispDecodeOptional += 1; }
}
s41DispDecodeRetried += 1;
s41DispDrop(rec, d, 'decode');
};
if (d.decodeOptional) { arm(); }
else if (typeof rec.img.decode === 'function') { rec.img.decode().then(arm, rejected); } else { arm(); }
s41DispShotQueue.push(rec, d);
if (s41DispShotSyncControl) {
s41DispShotQueue.splice(s41DispShotQueue.length - 2, 2);
if (!s41DispBuildShot(rec, d)) s41DispShotQueue.push(rec, d);
}
return d;
}
function s41DispBuildDemanded(rec, d) {
if (!S41_DISP_LAZY_ONESHOTS || rec.loop || s41DispOff) return false;
if (!d.ready || d.img || d.evicted || s41DispDraining || !s41DispShotQueue.length) return false;
if (d.attempt > 0) return false;
if (s41DispDemandPaint !== s41DispPaintSeq) { s41DispDemandPaint = s41DispPaintSeq; s41DispDemandLeft = S41_DISP_DEMAND_PER_PAINT; }
if (s41DispDemandLeft <= 0) { s41DispDemandCapped += 1; return false; }
var at = -1, q;
for (q = s41DispShotQueue.length - 2; q >= 0; q -= 2) { if (s41DispShotQueue[q + 1] === d) { at = q; break; } }
if (at < 0) return false;
s41DispDemandLeft -= 1;
s41DispShotQueue.splice(at, 2);
var t0 = root.performance.now(), done = false, threw = false;
s41DispInDemandBuild = true;
try {
done = s41DispBuildShot(rec, d);
} catch (err) {
threw = true;
s41DispShotQueue.splice(at, 0, rec, d);
s41DispDemandLeft += 1;
try { console.error('swoobah-xlplay: the demanded ' + s41DispLabel(rec, d) + ' copy threw - this frame takes the direct blit', err); } catch (e2) {   }
} finally {
s41DispInDemandBuild = false;
var ms = root.performance.now() - t0;
if (ms > s41DispDemandMsMax) s41DispDemandMsMax = ms;
}
if (done) { s41DispDemandSync += 1; return true; }
if (!threw) s41DispShotQueue.push(rec, d);
s41DispDemandFailed += 1;
return false;
}
function s41DispDrainShots() {
if (!s41DispShotQueue.length || s41DispDraining) return 0;
var t0 = root.performance.now();
if (!(s41DispShotDeadline > 0)) s41DispShotDeadline = t0 + S41_DISP_SHOT_BUDGET_MS;
else if (s41DispShotAttempted && t0 >= s41DispShotDeadline) return 0;
var n = 0, q = 0, left = s41DispShotQueue.length / 2;
s41DispDraining = true;
try {
while (q < s41DispShotQueue.length && left > 0) {
if (s41DispShotAttempted && root.performance.now() >= s41DispShotDeadline) break;
var d = s41DispShotQueue[q + 1];
left -= 1;
if (!d.ready) { q += 2; continue; }
var rec = s41DispShotQueue[q];
s41DispShotQueue.splice(q, 2);
var tb = root.performance.now(), done;
try {
s41DispShotAttempted = true;
done = s41DispBuildShot(rec, d);
} catch (err) {
s41DispShotQueue.splice(q, 0, rec, d);
throw err;
} finally {
var ms = root.performance.now() - tb;
if (ms > s41DispShotBuildMsMax) s41DispShotBuildMsMax = ms;
}
if (done) n += 1;
else s41DispShotQueue.push(rec, d);
}
return n;
} finally {
s41DispDraining = false;
var slice = root.performance.now() - t0;
s41DispShotPaintMs += slice;
if (s41DispShotPaintMs > s41DispShotSliceMsMax) s41DispShotSliceMsMax = s41DispShotPaintMs;
}
}
function s41DispBuildShot(rec, d) {
if ((s41DispPaintDepth > 1) || (s41DispInBlit && !s41DispInDemandBuild)) s41DispSyncBuilds += 1;
if (!s41DispMake(rec, d, 0)) {
d.attempt += 1;
if (d.attempt <= LIT_RETRIES) return false;
if (d.decodeOptional) {
rec.dispDecodeDead = true; s41DispDecodeDead += 1;
s41DispDrop(rec, d, 'decode');
return true;
}
console.error('swoobah-xlplay: the ' + s41DispLabel(rec, d) + ' copy never decoded - drawing it unproved');
s41DispCellFill(rec, d, s41DispWantCell(rec, d), 0, 2);
if (!d.img) { s41DispDrop(rec, d, 'other'); return true; }
}
try { s41DispLandRim(rec, d); } catch (err) {
try { console.error('swoobah-xlplay: the ' + s41DispLabel(rec, d) + ' rim bake threw - that record stays on the kernel', err); } catch (e2) {   }
}
s41DispCopyLanded(rec, d, d.img, false);
if (d.building) { d.building = false; s41DispBuilding -= 1; }
s41DispPrewarmReady(rec, d, 0);
if (rec.dispRimReady) s41DispPrewarmReady(rec, d, 1);
s41DispBuilt += 1; s41DispBuiltEver += 1; s41DispOneShotSync += 1;
return true;
}
function s41DispStart(rec, cw, ch, queued) {
var list = rec.disp || (rec.disp = []);
if (s41DispRecordsStarted >= S41_DISP_RECORDS_MAX) return null;
if (!s41DispWarmOpen()) return null;
var rx = cw / rec.cellBoard[0], ry = ch / rec.cellBoard[1];
var d = { cellW: cw, cellH: ch, img: null, imgG: null, cells: null, filled: 0,
rim: null, rimG: null, rimCells: null, rimFilled: 0, rimW: 0, rimH: 0,
want: null, rimWant: null, fillQ: false, rimFillQ: false,
wantFrame: rec.dispWantFrame,
rootX: rec.rootBoard[0] * rx, rootY: rec.rootBoard[1] * ry,
ratioX: rx, ratioY: ry, key: cw + 'x' + ch, used: s41DispNow(), usedPaint: s41DispPaintSeq,
demanded: false, building: true, evicted: false };
if (!rec.dispEverW) rec.dispEverW = {};
if (rec.dispEverW[d.key]) s41DispRebuilt += 1; else rec.dispEverW[d.key] = 1;
var cap = s41DispKeyCap(rec);
if (cap <= 0) return null;
if (list.length >= cap) {
var oldest = 0;
for (var q = 1; q < list.length; q++) if (list[q].usedPaint < list[oldest].usedPaint) oldest = q;
s41DispDrop(rec, list[oldest], 'lru');
}
list.push(d);
s41DispRecordsStarted += 1;
s41DispBuilding += 1;
s41DispWantRimDecode(rec);
if (queued) return d;
if (S41_DISP_LAZY_ONESHOTS && !rec.loop) s41DispOneShotAsync += 1;
s41Resample(rec, d);
return d;
}
function s41DispAnchorW(rec, fig) {
var list = rec.disp, best = 0, bestSeq = -1, q;
for (q = 0; list && q < list.length; q++) {
if (list[q].usedPaint > bestSeq) { bestSeq = list[q].usedPaint; best = list[q].cellW; }
}
if (best > 0) return best;
return s41DispShotBucket[fig] > 0 ? s41DispShotBucket[fig] : 0;
}
function s41DispScan(oneShotsToo) {
var C = CS41();
if (!C || !B.MOVE || s41DispOff || !s41DispWarmOpen()) return 0;
var cols = B.MOVE.cols, rows = B.MOVE.rows, ks = [], col, row, q, n = 0;
for (row = 0; row < rows; row++) for (col = 0; col < cols; col++) {
if (B.isWalkable(col, row)) ks.push(s41DispKeyScale(cellPx(col, row)));
}
var sh = C.__sheets(), fig, clip, skin;
for (fig in sh) {
if (!s41Ready(fig)) continue;
for (clip in sh[fig]) for (skin in sh[fig][clip]) {
var rec = sh[fig][clip][skin];
if (!rec.img || !(rec.scale > 1) || s41DispKeyCap(rec) <= 0 || (rec.disp && rec.disp.length >= s41DispKeyCap(rec))) continue;
if (S41_DISP_LAZY_ONESHOTS && !rec.loop && !oneShotsToo) continue;
var seen = [];
for (q = 0; q < ks.length; q++) {
var cw = Math.max(1, Math.round(rec.cellBoard[0] * ks[q]));
if (!s41DispWants(rec, cw)) continue;
var rw = s41DispRefW(cw);
if (!rec.loop && s41DispEvictedBuckets[s41DispBucketKey(fig, rw)] !== undefined) continue;
if (seen.indexOf(rw) >= 0) continue;
seen.push(rw);
}
if (!seen.length) continue;
seen.sort(function (a, b) { return a - b; });
var anchor = s41DispAnchorW(rec, fig) || seen[seen.length >> 1];
seen.sort(function (a, b) { return Math.abs(a - anchor) - Math.abs(b - anchor) || a - b; });
var keep = Math.min(seen.length, s41DispKeyCap(rec));
for (q = 0; q < keep; q++) {
var rw2 = seen[q], rh = s41DispHeight(rec, rw2);
if (s41DispFind(rec, rw2, rh)) continue;
s41DispQueue.push(rec, rw2, rh);
n += 1;
}
}
}
return n;
}
function s41DispDrain(max) {
var n = 0;
while (s41DispQueue.length >= 3 && n < max) {
var rec = s41DispQueue.shift(), cw = s41DispQueue.shift(), ch = s41DispQueue.shift();
if (!s41DispFind(rec, cw, ch) && s41DispStart(rec, cw, ch)) n += 1;
}
return n;
}
function s41DispLabel(rec, d) { return 's41 disp ' + rec.figure + ' ' + rec.clip + ' ' + rec.skin + ' ' + d.key; }
function s41DispOpen(rec, d, slot) {
var c = root.document.createElement('canvas');
c.width = d.cellW * rec.frames; c.height = d.cellH;
if (slot) { d.rim = c; d.rimCells = new Uint8Array(rec.frames); d.rimFilled = 0;
d.rimW = d.cellW; d.rimH = d.cellH; return d.rimCells; }
d.img = c; d.cells = new Uint8Array(rec.frames); d.filled = 0;
return d.cells;
}
function s41DispStripG(d, slot) {
var g2 = slot ? d.rimG : d.imgG;
if (!g2) {
g2 = (slot ? d.rim : d.img).getContext('2d', { willReadFrequently: true });
g2.imageSmoothingEnabled = true;
g2.imageSmoothingQuality = 'high';
if (slot) d.rimG = g2; else d.imgG = g2;
}
return g2;
}
function s41DispProvedCell(c, x, w, h) {
try {
var dat = c.getContext('2d', { willReadFrequently: true }).getImageData(x, 0, w, h).data, ink = 0;
for (var n = 3; n < dat.length; n += 4) if (dat[n] > 8) { ink += 1; if (ink > 64) return true; }
return false;
} catch (e) { return true; }
}
function s41DispCellFill(rec, d, i, slot, prove) {
if (d.evicted) return false;
var mask = slot ? d.rimCells : d.cells;
if (mask && mask[i]) return true;
if (!mask && !prove) return false;
var img = slot ? rec.rim : rec.img;
if (!img) return false;
if (s41DispPaintDepth > 0) { if (prove) s41DispBuildFillsInPaint += 1; else s41DispFillsInPaint += 1; }
var t0 = root.performance ? root.performance.now() : 0;
var was = s41DispInCopy, ok = true, k = null;
s41DispInCopy = prove ? 1 : 2;
try {
k = s41DispKernel(slot, img, i * rec.cell[0], rec.cell[0], rec.cell[1], d.cellW, d.cellH);
if (prove === 1) { s41DispCellProofs += 1; ok = s41DispProvedCell(k, 0, d.cellW, d.cellH); if (ok) s41DispInkProved(rec, slot); }
if (ok) {
if (!mask) mask = s41DispOpen(rec, d, slot);
var g2 = s41DispStripG(d, slot);
if (k) g2.drawImage(k, 0, 0, d.cellW, d.cellH, i * d.cellW, 0, d.cellW, d.cellH);
else {
g2.drawImage(img, i * rec.cell[0], 0, rec.cell[0], rec.cell[1], i * d.cellW, 0, d.cellW, d.cellH);
if (prove === 1) { s41DispCellProofs += 1; ok = s41DispProvedCell(slot ? d.rim : d.img, i * d.cellW, d.cellW, d.cellH); if (ok) s41DispInkProved(rec, slot); }
}
}
} finally {
s41DispInCopy = was;
if (root.performance) { var ms = root.performance.now() - t0; if (ms > s41DispFillMsMax) s41DispFillMsMax = ms; }
}
if (!ok) {
s41DispCellUnproved += 1;
if (mask && !(slot ? d.rimFilled : d.filled)) {
if (slot) { d.rim = null; d.rimG = null; d.rimCells = null; } else { d.img = null; d.imgG = null; d.cells = null; }
}
return false;
}
mask[i] = 1;
if (slot) {
if (!d.rimFilled) s41DispRecordBudgetInvalidate(d.rimW * rec.frames * d.rimH * 4);
d.rimFilled += 1; s41DispRimCellFills += 1;
} else {
if (!d.filled) s41DispRecordBudgetInvalidate(d.cellW * rec.frames * d.cellH * 4);
d.filled += 1; s41DispCellFills += 1;
}
return true;
}
function s41DispInkProved(rec, slot) { if (slot) rec.dispRimInkProved = true; else rec.dispInkProved = true; }
function s41DispMake(rec, d, slot) {
if (slot ? d.rim : d.img) return true;
if (slot ? rec.dispRimInkProved : rec.dispInkProved) { s41DispOpen(rec, d, slot); return true; }
return s41DispCellFill(rec, d, s41DispWantCell(rec, d), slot, 1);
}
var S41_DISP_FILL_SLICE_MS = 2;
var S41_DISP_FILL_TIMEOUT_MS = 40;
var s41DispFillQueue = [];
var s41DispFillScheduled = false;
var s41DispFillSlices = 0;
var s41DispFillsOffPaint = 0;
var s41DispFillsInPaint = 0;
var s41DispBuildFillsInPaint = 0;
var s41DispFillSliceMsMax = 0;
var s41DispFillWants = 0;
var s41DispFillDropped = 0;
var s41DispDirectCells = 0;
var s41DispDirectRimCells = 0;
function s41DispCellReady(d, i, slot) {
if (!d || d.evicted) return false;
var mask = slot ? d.rimCells : d.cells;
if (!mask) return false;
return !!mask[i];
}
function s41DispWantCells(rec, d, slot, i) {
if (!d || d.evicted || !s41DispWarmOpen()) return;
var want = slot ? d.rimWant : d.want;
if (!want) {
want = new Uint8Array(rec.frames);
if (slot) d.rimWant = want; else d.want = want;
}
var mask = slot ? d.rimCells : d.cells;
if (i >= 0 && i < rec.frames && !want[i] && !(mask && mask[i])) {
want[i] = 1; s41DispFillWants += 1;
}
if (!(slot ? d.rimFillQ : d.fillQ)) {
if (slot) d.rimFillQ = true; else d.fillQ = true;
s41DispFillQueue.push(rec, d, slot);
}
s41DispFillSchedule();
}
function s41DispPrewarmReady(rec, d, slot) {
if (!d || d.evicted || !s41DispWarmOpen()) return;
if (slot && (!rec.rim || !rec.dispRimReady)) return;
var want = slot ? d.rimWant : d.want;
if (!want) {
want = new Uint8Array(rec.frames);
if (slot) d.rimWant = want; else d.want = want;
}
var mask = slot ? d.rimCells : d.cells;
for (var i = 0; i < rec.frames; i++) {
if (want[i] || (mask && mask[i])) continue;
want[i] = 1; s41DispFillWants += 1;
}
if (!(slot ? d.rimFillQ : d.fillQ)) {
if (slot) d.rimFillQ = true; else d.fillQ = true;
s41DispFillQueue.push(rec, d, slot);
}
s41DispFillSchedule();
}
function s41DispFillSchedule() {
if (s41DispFillScheduled || (!s41DispFillQueue.length && !s41DispLateFillQueue.length)) return;
s41DispFillScheduled = true;
if (typeof root.requestIdleCallback === 'function') {
root.requestIdleCallback(s41DispFillSlice, { timeout: S41_DISP_FILL_TIMEOUT_MS });
} else {
root.setTimeout(s41DispFillSlice, 0);
}
}
function s41DispFillSlice(deadline, all) {
s41DispFillScheduled = false;
s41DispFillSlices += 1;
var t0 = root.performance ? root.performance.now() : 0, cells = 0;
try {
while (s41DispFillQueue.length || s41DispLateFillQueue.length) {
if (!all && root.performance && (root.performance.now() - t0) >= S41_DISP_FILL_SLICE_MS) break;
if (!s41DispFillQueue.length) { cells += s41DispLateFillOne(); continue; }
var rec = s41DispFillQueue[0], d = s41DispFillQueue[1], slot = s41DispFillQueue[2];
var want = slot ? d.rimWant : d.want;
if (d.evicted || !want) {
if (d.evicted) s41DispFillDropped += 1;
s41DispFillDrop(d, slot);
continue;
}
if (slot && !d.rim) {
if (!rec.rim || rec.dispRimDead || !rec.dispRimReady) { s41DispFillDropped += 1; s41DispFillDrop(d, slot); continue; }
try { s41DispLandRim(rec, d); } catch (err) {
try { console.error('swoobah-xlplay: the ' + s41DispLabel(rec, d) + ' rim bake threw - that record stays on the kernel', err); } catch (e2) {   }
}
cells += 1;
if (!d.rim) { s41DispFillDropped += 1; s41DispFillDrop(d, slot); continue; }
continue;
}
var mask = slot ? d.rimCells : d.cells, n = rec.frames, j, did = false;
for (j = 0; j < n; j++) {
if (!want[j]) continue;
want[j] = 0; did = true;
if (mask && mask[j]) break;
if (s41DispCellFill(rec, d, j, slot, 0)) { cells += 1; s41DispFillsOffPaint += 1; }
break;
}
if (!did) s41DispFillDrop(d, slot);
}
} finally {
if (root.performance) { var ms = root.performance.now() - t0; if (ms > s41DispFillSliceMsMax) s41DispFillSliceMsMax = ms; }
s41DispFillSchedule();
}
return cells;
}
function s41DispFillDrop(d, slot) {
s41DispFillQueue.splice(0, 3);
if (slot) d.rimFillQ = false; else d.fillQ = false;
}
function s41DispFillAll() {
var C = CS41();
if (!C) return 0;
var sh = C.__sheets(), fig, clip, skin, q, i, n = 0;
for (fig in sh) for (clip in sh[fig]) for (skin in sh[fig][clip]) {
var rec = sh[fig][clip][skin], list = rec && rec.disp;
for (q = 0; list && q < list.length; q++) {
var d = list[q];
if (d.evicted) continue;
if (d.img) for (i = 0; i < rec.frames; i++) { if (s41DispCellFill(rec, d, i, 0, 0)) n += 1; }
if (!d.rim && d.img) s41DispLandRim(rec, d);
if (d.rim) for (i = 0; i < rec.frames; i++) { if (s41DispCellFill(rec, d, i, 1, 0)) n += 1; }
}
}
return n;
}
function s41DispWantRimDecode(rec) {
if (!rec.rim || rec.dispRimAsked || rec.dispRimDead) return;
rec.dispRimAsked = true;
if (typeof rec.rim.decode !== 'function') { rec.dispRimReady = true; return; }
rec.rim.decode().then(function () {
rec.dispRimReady = true;
var list = rec.disp || [];
for (var q = 0; q < list.length; q++) s41DispPrewarmReady(rec, list[q], 1);
},
function () {
rec.dispRimReady = false; s41DispRimDecodeRejected += 1;
rec.dispRimFails = (rec.dispRimFails || 0) + 1;
if (rec.dispRimFails >= S41_DISP_DECODE_TRIES) { rec.dispRimDead = true; s41DispRimDecodeDead += 1; return; }
rec.dispRimAsked = false;
});
}
function s41DispLandRim(rec, d) {
if (!rec.rim || d.rim || d.evicted || !rec.dispRimReady) { if (rec.rim && !d.rim && !d.evicted) s41DispRimDeferred += 1; return; }
if (!s41DispMake(rec, d, 1)) { s41DispRimUnproved += 1; return; }
s41DispRimRecords += 1;
}
function s41DispCopyLanded(rec, d, v, repaint) {
if (d.evicted) return;
if (repaint && needsPaint) needsPaint();
}
function s41Resample(rec, d) {
var attempt = 0;
var label = s41DispLabel(rec, d);
var build = function () {
if (d.evicted) { if (d.building) { d.building = false; s41DispBuilding -= 1; } return; }
if (!s41DispMake(rec, d, 0)) {
if (d.evicted) { if (d.building) { d.building = false; s41DispBuilding -= 1; } return; }
attempt += 1;
if (attempt <= LIT_RETRIES) { root.setTimeout(build, LIT_RETRY_MS); return; }
console.error('swoobah-xlplay: the ' + label + ' copy never decoded - drawing it unproved');
s41DispCellFill(rec, d, s41DispWantCell(rec, d), 0, 2);
}
if (d.building) { d.building = false; s41DispBuilding -= 1; }
if (d.evicted || !d.img) return;
try { s41DispLandRim(rec, d); } catch (err) {
try { console.error('swoobah-xlplay: the ' + label + ' rim bake threw - that record stays on the kernel', err); } catch (e2) {   }
}
s41DispPrewarmReady(rec, d, 0);
if (rec.dispRimReady) s41DispPrewarmReady(rec, d, 1);
s41DispBuilt += 1; s41DispBuiltEver += 1;
s41DispCopyLanded(rec, d, d.img, true);
};
if (typeof rec.img.decode === 'function') { rec.img.decode().then(build, build); } else { build(); }
}
function s41Blit(ctx, rec, n, x, y, s, flip, cell, bounceMul) {
s41DispBlitSource = null;
if (!rec || !rec.img) return null;
var i = ((n % rec.frames) + rec.frames) % rec.frames;
var d = null;
s41DispWantFrame = i;
rec.dispWantFrame = i;
s41DispInBlit = true;
try { d = s41Display(rec, s); } finally { s41DispInBlit = false; }
var src, sx, sw, sh, w, h, dx, dy, rim, rimSx, rimCell, rimOne = false, pivot = x, left;
var dw = null;
var cw = s41DispBlitW(rec, s);
var cacheable = cw > 0 && s41DispWants(rec, cw);
if (cw > 0) {
var gm = s41DispGeom(rec, cw);
w = gm[0]; h = gm[1];
dx = Math.round(x - gm[2]); dy = Math.round(y - gm[3]);
if (d && d.img && d.cellW === w && d.cellH === h && s41DispCellReady(d, i, 0)) {
src = d.img; sx = i * w; sw = w; sh = h; s41DispBlitSource = 'record';
}
else if (cacheable) {
if (d && d.img && d.cellW === w && d.cellH === h) { dw = d; s41DispWantCells(rec, d, 0, i); }
src = s41DispLateCell(rec, i, w, h, 0);
s41DispBlitSource = src ? 'late' : 'direct';
if (!src) { s41DispWantLateCell(rec, i, w, h, 0); src = s41DispScratch(rec, i, w, h); }
if (!s41DispLateWasHit) s41DispDirectCells += 1;
sx = 0; sw = w; sh = h; d = null;
}
else {
src = rec.img; sx = i * rec.cell[0]; sw = rec.cell[0]; sh = rec.cell[1]; d = null;
s41DispBlitSource = 'direct';
}
if (flip) { left = Math.round(x - w + gm[2]); pivot = (dx + w + left) / 2; } else { left = dx; }
if (rec.rim) {
if (d && d.rim && d.rimW === w && d.rimH === h && s41DispCellReady(d, i, 1)) {
rim = d.rim; rimSx = i * w; rimCell = null; rimOne = true;
}
else if (!cacheable) {
rim = rec.rim; rimSx = i * rec.cell[0]; rimCell = rec.cell; rimOne = false;
}
else {
var dm = d || dw;
if (dm && rec.rim && !rec.dispRimDead && (dm.rim || rec.dispRimReady)) s41DispWantCells(rec, dm, 1, i);
rim = s41DispLateCell(rec, i, w, h, 1);
if (!rim) { s41DispWantLateCell(rec, i, w, h, 1); rim = s41DispRimScratch(rec, i, w, h); }
if (!s41DispLateWasHit) s41DispDirectRimCells += 1;
rimSx = 0; rimCell = null; rimOne = true;
}
}
} else {
var k = s / s41TileBoardPx();
var cb = rec.cellBoard || rec.cell, rb = rec.rootBoard || rec.root;
src = rec.img; sw = rec.cell[0]; sh = rec.cell[1]; sx = i * sw;
w = cb[0] * k; h = cb[1] * k;
dx = x - rb[0] * k; dy = y - rb[1] * k; left = dx;
rim = rec.rim; rimSx = sx; rimCell = rec.cell;
}
ctx.save();
if (flip) { ctx.translate(pivot, 0); ctx.scale(-1, 1); ctx.translate(-pivot, 0); }
ctx.drawImage(src, sx, 0, sw, sh, dx, dy, w, h);
if (rim && !layersOff) {
s41LavaRim(ctx, rim, rimSx, 0, rimCell, dx, dy, w, h, cell, bounceMul, flip, rimOne);
}
ctx.restore();
s41RectScratch[0] = left; s41RectScratch[1] = dy; s41RectScratch[2] = w; s41RectScratch[3] = h;
return s41RectScratch;
}
function s41LavaRim(ctx, rim, sx, sy, cellWH, dx, dy, w, h, cell, mul, flip, oneToOne) {
if (lavaBounceOff || !rim || !cell) return;
var lb = lavaBounceAt(cell[0], cell[1]);
if (lb.s <= 0) return;
var pax = planeAxes(cell[0], cell[1]);
var vx = pax.ex[0] * lb.dx + pax.ey[0] * lb.dy;
var vy = pax.ex[1] * lb.dx + pax.ey[1] * lb.dy;
var horiz = Math.abs(vx) >= Math.abs(vy);
var sgn = horiz ? (vx >= 0 ? 1 : -1) : (vy >= 0 ? 1 : -1);
if (flip && horiz) sgn = -sgn;
var n = LAVA_BOUNCE_BANDS.length;
var ga = ctx.globalAlpha;
for (var k = 0; k < n; k++) {
var a = ga * S41_RIM_ALPHA * lavaBounceFlicker(play.clockMs) * lb.s *
LAVA_BOUNCE_BANDS[k] * (mul === undefined ? 1 : mul);
if (a <= 0.002) continue;
var t0 = k / n, t1 = (k + 1) / n;
var bx = dx, by = dy, bw = w, bh = h, ssx, ssy, ssw, ssh;
if (oneToOne) {
var q0 = Math.round((horiz ? w : h) * t0), q1 = Math.round((horiz ? w : h) * t1);
if (q1 <= q0) continue;
if (horiz) { bw = q1 - q0; bx = sgn > 0 ? dx + w - q1 : dx + q0; }
else { bh = q1 - q0; by = sgn > 0 ? dy + h - q1 : dy + q0; }
ssx = sx + (bx - dx); ssy = sy + (by - dy); ssw = bw; ssh = bh;
} else {
if (horiz) { bx = sgn > 0 ? dx + w * (1 - t1) : dx + w * t0; bw = w / n; }
else { by = sgn > 0 ? dy + h * (1 - t1) : dy + h * t0; bh = h / n; }
ssx = sx + (bx - dx) / w * cellWH[0]; ssy = sy + (by - dy) / h * cellWH[1];
ssw = bw / w * cellWH[0]; ssh = bh / h * cellWH[1];
}
ctx.globalAlpha = a;
ctx.drawImage(rim, ssx, ssy, ssw, ssh, bx, by, bw, bh);
}
ctx.globalAlpha = ga;
}
function s41BlinkOverlay(ctx, rec, n, x, y, s, flip, rect) {
if (!rec || !rec.img || !rect) return;
var i = ((n % rec.frames) + rec.frames) % rec.frames;
var d = null;
s41DispWantFrame = i;
rec.dispWantFrame = i;
s41DispInBlit = true;
try { d = s41Display(rec, s); } finally { s41DispInBlit = false; }
var src, sx, sw, sh, w, h, dx, dy, rx, ry, pivot = x;
var cw = s41DispBlitW(rec, s);
var cacheable = cw > 0 && s41DispWants(rec, cw);
if (cw > 0) {
var gm = s41DispGeom(rec, cw);
w = gm[0]; h = gm[1];
dx = Math.round(x - gm[2]); dy = Math.round(y - gm[3]); rx = gm[4]; ry = gm[5];
if (d && d.img && d.cellW === w && d.cellH === h && s41DispCellReady(d, i, 0)) { src = d.img; sx = i * w; }
else if (cacheable) {
if (d && d.img && d.cellW === w && d.cellH === h) s41DispWantCells(rec, d, 0, i);
src = s41DispLateCell(rec, i, w, h, 0);
if (!src) { s41DispWantLateCell(rec, i, w, h, 0); src = s41DispScratch(rec, i, w, h); }
if (!s41DispLateWasHit) s41DispDirectCells += 1;
sx = 0;
}
else { src = rec.img; sx = i * rec.cell[0]; }
sw = cacheable ? w : rec.cell[0]; sh = cacheable ? h : rec.cell[1];
if (flip) pivot = (dx + w + Math.round(x - w + gm[2])) / 2;
} else {
var k = s / s41TileBoardPx();
var cb = rec.cellBoard || rec.cell, rb = rec.rootBoard || rec.root;
src = rec.img; sw = rec.cell[0]; sh = rec.cell[1]; sx = i * sw;
w = cb[0] * k; h = cb[1] * k;
dx = x - rb[0] * k; dy = y - rb[1] * k; rx = k; ry = k;
}
ctx.save();
if (flip) { ctx.translate(pivot, 0); ctx.scale(-1, 1); ctx.translate(-pivot, 0); }
ctx.beginPath();
ctx.rect(dx + rect[0] * rx, dy + rect[1] * ry, rect[2] * rx, rect[3] * ry);
ctx.clip();
ctx.drawImage(src, sx, 0, sw, sh, dx, dy, w, h);
ctx.restore();
}
function s41Shadow(ctx, x, y, s, sizeFrac) {
var f = sizeFrac === undefined ? 1 : sizeFrac;
ctx.fillStyle = PLAYER_SHADOW_FILL;
ctx.beginPath();
ctx.ellipse(x, y + PLAYER_SHADOW_RY_CELLS * f * s,
PLAYER_SHADOW_RX_CELLS * s * f, PLAYER_SHADOW_RY_CELLS * s * f, 0, 0, TAU);
ctx.fill();
}
function s41IdleFrame(rec, hz, phaseRad) {
if (!rec) return 0;
if (prefersReducedMotionXL()) return 0;
return CS41().loopFrame(rec, play.clockMs / 1000, hz, phaseRad);
}
var LAVA_BOUNCE_RGB = '#ff6a2a';
var LAVA_BOUNCE_ALPHA = 0.45;
var LAVA_BOUNCE_FLICKER_DEPTH = 0.15;
var lavaFlickerOff = false;
var LAVA_BOUNCE_FLICKER_HARMONIC = 6;
var LAVA_BOUNCE_FLICKER_FAST_W = 0.65;
var LAVA_BOUNCE_FLICKER_SLOW_W = 0.35;
var LAVA_BREATH_PERIOD_MS_XL = 4200;
function lavaBounceFlicker(t) {
if (lavaFlickerOff || prefersReducedMotionXL()) return 1;
var P = LAVA_BREATH_PERIOD_MS_XL;
var fast = Math.cos(TAU * t * LAVA_BOUNCE_FLICKER_HARMONIC / P);
var slow = -Math.cos(TAU * t / P);
return 1 + LAVA_BOUNCE_FLICKER_DEPTH *
(LAVA_BOUNCE_FLICKER_FAST_W * fast + LAVA_BOUNCE_FLICKER_SLOW_W * slow);
}
var LAVA_BOUNCE_REACH_CELLS = 2.2;
var LAVA_BOUNCE_BANDS = [1.0, 0.45, 0.0];
var LAVA_BOUNCE_NORM = 3.2;
var ROPE_LAVA_BOUNCE_MUL = 0.55;
var PLAYER_LAVA_BOUNCE_MUL = 0.40;
var TIK_RUN_CELLS_PER_S = 28.0;
var TIK_STRIKE_MS = 180;
var TIK_FLASH_RGB = '255,120,60';
var TIK_FLASH_ALPHA = 0.55;
var GHOST_DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
var GHOST_LEAN_MS = 250;
var GHOST_EYES_LEAD_MS = 83;
var GHOST_LEAN_DEG = 12;
var GHOST_LEAN_STRETCH = 0.06;
var GHOST_PHASE_OFFSET_FRAMES = 3;
var GHOST_BREATH_PHASE_RAD = 1.7;
var GHOST_CLIPS = ['taunt', 'sprint', 'strike', 'spook'];
var GHOST_CLIP_FRAMES = { taunt: 30, sprint: 12, strike: 12, spook: 24 };
var GHOST_CLIP_MANIFEST = function (c, clip) { return 'assets/ghost-clips/' + c + '/' + clip + '/manifest.json'; };
var GHOST_SPRINT_LOOP_MS = 500;
var GHOST_CLIP_SRC = function (c, clip, k) { return 'assets/ghost-clips/' + c + '/' + clip + '/small_' + k + '.png'; };
var GHOST_TAUNT_MS = 1250;
var GHOST_SPOOK_MS = 1000;
var GHOST_STRIKE_CLIP_MS = 500;
var GHOST_TAUNT_EVERY = 23;
var GHOST_SPOOK_CELLS = 1;
var GHOST_SPOOK_COOLDOWN_MS = 5200;
var GHOST_JUNCTION_MS = 120;
var GHOST_JUNCTION_SQUASH = 0.12;
var GHOST_JUNCTION_STRETCH = 0.08;
var PLAYER_SPEED_CELLS_PER_S = 7.2;
var MAX_FRAME_MS = 50;
var HUNTER_SPAWN_DIST = 11;
var HUNTER_STEP_MS = 62;
var HUNTER_WITHDRAW_CELLS = 7;
var HUNTER_APPROACH_MS = (HUNTER_SPAWN_DIST - 1) * HUNTER_STEP_MS;
var HUNTER_WITHDRAW_MS = HUNTER_WITHDRAW_CELLS * HUNTER_STEP_MS;
var SEARCH_SCRIPT_ONE_IN = 4;
var HUNTER_SEARCH_MS = 350;
var NOBODY_HERE_TEXT = 'NOBODY HERE';
var SPAWN_COL = 28, SPAWN_ROW = 23;
var SPAWN = (B.MAP.spawn && Number.isInteger(B.MAP.spawn.x))
? [B.MAP.spawn.x, B.MAP.spawn.y] : [SPAWN_COL, SPAWN_ROW];
var TUNNEL_ROWS = (function () {
var out = Object.create(null);
for (var j = 0; j < ROWS; j++) {
if (B.laneAt(0, j) && B.laneAt(COLS - 1, j)) out[j] = true;
}
return out;
})();
var DIRS = {
left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1],
};
var BFS_DIRS = [[0, -1], [-1, 0], [0, 1], [1, 0]];
var round = RD.makeState();
var play = {
col: SPAWN[0], row: SPAWN[1],
dir: null,
want: null,
prog: 0,
facing: PLAYER_FACING_AT_SPAWN,
walkCells: 0,
eaten: new Uint8Array(COLS * ROWS),
stalled: false,
hunter: null,
ropeCell: null, ropeNeighbourCell: null,
meterBps: 0n,
hudHold: null,
tik: null,
wasMoving: false, moveEdgeMs: -1e9,
hitAtMs: -1e9,
celebrateAtMs: -1e9,
ghostsHidden: false,
ghosts: null,
tikCount: 0,
preDotHud: null,
boardGen: 0,
banner: '',
clockMs: 0,
manual: false,
tunnelWraps: 0,
eatCalls: 0,
grabAsks: 0,
};
var needsPaint = null;
function cellPx(col, row) {
var s = B.cellSize(col, row);
return Math.min(s[0], s[1]);
}
function nextCell(col, row, d) {
var nc = col + d[0], nr = row + d[1];
if (nr < 0 || nr >= ROWS) return null;
var wrapped = false;
if (nc < 0 || nc >= COLS) {
if (!TUNNEL_ROWS[nr]) return null;
nc = nc < 0 ? COLS - 1 : 0;
wrapped = true;
}
if (!B.isWalkable(nc, nr)) return null;
return [nc, nr, wrapped];
}
function appendixOpen() {
return play.ropeCell !== null && RD.ropeIsLive(round);
}
function playerNextCell(col, row, d) {
var n = nextCell(col, row, d);
if (n) return n;
if (!appendixOpen()) return null;
var nc = col + d[0], nr = row + d[1];
if (nc === play.ropeCell[0] && nr === play.ropeCell[1]) return [nc, nr, false];
return null;
}
function canGo(d) { return d ? playerNextCell(play.col, play.row, d) !== null : false; }
function screenPos() {
var here = B.cellToScreen(play.col, play.row);
if (!play.dir || play.prog <= 0) return here;
var n = playerNextCell(play.col, play.row, play.dir);
if (!n) return here;
if (n[2]) {
var s = cellPx(play.col, play.row);
return [here[0] + play.dir[0] * s * play.prog, here[1] + play.dir[1] * s * play.prog];
}
var there = B.cellToScreen(n[0], n[1]);
return [here[0] + (there[0] - here[0]) * play.prog, here[1] + (there[1] - here[1]) * play.prog];
}
var REPAINT_ON = {
commit: 1, 'rope-drop': 1, whole: 1,
relight: 1, buster: 1, cashout: 1, bust: 1, reset: 1,
};
var unsubscribeRound = RD.subscribe(function (s, evt) {
if (s !== round) return;
switch (evt.type) {
case 'commit':
resetWalker();
play.eaten = new Uint8Array(COLS * ROWS);
play.boardGen += 1;
play.banner = '';
play.meterBps = 0n;
break;
case 'dot':
play.meterBps = evt.multiplierBps;
if (evt.verb && evt.verb.indexOf('tik') >= 0) onTik();
break;
case 'rope-drop':
play.ropeCell = [evt.cell[0], evt.cell[1]];
play.ropeNeighbourCell = ropeNeighbourCellFor(play.ropeCell);
play.ropeDropAtMs = play.clockMs;
break;
case 'whole':
break;
case 'relight':
play.eaten = new Uint8Array(COLS * ROWS);
play.boardGen += 1;
break;
case 'buster':
onBuster(evt);
break;
case 'cashout':
if (!play.hunter) {
play.banner = round.outcome.cappedOut ? 'CAP · 5000.000x' : 'CASHED OUT';
play.celebrateAtMs = play.clockMs;
}
break;
case 'bust':
break;
default: break;
}
if (REPAINT_ON[evt.type] && needsPaint) needsPaint();
}, round);
function bfsFromPlayer(col, row) {
var n = COLS * ROWS;
var dist = new Int32Array(n), prev = new Int32Array(n), queue = new Int32Array(n);
var i;
for (i = 0; i < n; i++) { dist[i] = -1; prev[i] = -1; }
var head = 0, tail = 0, start = row * COLS + col;
dist[start] = 0; queue[tail++] = start;
while (head < tail) {
var cur = queue[head++];
var c = cur % COLS, r = (cur - c) / COLS;
for (var k = 0; k < BFS_DIRS.length; k++) {
var step = nextCell(c, r, BFS_DIRS[k]);
if (!step) continue;
var idx = step[1] * COLS + step[0];
if (dist[idx] >= 0) continue;
dist[idx] = dist[cur] + 1;
prev[idx] = cur;
queue[tail++] = idx;
}
}
return { dist: dist, prev: prev };
}
function publicIndex(dot, modulo, salt) {
var hex = (round.audit && round.audit.serverSeedHashHex)
? String(round.audit.serverSeedHashHex) : '';
var h = 2166136261, i;
for (i = 0; i < hex.length; i++) h = Math.imul(h ^ hex.charCodeAt(i), 16777619) >>> 0;
if (salt) for (i = 0; i < salt.length; i++) h = Math.imul(h ^ salt.charCodeAt(i), 16777619) >>> 0;
var k = dot | 0;
for (i = 0; i < 4; i++) h = Math.imul(h ^ ((k >>> (i * 8)) & 255), 16777619) >>> 0;
h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0;
h ^= h >>> 13; h = Math.imul(h, 3266489917) >>> 0;
h ^= h >>> 16;
return (h >>> 0) % modulo;
}
function pathFromPrev(bfs, fromCol, fromRow) {
var path = [];
for (var cur = fromRow * COLS + fromCol; cur >= 0; cur = bfs.prev[cur]) {
var c = cur % COLS;
path.push([c, (cur - c) / COLS]);
}
return path;
}
function hunterWalk(dot, targetCol, targetRow, salt) {
var tc = targetCol === undefined ? play.col : targetCol;
var tr = targetRow === undefined ? play.row : targetRow;
var bfs = bfsFromPlayer(tc, tr), d = bfs.dist;
var ring = [], maxD = 0, i, j, idx;
for (j = 0; j < ROWS; j++) for (i = 0; i < COLS; i++) {
idx = j * COLS + i;
if (d[idx] < 0) continue;
if (d[idx] > maxD) maxD = d[idx];
if (d[idx] === HUNTER_SPAWN_DIST) ring.push(idx);
}
var fellBack = false;
if (!ring.length && maxD > 0) {
fellBack = true;
for (j = 0; j < ROWS; j++) for (i = 0; i < COLS; i++) {
idx = j * COLS + i;
if (d[idx] === maxD) ring.push(idx);
}
}
if (!ring.length) {
return { path: [[tc, tr], [tc, tr]], fellBack: true, ringSize: 0 };
}
var pick = ring[publicIndex(dot, ring.length, salt)];
var pc = pick % COLS, pr = (pick - pc) / COLS;
var path = pathFromPrev(bfs, pc, pr);
return { path: path, fellBack: fellBack, ringSize: ring.length };
}
function pickScript(dot) {
return publicIndex(dot, SEARCH_SCRIPT_ONE_IN, 'script') === 0;
}
function pickSearchCell(dot, bfsPlayer) {
var d = bfsPlayer.dist, cand = [], i, j, idx;
for (j = 0; j < ROWS; j++) for (i = 0; i < COLS; i++) {
idx = j * COLS + i;
if (d[idx] >= 2) cand.push(idx);
}
if (!cand.length) return null;
var pick = cand[publicIndex(dot, cand.length, 'search')];
var c = pick % COLS;
return [c, (pick - c) / COLS];
}
function buildWalk(dot, forceScript) {
var wantsB = forceScript ? forceScript === 'B' : pickScript(dot);
if (wantsB) {
var bfsPlayer = bfsFromPlayer(play.col, play.row);
var ss = pickSearchCell(dot, bfsPlayer);
if (ss) {
var leg1 = hunterWalk(dot, ss[0], ss[1], 'searchring');
var leg2 = pathFromPrev(bfsPlayer, ss[0], ss[1]);
var app1 = leg1.path.length - 1;
var app2 = Math.max(0, leg2.length - 2);
return {
script: 'B',
path: leg1.path, approachSteps: app1, approachMs: app1 * HUNTER_STEP_MS,
withdrawSteps: Math.min(HUNTER_WITHDRAW_CELLS, app1),
fellBack: leg1.fellBack, ringSize: leg1.ringSize,
searchCell: ss,
path2: leg2, approachSteps2: app2, approachMs2: app2 * HUNTER_STEP_MS,
};
}
}
var walk = hunterWalk(dot);
var approachSteps = Math.max(0, walk.path.length - 2);
return {
script: 'A',
path: walk.path, approachSteps: approachSteps, approachMs: approachSteps * HUNTER_STEP_MS,
withdrawSteps: Math.min(HUNTER_WITHDRAW_CELLS, approachSteps),
fellBack: walk.fellBack, ringSize: walk.ringSize,
searchCell: null, path2: null, approachSteps2: 0, approachMs2: 0,
};
}
function hunterSegment(h) {
var a, b, k, i, path, n;
var step = HUNTER_STEP_MS;
var onLeg2 = h.script === 'B' && (h.stage === 'approach2' || h.stage === 'lunge' || h.stage === 'caught');
path = onLeg2 ? h.path2 : h.path;
n = onLeg2 ? h.approachSteps2 : h.approachSteps;
if (h.stage === 'approach' || h.stage === 'approach2') {
k = h.t / step;
i = Math.floor(k);
if (i >= n) { a = path[n]; b = null; k = 0; } else { a = path[i]; b = path[i + 1]; k -= i; }
} else if (h.stage === 'search') {
a = path[n]; b = null; k = 0;
} else if (h.stage === 'lunge') {
a = path[n]; b = path[n + 1]; k = Math.min(1, h.t / step);
} else if (h.stage === 'withdraw') {
k = h.t / step;
i = Math.floor(k);
if (i >= h.withdrawSteps) { a = path[n - h.withdrawSteps]; b = null; k = 0; }
else { a = path[n - i]; b = path[n - i - 1]; k -= i; }
} else {
a = path[n + 1]; b = null; k = 0;
}
if (!b) return { a: a, b: null, p: 0, d: [0, 0], wrapped: false };
var dx = b[0] - a[0], dy = b[1] - a[1];
if (dx > 1) return { a: a, b: b, p: k, d: [-1, 0], wrapped: true };
if (dx < -1) return { a: a, b: b, p: k, d: [1, 0], wrapped: true };
return { a: a, b: b, p: k, d: [dx, dy], wrapped: false };
}
function onBuster(evt) {
play.prog = 0;
play.stalled = false;
play.hudHold = play.preDotHud || readout();
var w = buildWalk(evt.dot, evt.forceScript);
play.hunter = {
dot: evt.dot,
target: [play.col, play.row],
script: w.script,
path: w.path,
approachSteps: w.approachSteps,
approachMs: w.approachMs,
withdrawSteps: w.withdrawSteps,
fellBack: w.fellBack,
ringSize: w.ringSize,
searchCell: w.searchCell,
path2: w.path2,
approachSteps2: w.approachSteps2,
approachMs2: w.approachMs2,
stage: 'approach',
t: 0,
__sealedFake: !!evt.fake,
__revealReads: 0,
__revealedAtMs: -1,
};
}
function resolveHunter(h) {
h.__revealReads += 1;
h.__revealedAtMs = h.t;
var wasFake = h.__sealedFake === true;
h.__sealedFake = 'read';
play.hudHold = null;
h.t = 0;
if (h.script === 'B') {
h.stage = wasFake ? 'withdraw' : 'approach2';
} else {
h.stage = wasFake ? 'withdraw' : 'lunge';
}
if (h.stage === 'lunge') aimLunge(h);
}
function aimLunge(h) {
var onLeg2 = h.script === 'B';
var path = onLeg2 ? h.path2 : h.path;
var n = onLeg2 ? h.approachSteps2 : h.approachSteps;
if (path && path.length > n + 1) path[n + 1] = [play.col, play.row];
}
function hunterPos(h) {
var g = hunterSegment(h);
var here = B.cellToScreen(g.a[0], g.a[1]);
if (!g.b) return here;
var s = cellPx(g.a[0], g.a[1]);
if (g.wrapped) return [here[0] + g.d[0] * s * g.p, here[1] + g.d[1] * s * g.p];
var there = B.cellToScreen(g.b[0], g.b[1]);
return [here[0] + (there[0] - here[0]) * g.p, here[1] + (there[1] - here[1]) * g.p];
}
function updateHunter(dtMs) {
var h = play.hunter;
if (!h) return;
h.t += dtMs;
if (h.stage === 'approach') {
if (h.t >= h.approachMs) {
h.t = h.approachMs;
if (h.script === 'B') {
h.stage = 'search'; h.t = 0;
play.banner = NOBODY_HERE_TEXT;
} else {
resolveHunter(h);
}
}
} else if (h.stage === 'search') {
if (h.t >= HUNTER_SEARCH_MS) { h.t = HUNTER_SEARCH_MS; resolveHunter(h); }
} else if (h.stage === 'approach2') {
if (h.t >= h.approachMs2) { h.t = h.approachMs2; h.stage = 'lunge'; h.t = 0; aimLunge(h); }
} else if (h.stage === 'lunge') {
if (h.t >= HUNTER_STEP_MS) { h.stage = 'caught'; h.t = 0; play.banner = 'THE BUSTER GOT YOU'; }
} else if (h.stage === 'withdraw') {
if (h.t >= h.withdrawSteps * HUNTER_STEP_MS) {
play.hunter = null;
if (play.banner === NOBODY_HERE_TEXT) play.banner = '';
}
}
}
function consumeHere() {
var idx = play.row * COLS + play.col;
var g = B.pelletAt(play.col, play.row);
if (play.eaten[idx] || (g !== 'o' && g !== 'O')) { play.stalled = false; return true; }
if (g === 'O') {
RD.eatPowerPellet(round);
play.eaten[idx] = 1;
play.stalled = false;
return true;
}
play.eatCalls += 1;
play.preDotHud = readout();
var gen = play.boardGen;
var verb = RD.eatDot(round);
play.preDotHud = null;
if (verb === 'stall') {
play.stalled = true;
RD.pumpTapes(round);
return false;
}
play.stalled = false;
if (verb === 'ignored') return true;
if (play.boardGen === gen) play.eaten[idx] = 1;
return true;
}
function onArrive() {
if (play.ropeCell && play.col === play.ropeCell[0] && play.row === play.ropeCell[1]) {
play.grabAsks += 1;
RD.grabRope(round);
}
}
function roundRunning() {
return round.phase.kind === 'runup' || round.phase.kind === 'game';
}
function stepMovement(dtMs) {
var held = !!play.hunter;
if (!roundRunning()) return;
if (play.stalled && !held) {
if (!consumeHere()) return;
onArrive();
if (play.hunter) return;
}
var budget = PLAYER_SPEED_CELLS_PER_S * (dtMs / 1000);
var guard = 0;
while (budget > 0 && guard++ < 4096) {
if (!play.dir) {
if (canGo(play.want)) { play.dir = play.want; play.prog = 0; }
else return;
}
var need = 1 - play.prog;
if (budget < need) { play.prog += budget; play.walkCells = (play.walkCells + budget) % WALK_CELLS_WRAP; return; }
budget -= need; play.walkCells = (play.walkCells + need) % WALK_CELLS_WRAP;
var n = playerNextCell(play.col, play.row, play.dir);
if (!n) { play.dir = null; play.prog = 0; return; }
play.col = n[0]; play.row = n[1]; play.prog = 0;
if (n[2]) play.tunnelWraps += 1;
if (!held) {
if (!consumeHere()) return;
onArrive();
if (play.hunter) return;
if (!roundRunning()) { play.dir = null; return; }
}
if (play.want && play.want !== play.dir && canGo(play.want)) play.dir = play.want;
if (!canGo(play.dir)) { play.dir = null; play.prog = 0; return; }
}
}
function update(dtMs) {
if (!(dtMs > 0)) return;
if (dtMs > MAX_FRAME_MS) dtMs = MAX_FRAME_MS;
play.clockMs += dtMs;
updateHunter(dtMs);
stepMovement(dtMs);
updateGhosts(dtMs);
var movingNow = !!play.dir && roundRunning();
if (movingNow !== play.wasMoving) { play.wasMoving = movingNow; play.moveEdgeMs = play.clockMs; }
}
function animating() {
if (play.manual) return false;
if (play.hunter && play.hunter.stage !== 'caught') return true;
if (play.tik) return true;
if (play.ghosts && roundRunning()) return true;
var cheer = play.clockMs - play.celebrateAtMs;
if (cheer >= 0 && cheer < CLIP_MS) return true;
return roundRunning();
}
function ropeNeighbourCellFor(cell) {
var d = [[-1, 0], [1, 0], [0, -1], [0, 1]], found = null;
for (var i = 0; i < d.length; i++) {
var x = cell[0] + d[i][0], y = cell[1] + d[i][1];
if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
if (!B.laneAt(x, y)) continue;
if (found) return found;
found = [x, y];
}
return found;
}
function formatUnits(v) {
var neg = v < 0n;
if (neg) v = -v;
var D = XL.LAMPORTS_PER_UNIT;
var whole = v / D;
var cents = (v % D) * 100n / D;
return (neg ? '-' : '') + whole.toString() + '.' + cents.toString().padStart(2, '0');
}
function readout() {
return {
phase: round.phase.kind,
multiplierBps: RD.meterBps(round),
meterBps: play.meterBps,
valueLamports: RD.liveValueLamports(round),
balanceLamports: round.balanceLamports,
wagerLamports: round.wagerLamports,
dotsLeft: round.dotsLeftOnBoard,
dotsEaten: round.dotsEaten,
boardsCleared: round.boardsCleared,
pelletsThisBoard: round.pelletsEatenThisBoard,
pelletsLeftOnBoard: round.pelletsLeftOnBoard,
pelletsEatenThisRound: round.pelletsEaten,
ropeLive: RD.ropeIsLive(round),
whole: RD.isWhole(round),
};
}
function hud() { return play.hudHold || readout(); }
function disc(ctx, x, y, r, fill) {
ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill();
}
function ring(ctx, x, y, r, w, stroke) {
ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
ctx.lineWidth = w; ctx.strokeStyle = stroke; ctx.stroke();
}
function roundRectPath(ctx, x, y, w, h, r) {
ctx.beginPath();
ctx.moveTo(x + r, y);
ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
ctx.closePath();
}
var art = {
rope: null, ropeReady: false,
ropeDropRaw: null, ropeHangRaw: null,
ropeDropLiveRaw: null, ropeHangLiveRaw: null,
ropeDrop: { dead: null, live: null },
ropeHang: { dead: null, live: null },
sign: null, signReady: false,
fontReady: false,
deadSprite: null, liveSprite: null,
hunterRaw: { U: null, D: null, L: null, R: null },
hunter: { U: null, D: null, L: null, R: null },
hunterLoaded: 0,
loomRaw: { U: null, D: null, L: null, R: null },
loom: { U: null, D: null, L: null, R: null },
loomLoaded: 0,
hclipRaw: {}, hclip: {}, hclipLoaded: 0,
clipRaw: {}, clip: {}, clipLoaded: 0,
ghost: {},
ghostLoaded: 0,
ghostClip: {},
ghostClipLoaded: 0,
ghostClipManifests: 0,
playerRaw: { U: null, D: null, L: null, R: null },
player: { U: null, D: null, L: null, R: null },
playerLoaded: 0,
playerHot: { U: null, D: null, L: null, R: null },
clipHot: {},
playerWarm: { U: null, D: null, L: null, R: null },
hunterWarm: { U: null, D: null, L: null, R: null },
loomWarm: { U: null, D: null, L: null, R: null },
ghostWarm: {},
};
function playerArtReady() { return art.playerLoaded >= PLAYER_ART_KEYS.length; }
function loadImage(what, src, onReady) {
var img = new root.Image();
img.onload = function () { onReady(); if (needsPaint) needsPaint(); };
img.onerror = function () {
console.error('swoobah-xlplay: could not load the ' + what + ' art (' + src +
') — the board falls back to its placeholder for that layer');
};
img.src = src;
return img;
}
function loadArt() {
if (!root.document || typeof root.Image !== 'function') return false;
art.ropeDropRaw = loadImage('rope drop', ROPE_ART_DROP_SRC, function () { buildLitSprites(); });
art.ropeHangRaw = loadImage('rope hang', ROPE_ART_HANG_SRC, function () { buildLitSprites(); });
art.ropeDropLiveRaw = loadImage('rope drop live', ROPE_ART_DROP_LIVE_SRC, function () { buildLitSprites(); });
art.ropeHangLiveRaw = loadImage('rope hang live', ROPE_ART_HANG_LIVE_SRC, function () { buildLitSprites(); });
PLAYER_ART_KEYS.forEach(function (k) {
art.hunterRaw[k] = loadImage('hunter walk_' + k, HUNTER_ART_SRC[k], function () {
buildHunterSprite(k);
});
art.loomRaw[k] = loadImage('hunter loom walk_' + k, HUNTER_LOOM_SRC[k], function () {
buildLoomSprite(k);
});
});
HUNTER_CLIPS.forEach(function (clip) {
art.hclipRaw[clip] = { U: null, D: null, L: null, R: null }; art.hclip[clip] = { U: null, D: null, L: null, R: null };
PLAYER_ART_KEYS.forEach(function (k) {
art.hclipRaw[clip][k] = loadImage('hunter ' + clip + ' ' + k, HUNTER_CLIP_SRC(clip, k), function () { buildHunterClipSprite(clip, k); });
});
});
PLAYER_CLIPS.forEach(function (clip) {
art.clipRaw[clip] = { U: null, D: null, L: null, R: null }; art.clip[clip] = { U: null, D: null, L: null, R: null };
PLAYER_ART_KEYS.forEach(function (k) {
art.clipRaw[clip][k] = loadImage('player ' + clip + ' ' + k, PLAYER_CLIP_SRC(clip, k), function () { buildClipSprite(clip, k); });
});
});
GHOST_COLOURS.forEach(function (c) {
art.ghost[c] = { U: null, D: null, L: null, R: null };
art.ghostWarm[c] = { U: null, D: null, L: null, R: null };
PLAYER_ART_KEYS.forEach(function (k) {
var im = loadImage('ghost ' + c + ' ' + k, GHOST_ART_SRC(c, k), function () {
art.ghost[c][k] = im; art.ghostLoaded += 1;
litSprite(im, LAVA_BOUNCE_RGB, 1, 'source-atop',
'ghost warm ' + c + ' ' + k, function (v) { art.ghostWarm[c][k] = v; });
});
});
art.ghostClip[c] = {};
GHOST_CLIPS.forEach(function (clip) {
art.ghostClip[c][clip] = { U: null, D: null, L: null, R: null };
PLAYER_ART_KEYS.forEach(function (k) {
var gi = loadImage('ghost ' + c + ' ' + clip + ' ' + k, GHOST_CLIP_SRC(c, clip, k),
function () { art.ghostClip[c][clip][k] = gi; art.ghostClipLoaded += 1; });
});
});
});
GHOST_CLIPS.forEach(function (clip) {
var done = function () { art.ghostClipManifests += 1; if (needsPaint) needsPaint(); };
if (typeof root.fetch !== 'function') { done(); return; }
root.fetch(GHOST_CLIP_MANIFEST(GHOST_COLOURS[0], clip), { cache: 'no-store' })
.then(function (r) { return r.ok ? r.json() : null; })
.then(function (m) { if (m && m.frames > 0) GHOST_CLIP_FRAMES[clip] = m.frames | 0; done(); },
function () { done(); });
});
art.sign = loadImage('cash-out sign', SIGN_ART_SRC, function () { art.signReady = true; });
PLAYER_ART_KEYS.forEach(function (k) {
art.playerRaw[k] = loadImage('player walk_' + k, PLAYER_ART_SRC[k], function () {
buildPlayerSprite(k);
});
});
if (typeof root.FontFace === 'function' && root.document.fonts) {
var face = new root.FontFace(SIGN_FONT_FAMILY, 'url(' + SIGN_FONT_SRC + ')');
face.load().then(function (f) {
root.document.fonts.add(f);
art.fontReady = true;
if (needsPaint) needsPaint();
}, function () {
console.warn('swoobah-xlplay: could not load ' + SIGN_FONT_SRC +
' — the sign falls back to the system sans');
});
}
if (s41()) s41Load();
return true;
}
function litCanvas(img, colour, alpha, mode) {
var c = root.document.createElement('canvas');
c.width = img.naturalWidth; c.height = img.naturalHeight;
var g = c.getContext('2d');
g.drawImage(img, 0, 0);
g.globalCompositeOperation = mode;
g.globalAlpha = alpha;
g.fillStyle = colour;
g.fillRect(0, 0, c.width, c.height);
if (mode !== 'source-atop') {
g.globalCompositeOperation = 'destination-in';
g.globalAlpha = 1;
g.drawImage(img, 0, 0);
}
return c;
}
var LIT_RETRY_MS = 80, LIT_RETRIES = 60;
function litSprite(img, colour, alpha, mode, label, assign) {
var attempt = 0;
function build() {
var c = litCanvas(img, colour, alpha, mode);
var ok = true;
try { ok = c.getContext('2d').getImageData(0, 0, 1, 1).data[3] === 0; } catch (e) { ok = true; }
if (ok) { exportSprite(c, label, assign); return; }
attempt += 1;
if (attempt > LIT_RETRIES) { console.error('swoobah-xlplay: the ' + label + ' sheet never decoded — drawing it unlit-checked'); exportSprite(c, label, assign); return; }
root.setTimeout(build, LIT_RETRY_MS);
}
if (typeof img.decode === 'function') { img.decode().then(build, build); } else { build(); }
}
var TOUCH_LABEL = /^(dead|live) rope |^player (hot )?hit /;
var TOUCH_PER_CADENCE = 4, TOUCH_MAX_PER_PAINT = 12;
var TOUCH_CADENCE_MS = 16, TOUCH_REVISIT_MS = 64;
var TOUCH_SRC = 256, TOUCH_DST = 64;
var touchSet = [], touchLabels = [], touchByLabel = {}, touchLastMs = 0, touchMaxMs = 0, touchDraws = 0, touchPaints = 0, touchLastDraws = 0, touchLastBatch = 0, touchCursor = 0, touchLastSlot = null, touchActive = false, touchWarmRemaining = 0, touchLastLabels = [], touchLastClockMs = 0;
var TOUCH_WARM_PER_PAINT = 3;
var TOUCH_WARM_MAX_SWEEPS = 2;
var touchWarmCovered = {}, touchWarmCount = 0, touchWarmNext = 0, touchWarmSweeps = 0, touchLastWindows = 0, touchWindow = 0;
function touchWarmReset() { touchWarmCovered = {}; touchWarmCount = 0; touchWarmNext = 0; touchWarmSweeps = 0; touchWarmRemaining = touchSet.length; }
var touchQuery = root.location ? root.location.search || '' : '';
var touchOff = /[?&]touch=off(&|$)/.test(touchQuery);
function touchSheet(img, label) {
if (!img || typeof img !== 'object') return;
var prev = touchByLabel[label];
if (prev) { var at = touchSet.indexOf(prev); if (at >= 0) { touchSet.splice(at, 1); touchLabels.splice(at, 1); } }
touchByLabel[label] = img; img.__s45TouchLabel = label;
var put = 0; while (put < touchLabels.length && touchLabels[put] < label) put += 1;
touchSet.splice(put, 0, img); touchLabels.splice(put, 0, label);
touchWarmReset();
touchLastSlot = null;
}
function touchResident(ctx) {
if (touchOff || !touchSet.length || !ctx || typeof ctx.drawImage !== 'function') return;
var clock = play.clockMs, slot = Math.floor(clock / TOUCH_CADENCE_MS), active = roundRunning();
if (active && !touchActive) {
touchWarmReset(); touchLastSlot = null; touchLastClockMs = clock; touchCursor = 0;
}
touchActive = active;
if (!active && touchWarmRemaining <= 0) { touchLastDraws = 0; touchLastLabels = []; return; }
if (touchLastSlot === slot && touchWarmRemaining <= 0) { touchLastDraws = 0; touchLastLabels = []; return; }
var gap = touchLastSlot === null ? TOUCH_CADENCE_MS : Math.max(TOUCH_CADENCE_MS, Math.abs(clock - touchLastClockMs));
var opportunities = Math.max(1, Math.floor(TOUCH_REVISIT_MS / gap));
var batch = Math.min(TOUCH_MAX_PER_PAINT, Math.max(TOUCH_PER_CADENCE, Math.ceil(touchSet.length / opportunities)));
var windows = Math.max(1, Math.ceil(touchSet.length / batch));
var warming = touchWarmRemaining > 0;
var start;
if (warming) { batch = Math.min(batch, TOUCH_WARM_PER_PAINT); start = touchWarmNext % touchSet.length; }
else { touchWindow = (touchWindow + 1) % windows; start = touchWindow * batch; }
touchLastSlot = slot; touchLastClockMs = clock; touchLastBatch = batch; touchLastWindows = windows; touchPaints += 1;
var t0 = root.performance ? root.performance.now() : 0, i = 0, n = touchDraws, saved = false, labels = [];
try {
ctx.save(); saved = true;
ctx.globalCompositeOperation = 'destination-over';
ctx.globalAlpha = 1;
ctx.imageSmoothingEnabled = true;
ctx.imageSmoothingQuality = 'high';
for (i = 0; i < batch && i < touchSet.length; i++) {
touchCursor = (start + i) % touchSet.length;
var im = touchSet[touchCursor], w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
if (!(w > 0 && h > 0)) continue;
try {
ctx.drawImage(im, 0, 0, Math.min(TOUCH_SRC, w), Math.min(TOUCH_SRC, h), 0, 0, TOUCH_DST, TOUCH_DST);
touchDraws += 1; labels.push(touchLabels[touchCursor]);
if (warming && touchWarmCovered[touchLabels[touchCursor]] === undefined) { touchWarmCovered[touchLabels[touchCursor]] = 1; touchWarmCount += 1; }
} catch (e) {   }
}
} catch (e) {   }
finally {
if (saved) { try { ctx.restore(); } catch (e) { try { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; } catch (e2) {   } } }
if (warming) {
var visited = Math.min(Math.max(i, 1), touchSet.length);
touchWarmSweeps += Math.floor((start + visited) / touchSet.length);
touchWarmNext = (start + visited) % touchSet.length;
touchWarmRemaining = Math.max(0, touchSet.length - touchWarmCount);
if (touchWarmRemaining > 0 && touchWarmSweeps >= TOUCH_WARM_MAX_SWEEPS) touchWarmRemaining = 0;
}
if (root.performance) { touchLastMs = root.performance.now() - t0; if (touchLastMs > touchMaxMs) touchMaxMs = touchLastMs; }
touchLastDraws = touchDraws - n; touchLastLabels = labels;
}
}
function exportSprite(canvas, label, assign) {
var url;
try {
url = canvas.toDataURL('image/png');
} catch (e) {
assign(canvas);
return;
}
var im = new root.Image();
im.onload = function () {
if (assign(im) === false) return;
if (TOUCH_LABEL.test(label)) touchSheet(im, label);
if (needsPaint) needsPaint();
};
im.onerror = function () {
console.error('swoobah-xlplay: could not re-import the ' + label + ' sprite');
assign(canvas);
};
im.src = url;
}
function s41ToLab(r, g, b) {
var f = function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
var R = f(r), G = f(g), Bl = f(b);
var X = (0.4124 * R + 0.3576 * G + 0.1805 * Bl) / 0.95047;
var Y = (0.2126 * R + 0.7152 * G + 0.0722 * Bl);
var Z = (0.0193 * R + 0.1192 * G + 0.9505 * Bl) / 1.08883;
var t = function (v) { return v > 0.008856 ? Math.pow(v, 1 / 3) : 7.787 * v + 16 / 116; };
X = t(X); Y = t(Y); Z = t(Z);
return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
}
function s41FromLab(L, a, b) {
var fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
var inv = function (v) { var c = v * v * v; return c > 0.008856 ? c : (v - 16 / 116) / 7.787; };
var X = inv(fx) * 0.95047, Y = inv(fy), Z = inv(fz) * 1.08883;
var R = 3.2406 * X - 1.5372 * Y - 0.4986 * Z;
var G = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
var Bl = 0.0557 * X - 0.2040 * Y + 1.0570 * Z;
var h = function (v) {
v = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(Math.max(v, 0), 1 / 2.4) - 0.055;
return Math.max(0, Math.min(255, Math.round(v * 255)));
};
return [h(R), h(G), h(Bl)];
}
function s41RimSprite(img, cellW, cellH, label, assign) {
var land = assign;
if (s41RimFill) {
litSprite(img, LAVA_BOUNCE_RGB, 1, 'source-atop', label + ' [CONTROL fill]', land);
return;
}
var attempt = 0;
var ember = s41ToLab(parseInt(LAVA_BOUNCE_RGB.slice(1, 3), 16),
parseInt(LAVA_BOUNCE_RGB.slice(3, 5), 16),
parseInt(LAVA_BOUNCE_RGB.slice(5, 7), 16));
var hE = Math.atan2(ember[2], ember[1]);
var MAXH = S41_RIM_HUE_DEG * Math.PI / 180;
function build() {
var c = root.document.createElement('canvas');
c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height;
var g2 = c.getContext('2d', { willReadFrequently: true });
g2.drawImage(img, 0, 0);
var dat;
try { dat = g2.getImageData(0, 0, c.width, c.height); } catch (e) {
console.warn('swoobah-xlplay: ' + label + ' could not be read back — no rim on this sheet');
return;
}
var d = dat.data, W = c.width, H = c.height, cells = Math.max(1, Math.round(W / cellW));
var BIG = 1e9;
var ink = 0, n;
for (n = 3; n < d.length; n += 4) if (d[n] > 8) { ink += 1; if (ink > 64) break; }
if (ink <= 64) {
attempt += 1;
if (attempt > LIT_RETRIES) { console.error('swoobah-xlplay: the ' + label + ' rim never decoded'); return; }
root.setTimeout(build, LIT_RETRY_MS);
return;
}
for (var ci = 0; ci < cells; ci++) {
var x0 = ci * cellW, x1 = Math.min(W, x0 + cellW);
var sx = 0, sy = 0, k = 0, x, y, i;
for (y = 0; y < cellH && y < H; y++) {
for (x = x0; x < x1; x++) {
if (d[(y * W + x) * 4 + 3] >= 32) { sx += (x - x0); sy += y; k += 1; }
}
}
if (!k) continue;
var cx = sx / k, cy = sy / k, Rm = 0;
for (y = 0; y < cellH && y < H; y++) {
for (x = x0; x < x1; x++) {
if (d[(y * W + x) * 4 + 3] >= 32) {
Rm += Math.sqrt((x - x0 - cx) * (x - x0 - cx) + (y - cy) * (y - cy));
}
}
}
Rm = (Rm / k) || 1;
var band = Math.max(1.2, S41_RIM_FRAC * Rm);
var CW = x1 - x0, CH = Math.min(cellH, H), dist = new Float32Array(CW * CH);
for (y = 0; y < CH; y++) for (x = 0; x < CW; x++) {
dist[y * CW + x] = d[(y * W + x0 + x) * 4 + 3] >= 32 ? BIG : 0;
}
var q, a1, b1;
for (y = 0; y < CH; y++) for (x = 0; x < CW; x++) {
q = y * CW + x; if (dist[q] === 0) continue;
a1 = (x > 0 ? dist[q - 1] : 0) + 3;
b1 = (y > 0 ? dist[q - CW] : 0) + 3;
if (a1 < dist[q]) dist[q] = a1;
if (b1 < dist[q]) dist[q] = b1;
if (x > 0 && y > 0) { a1 = dist[q - CW - 1] + 4; if (a1 < dist[q]) dist[q] = a1; }
if (x < CW - 1 && y > 0) { a1 = dist[q - CW + 1] + 4; if (a1 < dist[q]) dist[q] = a1; }
}
for (y = CH - 1; y >= 0; y--) for (x = CW - 1; x >= 0; x--) {
q = y * CW + x; if (dist[q] === 0) continue;
a1 = (x < CW - 1 ? dist[q + 1] : 0) + 3;
b1 = (y < CH - 1 ? dist[q + CW] : 0) + 3;
if (a1 < dist[q]) dist[q] = a1;
if (b1 < dist[q]) dist[q] = b1;
if (x < CW - 1 && y < CH - 1) { a1 = dist[q + CW + 1] + 4; if (a1 < dist[q]) dist[q] = a1; }
if (x > 0 && y < CH - 1) { a1 = dist[q + CW - 1] + 4; if (a1 < dist[q]) dist[q] = a1; }
}
for (y = 0; y < CH; y++) {
for (x = 0; x < CW; x++) {
i = ((y) * W + x0 + x) * 4;
var A = d[i + 3];
if (!A) continue;
var dd = dist[y * CW + x] / 3;
var t = 1 - (dd - band) / (band * (S41_RIM_FADE - 1));
t = t >= 1 ? 1 : (t <= 0 ? 0 : t * t * (3 - 2 * t));
if (t <= 0) { d[i + 3] = 0; continue; }
var L = s41ToLab(d[i], d[i + 1], d[i + 2]);
var C = Math.sqrt(L[1] * L[1] + L[2] * L[2]);
var h1;
if (C < S41_RIM_CHROMA_MIN) {
h1 = hE;
} else {
var h0 = Math.atan2(L[2], L[1]);
var dh = hE - h0;
while (dh > Math.PI) dh -= 2 * Math.PI;
while (dh < -Math.PI) dh += 2 * Math.PI;
if (dh > MAXH) dh = MAXH; else if (dh < -MAXH) dh = -MAXH;
h1 = h0 + dh;
}
var C1 = Math.min(C * S41_RIM_CHROMA_MUL, C + S41_RIM_CHROMA_ADD);
var out = s41FromLab(Math.min(100, L[0] + S41_RIM_DL), C1 * Math.cos(h1), C1 * Math.sin(h1));
d[i] = out[0]; d[i + 1] = out[1]; d[i + 2] = out[2];
d[i + 3] = Math.round(A * t);
}
}
}
g2.putImageData(dat, 0, 0);
exportSprite(c, label, land);
}
if (typeof img.decode === 'function') { img.decode().then(build, build); } else { build(); }
}
function buildLitSprites() {
[['ropeDropRaw', 'ropeDrop', 'drop'], ['ropeHangRaw', 'ropeHang', 'hang']].forEach(function (t) {
var img = art[t[0]];
if (!img || !img.naturalWidth || art[t[1]].dead) return;
litSprite(img, ROPE_DEAD_LIGHT, ROPE_DEAD_LIGHT_ALPHA, 'screen',
'dead rope ' + t[2], function (v) { art[t[1]].dead = v; });
});
[['ropeDropLiveRaw', 'ropeDrop', 'drop'], ['ropeHangLiveRaw', 'ropeHang', 'hang']].forEach(function (t) {
var img = art[t[0]];
if (!img || !img.naturalWidth || art[t[1]].live) return;
litSprite(img, ROPE_LIVE_FILL, ROPE_LIVE_IGNITE_ALPHA, 'source-atop',
'live rope ' + t[2], function (v) { art[t[1]].live = v; });
});
}
function buildHunterSprite(k) {
var img = art.hunterRaw[k];
if (!img || !img.naturalWidth) return;
litSprite(img, HUNTER_ART_LIGHT, HUNTER_ART_LIGHT_ALPHA, 'screen',
'hunter walk_' + k, function (v) {
if (!art.hunter[k]) art.hunterLoaded += 1;
art.hunter[k] = v;
});
litSprite(img, LAVA_BOUNCE_RGB, 1, 'source-atop',
'hunter warm walk_' + k, function (v) { art.hunterWarm[k] = v; });
}
function hunterArtReady() { return art.hunterLoaded >= PLAYER_ART_KEYS.length; }
function buildLoomSprite(k) {
var img = art.loomRaw[k];
if (!img || !img.naturalWidth) return;
litSprite(img, HUNTER_ART_LIGHT, HUNTER_ART_LIGHT_ALPHA, 'screen',
'hunter loom walk_' + k, function (v) {
if (!art.loom[k]) art.loomLoaded += 1;
art.loom[k] = v;
});
litSprite(img, LAVA_BOUNCE_RGB, 1, 'source-atop',
'hunter loom warm walk_' + k, function (v) { art.loomWarm[k] = v; });
}
function loomArtReady() { return art.loomLoaded >= PLAYER_ART_KEYS.length; }
function buildHunterClipSprite(clip, k) {
var img = art.hclipRaw[clip][k];
if (!img || !img.naturalWidth) return;
litSprite(img, HUNTER_ART_LIGHT, HUNTER_ART_LIGHT_ALPHA, 'screen',
'hunter ' + clip + ' ' + k, function (v) {
if (!art.hclip[clip][k]) art.hclipLoaded += 1;
art.hclip[clip][k] = v;
});
}
function hunterClipsReady() { return art.hclipLoaded >= HUNTER_CLIPS.length * PLAYER_ART_KEYS.length; }
function buildClipSprite(clip, k) {
var img = art.clipRaw[clip][k];
if (!img || !img.naturalWidth) return;
litSprite(img, PLAYER_ART_LIGHT, PLAYER_ART_LIGHT_ALPHA, 'screen',
'player ' + clip + ' ' + k, function (v) {
if (!art.clip[clip][k]) art.clipLoaded += 1;
art.clip[clip][k] = v;
});
if (PLAYER_HOT_CLIPS.indexOf(clip) >= 0) {
if (!art.clipHot[clip]) art.clipHot[clip] = {};
litSprite(img, ALIVE_HIT_FLASH_RGB, 1, 'source-atop',
'player hot ' + clip + ' ' + k, function (v) { art.clipHot[clip][k] = v; });
}
}
function clipsReady() { return art.clipLoaded >= PLAYER_CLIPS.length * PLAYER_ART_KEYS.length; }
function playerClip() {
if (!clipsReady()) return null;
var t = play.clockMs;
var hit = t - play.hitAtMs;
if (hit >= 0 && hit < CLIP_MS) return { clip: 'hit', frame: clipFrame(PLAYER_CLIP_FRAMES.hit, hit, CLIP_MS) };
var cheer = t - play.celebrateAtMs;
if (cheer >= 0 && cheer < CLIP_MS) return { clip: 'celebrate', frame: clipFrame(PLAYER_CLIP_FRAMES.celebrate, cheer, CLIP_MS) };
var moving = !!play.dir && roundRunning();
if (!moving) {
var parked = t - play.moveEdgeMs;
if (parked > IDLE_FIRST_MS) {
var cyc = (parked - IDLE_FIRST_MS) % IDLE_BREAK_EVERY_MS;
if (cyc < CLIP_MS) return { clip: 'idle_break', frame: clipFrame(PLAYER_CLIP_FRAMES.idle_break, cyc, CLIP_MS) };
}
}
return null;
}
function buildPlayerSprite(k) {
var img = art.playerRaw[k];
if (!img || !img.naturalWidth) return;
litSprite(img, PLAYER_ART_LIGHT, PLAYER_ART_LIGHT_ALPHA, 'screen',
'player walk_' + k, function (v) {
if (!art.player[k]) art.playerLoaded += 1;
art.player[k] = v;
});
litSprite(img, ALIVE_HIT_FLASH_RGB, 1, 'source-atop',
'player hot walk_' + k, function (v) { art.playerHot[k] = v; });
litSprite(img, LAVA_BOUNCE_RGB, 1, 'source-atop',
'player warm walk_' + k, function (v) { art.playerWarm[k] = v; });
}
function ropeSprite(isLive) {
var k = Math.floor(Math.max(0, play.clockMs - play.ropeDropAtMs) / 1000 * ROPE_ART_FPS);
var clip = k < ROPE_ART_FRAMES ? art.ropeDrop : art.ropeHang;
var frame = k < ROPE_ART_FRAMES ? k : (k - ROPE_ART_FRAMES) % ROPE_ART_FRAMES;
var img = isLive ? clip.live : clip.dead;
if (!img) return null;
return { img: img, frame: frame };
}
function outwardAt(cell) {
var nb = play.ropeNeighbourCell || ropeNeighbourCellFor(cell);
if (!nb) return [0, -1];
var here = B.cellToScreen(cell[0], cell[1]);
var there = B.cellToScreen(nb[0], nb[1]);
var dx = here[0] - there[0], dy = here[1] - there[1];
var len = Math.sqrt(dx * dx + dy * dy);
if (!(len > 0)) return [0, -1];
return [dx / len, dy / len];
}
function planeAxes(col, row) {
var o = B.moveToCanvas(col + 0.5, row + 0.5);
var a = B.moveToCanvas(col + 1.5, row + 0.5);
var b = B.moveToCanvas(col + 0.5, row + 1.5);
return { o: o, ex: [a[0] - o[0], a[1] - o[1]], ey: [b[0] - o[0], b[1] - o[1]] };
}
var lavaMask = null, lavaBounceMemo = null;
function buildLavaMask() {
var L = B.LAVA, rows = B.MAP.grid_rows, m = [];
for (var r = 0; r < L.rows; r++) {
var line = rows[r] || '';
for (var c = 0; c < L.cols; c++) m.push(line.charAt(c) === '0' ? 1 : 0);
}
lavaMask = m;
}
function lavaBounceAt(col, row) {
if (!lavaMask) buildLavaMask();
var W = B.MOVE.cols, H = B.MOVE.rows;
if (col < 0 || col >= W || row < 0 || row >= H) return { s: 0, dx: 0, dy: 0 };
if (!lavaBounceMemo) lavaBounceMemo = [];
var key = row * W + col;
var got = lavaBounceMemo[key];
if (got) return got;
var L = B.LAVA;
var kx = L.cols / W, ky = L.rows / H;
var px = col + 0.5, py = row + 0.5;
var lc = px * kx, lr = py * ky;
var span = Math.ceil(LAVA_BOUNCE_REACH_CELLS * Math.max(kx, ky)) + 2;
var wx = 0, wy = 0, sw = 0;
for (var j = Math.floor(lr) - span; j <= Math.floor(lr) + span; j++) {
if (j < 0 || j >= L.rows) continue;
for (var i = Math.floor(lc) - span; i <= Math.floor(lc) + span; i++) {
if (i < 0 || i >= L.cols) continue;
if (!lavaMask[j * L.cols + i]) continue;
var x0 = i / kx, x1 = (i + 1) / kx, y0 = j / ky, y1 = (j + 1) / ky;
var nx = Math.min(Math.max(px, x0), x1), ny = Math.min(Math.max(py, y0), y1);
var dx = nx - px, dy = ny - py;
var d = Math.sqrt(dx * dx + dy * dy);
if (d >= LAVA_BOUNCE_REACH_CELLS) continue;
var w = 1 - d / LAVA_BOUNCE_REACH_CELLS;
if (d < 1e-6) {
dx = (x0 + x1) / 2 - px; dy = (y0 + y1) / 2 - py;
d = Math.sqrt(dx * dx + dy * dy) || 1;
}
wx += w * dx / d; wy += w * dy / d;
sw += w;
}
}
var len = Math.sqrt(wx * wx + wy * wy);
var out = {
s: Math.max(0, Math.min(1, sw / LAVA_BOUNCE_NORM)),
dx: len > 1e-6 ? wx / len : 0,
dy: len > 1e-6 ? wy / len : 0,
};
lavaBounceMemo[key] = out;
return out;
}
var lavaBounceOff = false;
function drawLavaBounce(ctx, warm, sx, sy, box, dx, dy, w, h, cell, mul) {
if (lavaBounceOff || !warm || !cell) return;
var boxW = box, boxH = box;
if (box && box.length === 2) { boxW = box[0]; boxH = box[1]; }
var lb = lavaBounceAt(cell[0], cell[1]);
if (lb.s <= 0) return;
var pax = planeAxes(cell[0], cell[1]);
var vx = pax.ex[0] * lb.dx + pax.ey[0] * lb.dy;
var vy = pax.ex[1] * lb.dx + pax.ey[1] * lb.dy;
var horiz = Math.abs(vx) >= Math.abs(vy);
var sign = horiz ? (vx >= 0 ? 1 : -1) : (vy >= 0 ? 1 : -1);
var n = LAVA_BOUNCE_BANDS.length;
var ga = ctx.globalAlpha;
for (var k = 0; k < n; k++) {
var a = ga * LAVA_BOUNCE_ALPHA * lavaBounceFlicker(play.clockMs) * lb.s *
LAVA_BOUNCE_BANDS[k] * (mul === undefined ? 1 : mul);
if (a <= 0.002) continue;
var t0 = k / n, t1 = (k + 1) / n;
var bx = dx, by = dy, bw = w, bh = h;
if (horiz) {
bx = sign > 0 ? dx + w * (1 - t1) : dx + w * t0;
bw = w / n;
} else {
by = sign > 0 ? dy + h * (1 - t1) : dy + h * t0;
bh = h / n;
}
ctx.globalAlpha = a;
ctx.drawImage(warm, sx + (bx - dx) / w * boxW, sy + (by - dy) / h * boxH, bw / w * boxW, bh / h * boxH,
bx, by, bw, bh);
}
ctx.globalAlpha = ga;
}
function outwardCellsAt(cell) {
var nb = play.ropeNeighbourCell || ropeNeighbourCellFor(cell);
if (!nb) return [0, -1];
var dx = cell[0] - nb[0], dy = cell[1] - nb[1];
if (Math.abs(dx) > 1) dx = dx > 0 ? -1 : 1;
var len = Math.sqrt(dx * dx + dy * dy);
if (!(len > 0)) return [0, -1];
return [dx / len, dy / len];
}
function blinkPhase() {
return 0.5 - 0.5 * Math.cos((play.clockMs % SIGN_BLINK_MS) / SIGN_BLINK_MS * TAU);
}
function facingOf(d) {
return d[1] < 0 ? 'U' : d[1] > 0 ? 'D' : d[0] < 0 ? 'L' : 'R';
}
function playerFacing() {
if (play.dir) play.facing = facingOf(play.dir);
return play.facing;
}
function playerMoving() {
return !!play.dir && !play.hunter && !play.stalled && roundRunning();
}
function playerWalkPhase() { return play.walkCells / WALK_CELLS_PER_CYCLE; }
function playerPose() {
if (playerMoving()) {
var ph = playerWalkPhase();
play.artFrame = Math.floor(ph * PLAYER_ART_FRAMES) % PLAYER_ART_FRAMES;
play.artRise = 0.5 - 0.5 * Math.cos(ph * TAU);
} else if (!play.dir) {
play.artFrame = 0; play.artRise = 0;
}
return { frame: play.artFrame || 0, rise: play.artRise || 0 };
}
function easeOutBack(t) { var c = 1.70158; t = t - 1; return t * t * ((c + 1) * t + c) + 1; }
function playerAlive() {
var t = play.clockMs, moving = !!play.dir && roundRunning();
var sx = 1, sy = 1, rot = 0;
var since = t - play.moveEdgeMs;
if (moving) {
if (since < ALIVE_START_MS) {
var u = since / ALIVE_START_MS, k = Math.sin(u * Math.PI);
sy *= 1 - ALIVE_SQUASH * k * (u < 0.5 ? 1 : -0.6); sx *= 1 + ALIVE_SQUASH * 0.6 * k * (u < 0.5 ? 1 : -0.6);
}
rot = (play.dir[0] || 0) * ALIVE_LEAN_DEG * Math.PI / 180 * Math.min(1, since / ALIVE_START_MS);
} else {
if (since < ALIVE_STOP_MS) {
var v = since / ALIVE_STOP_MS, o = (easeOutBack(v) - 1);
sy *= 1 - ALIVE_SQUASH * 0.8 * o * 3; sx *= 1 + ALIVE_SQUASH * 0.5 * o * 3;
} else {
var b = breathSine(ALIVE_BREATH_HZ, PLAYER_BREATH_PHASE);
sy *= 1 + ALIVE_BREATH * b; sx *= 1 - ALIVE_BREATH * 0.6 * b;
}
}
var hit = t - play.hitAtMs;
if (hit >= 0 && hit < ALIVE_HIT_MS) {
var w = hit / ALIVE_HIT_MS, dec = Math.exp(-4 * w);
sy *= 1 - ALIVE_HIT_SQUASH * dec * Math.cos(w * Math.PI * 3); sx *= 1 + ALIVE_HIT_SQUASH * 0.7 * dec * Math.cos(w * Math.PI * 3);
rot += 0.10 * dec * Math.sin(w * Math.PI * 4);
}
return { sx: sx, sy: sy, rot: rot, hitFlash: (hit >= 0 && hit < 120) ? 1 - hit / 120 : 0 };
}
function drawPlayer(ctx, x, y, s, alpha) {
if (!playerArtReady()) {
var r0 = PLAYER_RADIUS_CELLS * s;
ctx.save();
ctx.globalAlpha = alpha;
disc(ctx, x, y, r0 + PLAYER_RIM_CELLS * s, PLAYER_RIM);
disc(ctx, x, y, r0, PLAYER_PLACEHOLDER_FILL);
disc(ctx, x, y, r0 * PLAYER_CORE_FRAC, PLAYER_CORE);
ctx.restore();
return;
}
var r = PLAYER_ART_RADIUS_CELLS * s;
var pose = playerPose();
var rise = pose.rise, frame = pose.frame;
var lift = PLAYER_ART_LIFT_CELLS * s + rise * PLAYER_BOB_FRAC * r;
var shrink = 1 - PLAYER_SHADOW_RISE_SHRINK * rise;
var sx = (frame % PLAYER_ART_COLS) * PLAYER_ART_BOX;
var sy = Math.floor(frame / PLAYER_ART_COLS) * PLAYER_ART_BOX;
ctx.save();
ctx.globalAlpha = alpha;
var sk = 0.5 - 0.5 * Math.cos(play.clockMs / 1000 * SPOT_HZ * TAU);
var spot = ctx.createRadialGradient(x, y, SPOT_R_CELLS * s * 0.45, x, y, SPOT_R_CELLS * s);
spot.addColorStop(0, 'rgba(' + SPOT_RGB + ',0)');
spot.addColorStop(0.75, 'rgba(' + SPOT_RGB + ',' + (SPOT_ALPHA_MIN + (SPOT_ALPHA_MAX - SPOT_ALPHA_MIN) * sk).toFixed(3) + ')');
spot.addColorStop(1, 'rgba(' + SPOT_RGB + ',0)');
ctx.fillStyle = spot;
ctx.beginPath(); ctx.ellipse(x, y, SPOT_R_CELLS * s, SPOT_R_CELLS * s * 0.55, 0, 0, TAU); ctx.fill();
ctx.fillStyle = PLAYER_SHADOW_FILL;
ctx.beginPath();
ctx.ellipse(x, y + PLAYER_SHADOW_DROP_CELLS * s,
PLAYER_SHADOW_RX_CELLS * s * shrink, PLAYER_SHADOW_RY_CELLS * s * shrink, 0, 0, TAU);
ctx.fill();
ctx.imageSmoothingEnabled = true;
ctx.imageSmoothingQuality = 'high';
var al = playerAlive();
var baseY = y - lift + r * (PLAYER_ART_FIT_FRAC);
ctx.translate(x, baseY); ctx.rotate(al.rot); ctx.scale(al.sx, al.sy); ctx.translate(-x, -baseY);
var sheet = art.player[playerFacing()], cl = playerClip();
if (cl) { sheet = art.clip[cl.clip][playerFacing()]; sx = (cl.frame % PLAYER_ART_COLS) * PLAYER_ART_BOX; sy = Math.floor(cl.frame / PLAYER_ART_COLS) * PLAYER_ART_BOX; }
ctx.drawImage(sheet, sx, sy, PLAYER_ART_BOX, PLAYER_ART_BOX,
x - r, y - lift - r, 2 * r, 2 * r);
if (!cl) {
drawLavaBounce(ctx, art.playerWarm[playerFacing()], sx, sy, PLAYER_ART_BOX,
x - r, y - lift - r, 2 * r, 2 * r, [play.col, play.row], PLAYER_LAVA_BOUNCE_MUL);
}
if (al.hitFlash > 0) {
var hot = cl ? (art.clipHot[cl.clip] && art.clipHot[cl.clip][playerFacing()]) : art.playerHot[playerFacing()];
if (hot) {
var ga = ctx.globalAlpha;
ctx.globalAlpha = ga * al.hitFlash * ALIVE_HIT_FLASH_ALPHA;
ctx.drawImage(hot, sx, sy, PLAYER_ART_BOX, PLAYER_ART_BOX,
x - r, y - lift - r, 2 * r, 2 * r);
ctx.globalAlpha = ga;
}
}
ctx.restore();
}
function drawRope(ctx, x, y, s, isLive, out, cell) {
var r = ROPE_RADIUS_CELLS * s;
var sprite = ropeSprite(isLive);
ctx.save();
ctx.fillStyle = PLAYER_SHADOW_FILL;
ctx.beginPath();
ctx.ellipse(x, y + ROPE_SHADOW_DROP_CELLS * s,
ROPE_SHADOW_RX_CELLS * s * ROPE_SHADOW_SIZE_FRAC,
ROPE_SHADOW_RY_CELLS * s * ROPE_SHADOW_SIZE_FRAC, 0, 0, TAU);
ctx.fill();
ctx.restore();
if (!sprite) {
ctx.save();
if (isLive) {
disc(ctx, x, y, r * ROPE_LIVE_HALO_FRAC, ROPE_LIVE_HALO);
disc(ctx, x, y, r, ROPE_LIVE_FILL);
disc(ctx, x, y, r * ROPE_LIVE_CORE_FRAC, ROPE_LIVE_CORE);
} else {
disc(ctx, x, y, r, ROPE_DEAD_FILL);
ring(ctx, x, y, r * ROPE_RING_FRAC, r * ROPE_DEAD_WIDTH_FRAC, ROPE_DEAD_STROKE);
}
ctx.restore();
return;
}
if (isLive) {
var halo = ctx.createRadialGradient(x, y, 0, x, y, r * ROPE_LIVE_HALO_FRAC);
halo.addColorStop(0, ROPE_LIVE_HALO);
halo.addColorStop(0.70, ROPE_LIVE_HALO);
halo.addColorStop(1, ROPE_LIVE_HALO_EDGE);
ctx.save();
ctx.fillStyle = halo;
ctx.beginPath(); ctx.arc(x, y, r * ROPE_LIVE_HALO_FRAC, 0, TAU); ctx.fill();
ctx.restore();
}
var w = ROPE_ART_COIL_CELLS * s / ROPE_ART_COIL_TILE_FRAC;
var h = w;
var fx = (sprite.frame % ROPE_ART_COLS) * ROPE_ART_BOX;
var fy = Math.floor(sprite.frame / ROPE_ART_COLS) * ROPE_ART_BOX;
ctx.save();
ctx.translate(x + out[0] * ROPE_ART_OUT_CELLS * s, y + out[1] * ROPE_ART_OUT_CELLS * s);
var pax = (ROPE_ART_PLANE_FOLLOW > 0 && cell) ? planeAxes(cell[0], cell[1]) : null;
if (pax) {
var exl = Math.sqrt(pax.ex[0] * pax.ex[0] + pax.ex[1] * pax.ex[1]);
if (exl > 0) ctx.transform(pax.ex[0] / exl, pax.ex[1] / exl, pax.ey[0] / exl, pax.ey[1] / exl, 0, 0);
}
ctx.imageSmoothingEnabled = true;
ctx.imageSmoothingQuality = 'high';
ctx.drawImage(sprite.img, fx, fy, ROPE_ART_BOX, ROPE_ART_BOX,
-ROPE_ART_ANCHOR_X_FRAC * w, -ROPE_ART_ANCHOR_Y_FRAC * h, w, h);
if (!isLive) {
var warmRope = ropeSprite(true);
if (warmRope) {
drawLavaBounce(ctx, warmRope.img, fx, fy, ROPE_ART_BOX,
-ROPE_ART_ANCHOR_X_FRAC * w, -ROPE_ART_ANCHOR_Y_FRAC * h, w, h,
cell, ROPE_LAVA_BOUNCE_MUL);
}
}
ctx.restore();
if (isLive) {
var core = ctx.createRadialGradient(x, y, 0, x, y, r * ROPE_LIVE_CORE_FRAC);
core.addColorStop(0, ropeLiveRGBA(1));
core.addColorStop(0.30, ropeLiveRGBA(0.62));
core.addColorStop(1, ropeLiveRGBA(0));
ctx.save();
ctx.fillStyle = core;
ctx.beginPath(); ctx.arc(x, y, r * ROPE_LIVE_CORE_FRAC, 0, TAU); ctx.fill();
ctx.restore();
}
}
function drawAppendixGlow(ctx, x, y, s) {
ctx.save();
var g = ctx.createRadialGradient(x, y, 0, x, y, APPENDIX_GLOW_CELLS * s);
g.addColorStop(0, APPENDIX_GLOW_CORE);
g.addColorStop(1, APPENDIX_GLOW_EDGE);
ctx.fillStyle = g;
ctx.beginPath(); ctx.arc(x, y, APPENDIX_GLOW_CELLS * s, 0, TAU); ctx.fill();
var h = APPENDIX_SQUARE_CELLS * s * 0.5;
ctx.lineWidth = Math.max(1, s * APPENDIX_EDGE_FRAC);
ctx.strokeStyle = ROPE_LIVE_FILL;
roundRectPath(ctx, x - h, y - h, 2 * h, 2 * h, s * 0.18);
ctx.stroke();
ctx.restore();
}
function drawSign(ctx, x, y, s, out, isLive, cell) {
if (!cell) return;
var pax = planeAxes(cell[0], cell[1]);
var exl = Math.sqrt(pax.ex[0] * pax.ex[0] + pax.ex[1] * pax.ex[1]);
if (!(exl > 0)) return;
var oc = outwardCellsAt(cell);
var K = SIGN_PROJ_K;
ctx.save();
ctx.translate(pax.o[0] + (pax.ex[0] * oc[0] + pax.ey[0] * oc[1]) * SIGN_OUT_CELLS,
pax.o[1] + (pax.ex[1] * oc[0] + pax.ey[1] * oc[1]) * SIGN_OUT_CELLS);
ctx.transform(pax.ex[0] / K, pax.ex[1] / K, pax.ey[0] / K, pax.ey[1] / K, 0, 0);
var w = SIGN_W_CELLS * K, h = SIGN_H_CELLS * K;
var px1 = K / Math.max(exl, 1e-6);
ctx.globalAlpha = isLive ? SIGN_PLATE_LIVE_ALPHA : SIGN_PLATE_DEAD_ALPHA;
ctx.save();
ctx.fillStyle = PLAYER_SHADOW_FILL;
ctx.beginPath();
ctx.ellipse(0, h * 0.5 + PLAYER_SHADOW_RY_CELLS * K,
w * 0.5 * SIGN_SHADOW_RX_FRAC, PLAYER_SHADOW_RY_CELLS * K, 0, 0, TAU);
ctx.fill();
ctx.restore();
var grad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
grad.addColorStop(0, SIGN_PLATE_SHADOW);
grad.addColorStop(1, SIGN_PLATE_LIT);
ctx.fillStyle = grad;
roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h, SIGN_CORNER_CELLS * K);
ctx.fill();
ctx.fillStyle = SIGN_PLATE_RECESS;
roundRectPath(ctx, -w * 0.5 + w * 0.045, -h * 0.5 + h * 0.13,
w * 0.91, h * 0.74, SIGN_CORNER_CELLS * K * 0.6);
ctx.fill();
ctx.strokeStyle = SIGN_PLATE_EMBER;
ctx.lineWidth = Math.max(px1, K * 0.012);
ctx.beginPath();
ctx.moveTo(-w * 0.5 + SIGN_CORNER_CELLS * K, h * 0.5 - ctx.lineWidth * 0.5);
ctx.lineTo(w * 0.5 - SIGN_CORNER_CELLS * K, h * 0.5 - ctx.lineWidth * 0.5);
ctx.stroke();
var fpx = h * SIGN_TEXT_H_FRAC;
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.font = '700 ' + fpx.toFixed(2) + 'px ' + SIGN_FONT_STACK;
var wide = ctx.measureText(SIGN_TEXT).width;
if (wide > w * SIGN_TEXT_MAX_FRAC) {
fpx = fpx * (w * SIGN_TEXT_MAX_FRAC) / wide;
ctx.font = '700 ' + fpx.toFixed(2) + 'px ' + SIGN_FONT_STACK;
}
var ty = -h * 0.5 + h * SIGN_TEXT_CY_FRAC;
var plateA = isLive ? SIGN_PLATE_LIVE_ALPHA : SIGN_PLATE_DEAD_ALPHA;
ctx.globalAlpha = isLive ? plateA : plateA * SIGN_WORD_DEAD_ALPHA;
ctx.fillStyle = SIGN_TEXT_GROOVE;
ctx.fillText(SIGN_TEXT, 0, ty + px1);
ctx.fillStyle = SIGN_TEXT_FILL;
ctx.fillText(SIGN_TEXT, 0, ty);
if (isLive) {
ctx.globalAlpha = plateA * SIGN_BLINK_FLOOR * blinkPhase();
ctx.fillStyle = SIGN_TEXT_HOT;
ctx.fillText(SIGN_TEXT, 0, ty);
}
ctx.restore();
}
function hunterFacing(h) {
var g = hunterSegment(h);
if (g.b && (g.d[0] || g.d[1])) play.hunterFacing = facingOf(g.d);
return play.hunterFacing || HUNTER_FACING_AT_SPAWN;
}
function hunterClip(h) {
if (!h || !hunterClipsReady()) return null;
function once(clip, t, span) { return clipFrame(HUNTER_CLIP_FRAMES[clip], t, span); }
if (h.stage === 'search') return { clip: 'search', frame: once('search', h.t, HUNTER_SEARCH_MS) };
if (h.stage === 'lunge') return { clip: 'lunge', frame: once('lunge', h.t, HUNTER_CLIP_LUNGE_MS) };
if (h.stage === 'caught') {
var lt = HUNTER_STEP_MS + h.t;
if (lt < HUNTER_CLIP_LUNGE_MS) return { clip: 'lunge', frame: once('lunge', lt, HUNTER_CLIP_LUNGE_MS) };
var ct = h.t - (HUNTER_CLIP_LUNGE_MS - HUNTER_STEP_MS), CF = HUNTER_CLIP_FRAMES.caught;
return { clip: 'caught', frame: Math.floor(ct / HUNTER_CLIP_CAUGHT_MS * CF) % CF };
}
if (h.stage === 'withdraw') return { clip: 'withdraw', frame: once('withdraw', h.t, HUNTER_CLIP_WITHDRAW_MS) };
return null;
}
function hunterClipGlow(clip, u) {
if (clip === 'search') {
if (u < 0.72) return 0.35;
if (u < 0.80) return 0.35 + (u - 0.72) / 0.08 * 0.65;
return Math.max(0.35, 1 - (u - 0.80) / 0.20 * 0.55);
}
if (clip === 'lunge') {
if (u < 0.10) return 0.30;
if (u < 0.22) return 0.30 + (u - 0.10) / 0.12 * 0.70;
return 0.75;
}
if (clip === 'caught') return 0.55 + 0.45 * (0.5 - 0.5 * Math.cos(u * TAU));
if (clip === 'withdraw') return Math.max(0, 0.9 - u / 0.34);
return 0;
}
function hunterAlive(h) {
var sx = 1, sy = 1, rot = 0;
if (!h) return { sx: sx, sy: sy, rot: rot };
var st = h.stage, t = h.t;
if (st === 'approach' || st === 'approach2' || st === 'lunge' || st === 'withdraw') {
var g = hunterSegment(h);
var lean = Math.min(1, (1000 / HUNTER_STEP_MS) / HUNTER_ALIVE_LEAN_REF) * HUNTER_ALIVE_LEAN_DEG * Math.PI / 180;
rot += (g.d[0] || 0) * lean;
}
if ((st === 'approach2' || st === 'lunge') && t < HUNTER_ALIVE_START_MS) {
var u = t / HUNTER_ALIVE_START_MS, k = Math.sin(u * Math.PI), f = (u < 0.5 ? 1 : -0.6);
sy *= 1 - HUNTER_ALIVE_SQUASH * k * f; sx *= 1 + HUNTER_ALIVE_SQUASH * 0.6 * k * f;
}
if (st === 'search' && t < HUNTER_ALIVE_SETTLE_MS) {
var v = t / HUNTER_ALIVE_SETTLE_MS, o = easeOutBack(v) - 1;
sy *= 1 - HUNTER_ALIVE_SQUASH * 1.1 * o * 3; sx *= 1 + HUNTER_ALIVE_SQUASH * 0.7 * o * 3;
}
if (st === 'search' || st === 'caught') {
var b = breathSine(HUNTER_BREATH_HZ, HUNTER_BREATH_PHASE);
sy *= 1 + HUNTER_BREATH * b; sx *= 1 - HUNTER_BREATH * 0.6 * b;
}
return { sx: sx, sy: sy, rot: rot };
}
function drawHunter(ctx, x, y, s) {
var r = HUNTER_RADIUS_CELLS * s;
ctx.save();
if (!hunterArtReady()) {
disc(ctx, x, y, r + HUNTER_RIM_CELLS * s, HUNTER_RIM);
disc(ctx, x, y, r, HUNTER_PLACEHOLDER_FILL);
disc(ctx, x, y, r * HUNTER_CORE_FRAC, HUNTER_CORE);
ctx.restore();
return;
}
var ra = HUNTER_ART_RADIUS_CELLS * s;
var ht = play.hunter ? play.hunter.t : 0;
var hph = ht / HUNTER_STEP_MS / HUNTER_WALK_CELLS_PER_CYCLE;
var frame = Math.floor(hph * PLAYER_ART_FRAMES) % PLAYER_ART_FRAMES;
var rise = 0.5 - 0.5 * Math.cos(hph * TAU);
var lift = HUNTER_ART_LIFT_CELLS * s + rise * HUNTER_ART_BOB_FRAC * ra;
var shrink = 1 - PLAYER_SHADOW_RISE_SHRINK * rise;
var sx = (frame % PLAYER_ART_COLS) * PLAYER_ART_BOX;
var sy = Math.floor(frame / PLAYER_ART_COLS) * PLAYER_ART_BOX;
var face = hunterFacing(play.hunter);
var hdrop = shadowDrop('hunter', face, HUNTER_ART_LIFT_CELLS, HUNTER_ART_RADIUS_CELLS,
PLAYER_SHADOW_RY_CELLS * 1.2, HUNTER_ART_SHADOW_DROP_CELLS);
ctx.fillStyle = PLAYER_SHADOW_FILL;
ctx.beginPath();
ctx.ellipse(x, y + hdrop * s,
PLAYER_SHADOW_RX_CELLS * s * shrink * 1.2, PLAYER_SHADOW_RY_CELLS * s * shrink * 1.2, 0, 0, TAU);
ctx.fill();
ctx.imageSmoothingEnabled = true;
ctx.imageSmoothingQuality = 'high';
var loomW = hunterLoomWeight();
var hv = hunterAlive(play.hunter);
var cl = hunterClip(play.hunter);
var baseY = y - lift + ra * PLAYER_ART_FIT_FRAC;
ctx.save();
ctx.translate(x, baseY); ctx.rotate(hv.rot); ctx.scale(hv.sx, hv.sy); ctx.translate(-x, -baseY);
if (cl) {
var csx = (cl.frame % PLAYER_ART_COLS) * PLAYER_ART_BOX;
var csy = Math.floor(cl.frame / PLAYER_ART_COLS) * PLAYER_ART_BOX;
ctx.drawImage(art.hclip[cl.clip][face], csx, csy, PLAYER_ART_BOX, PLAYER_ART_BOX,
x - ra, y - lift - ra, 2 * ra, 2 * ra);
drawVisorGlow(ctx, face, x, y - lift - ra, ra,
Math.max(loomW, hunterClipGlow(cl.clip, cl.frame / (HUNTER_CLIP_FRAMES[cl.clip] - 1))), ht);
} else {
var hseg = hunterSegment(play.hunter);
var hcell = hseg && hseg.a ? hseg.a : null;
if (loomW < HUNTER_LOOM_HARD) {
ctx.drawImage(art.hunter[face], sx, sy, PLAYER_ART_BOX, PLAYER_ART_BOX,
x - ra, y - lift - ra, 2 * ra, 2 * ra);
drawLavaBounce(ctx, art.hunterWarm[face], sx, sy, PLAYER_ART_BOX,
x - ra, y - lift - ra, 2 * ra, 2 * ra, hcell);
}
if (loomW > 0) {
var ga = ctx.globalAlpha;
ctx.globalAlpha = ga * loomW;
ctx.drawImage(art.loom[face], sx, sy, PLAYER_ART_BOX, PLAYER_ART_BOX,
x - ra, y - lift - ra, 2 * ra, 2 * ra);
drawLavaBounce(ctx, art.loomWarm[face], sx, sy, PLAYER_ART_BOX,
x - ra, y - lift - ra, 2 * ra, 2 * ra, hcell);
ctx.globalAlpha = ga;
drawVisorGlow(ctx, face, x, y - lift - ra, ra, loomW, ht);
}
}
ctx.restore();
ctx.restore();
}
var loomDist = { col: -1, row: -1, d: null };
function hunterLoomWeight() {
if (!loomArtReady() || !play.hunter) return 0;
var g = hunterSegment(play.hunter);
if (!g || !g.a) return 0;
var W = B.MOVE.cols, H = B.MOVE.rows;
var c = g.a[0], r = g.a[1];
if (c < 0 || c >= W || r < 0 || r >= H) return 0;
if (loomDist.col !== play.col || loomDist.row !== play.row || !loomDist.d) {
loomDist = { col: play.col, row: play.row, d: laneDistances(play.col, play.row) };
}
var dd = loomDist.d[r * W + c];
if (dd < 0) return 0;
return Math.max(0, Math.min(1, 1 - dd / HUNTER_LOOM_CELLS));
}
function drawVisorGlow(ctx, face, x, top, ra, w, ht) {
var v = HUNTER_LOOM_VISOR[face];
if (!v) return;
var gx = x + (v[0] - 0.5) * 2 * ra, gy = top + v[1] * 2 * ra;
var gr = HUNTER_LOOM_GLOW_R_CELLS * ra * (0.7 + 0.5 * w);
var pulse = 0.82 + 0.18 * Math.sin(ht / 1000 * HUNTER_LOOM_PULSE_HZ * TAU);
var a = HUNTER_LOOM_GLOW_ALPHA * w * pulse;
ctx.save();
ctx.globalCompositeOperation = 'lighter';
var grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
grad.addColorStop(0, 'rgba(' + HUNTER_LOOM_GLOW_RGB + ',' + a.toFixed(4) + ')');
grad.addColorStop(0.55, 'rgba(' + HUNTER_LOOM_GLOW_RGB + ',' + (a * 0.35).toFixed(4) + ')');
grad.addColorStop(1, 'rgba(' + HUNTER_LOOM_GLOW_RGB + ',0)');
ctx.fillStyle = grad;
ctx.beginPath(); ctx.arc(gx, gy, gr, 0, TAU); ctx.fill();
ctx.restore();
}
function ghostsReady() { return art.ghostLoaded >= GHOST_COLOURS.length * PLAYER_ART_KEYS.length; }
function ghostClipsReady() {
return art.ghostClipLoaded >= GHOST_COLOURS.length * GHOST_CLIPS.length * PLAYER_ART_KEYS.length
&& art.ghostClipManifests >= GHOST_CLIPS.length;
}
function ghostHash(i, step) {
var h = (GHOST_SEED ^ (i * 0x9e3779b1) ^ (step * 0x85ebca6b)) >>> 0;
h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0; h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
return (h ^ (h >>> 15)) >>> 0;
}
function ghostOpen(col, row, d) {
var c = col + d[0], r = row + d[1];
if (c < 0 || c >= B.MOVE.cols) return false;
return B.isWalkable(c, r);
}
function ghostSpawnCells() {
var cx = Math.floor(B.MOVE.cols / 2), cy = Math.floor(B.MOVE.rows / 2), out = [];
for (var ring = 0; ring < 30 && out.length < GHOST_COLOURS.length; ring++) {
for (var dx = -ring; dx <= ring && out.length < GHOST_COLOURS.length; dx++) {
for (var dy = -ring; dy <= ring && out.length < GHOST_COLOURS.length; dy++) {
if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
var c = cx + dx, r = cy + dy;
if (B.isWalkable(c, r) && !out.some(function (o) { return Math.abs(o[0] - c) + Math.abs(o[1] - r) < 4; })) out.push([c, r]);
}
}
}
return out;
}
function ghostsInit() {
var cells = ghostSpawnCells();
play.ghosts = GHOST_COLOURS.map(function (c, i) {
var cell = cells[i] || cells[0] || [SPAWN[0], SPAWN[1]];
return { col: cell[0], row: cell[1], dir: null, prog: 0, step: i * 7, pdir: null,
tauntAtMs: -1e9, spookAtMs: -1e9, strikeAtMs: -1e9,
moveInAtMs: -1e9, moveOutAtMs: -1e9 };
});
}
function ghostBeat(g, i) {
var t = play.clockMs;
if (Math.abs(g.col - play.col) + Math.abs(g.row - play.row) <= GHOST_SPOOK_CELLS) {
if (t - g.spookAtMs >= GHOST_SPOOK_COOLDOWN_MS) g.spookAtMs = t;
return;
}
if (ghostHash(i, g.step) % GHOST_TAUNT_EVERY === 0 && t - g.tauntAtMs >= GHOST_TAUNT_MS) g.tauntAtMs = t;
}
function ghostPick(g, i) {
var open = [], back = g.dir ? [-g.dir[0], -g.dir[1]] : null;
for (var k = 0; k < 4; k++) {
var d = GHOST_DIRS[k];
if (back && d[0] === back[0] && d[1] === back[1]) continue;
if (ghostOpen(g.col, g.row, d)) open.push(d);
}
if (!open.length) return back && ghostOpen(g.col, g.row, back) ? back : null;
return open[ghostHash(i === undefined ? play.ghosts.indexOf(g) : i, g.step) % open.length];
}
function ghostPeek(g, i) {
if (!g.dir) return null;
var nc = g.col + g.dir[0], nr = g.row + g.dir[1];
if (!ghostOpen(g.col, g.row, g.dir)) return null;
return ghostPick({ col: nc, row: nr, dir: g.dir, step: g.step + 1 }, i);
}
function chasePick(g, dist) {
var W = B.MOVE.cols, best = null, bd = Infinity;
for (var k = 0; k < 4; k++) {
var d = GHOST_DIRS[k], nc = g.col + d[0], nr = g.row + d[1];
if (!ghostOpen(g.col, g.row, d)) continue;
var dd = dist[nr * W + nc];
if (dd >= 0 && dd < bd) { bd = dd; best = d; }
}
return best;
}
function updateGhosts(dtMs) {
if (!play.ghosts) ghostsInit();
var k = play.tik;
if (k && k.strikeAtMs !== null && play.clockMs - k.strikeAtMs >= TIK_STRIKE_MS) play.tik = k = null;
var chaseDist = (k && k.strikeAtMs === null) ? laneDistances(play.col, play.row) : null;
for (var i = 0; i < play.ghosts.length; i++) {
var g = play.ghosts[i];
var chasing = !!k && k.ghost === i;
if (chasing && k.strikeAtMs !== null) continue;
var left = (chasing ? TIK_RUN_CELLS_PER_S : GHOST_SPEED_CELLS_PER_S) * (dtMs / 1000), guard = 0;
while (left > 0 && guard++ < 128) {
if (chasing && g.col === play.col && g.row === play.row) { k.strikeAtMs = play.clockMs; play.hitAtMs = play.clockMs; g.strikeAtMs = play.clockMs; g.prog = 0; g.dir = null; g.pdir = null; g.moveOutAtMs = play.clockMs; break; }
if (!g.dir) { g.dir = chasing ? chasePick(g, chaseDist) : ghostPick(g); g.step += 1; g.pdir = null; if (!g.dir) break; g.moveInAtMs = play.clockMs; }
var need = 1 - g.prog;
if (left < need) { g.prog += left; break; }
left -= need;
g.col += g.dir[0]; g.row += g.dir[1]; g.prog = 0;
g.step += 1;
if (chasing && g.col === play.col && g.row === play.row) { k.strikeAtMs = play.clockMs; play.hitAtMs = play.clockMs; g.strikeAtMs = play.clockMs; g.dir = null; g.pdir = null; g.moveOutAtMs = play.clockMs; break; }
var od = g.dir;
g.dir = chasing ? chasePick(g, chaseDist) : ghostPick(g);
g.pdir = (od && g.dir && (g.dir[0] !== od[0] || g.dir[1] !== od[1])) ? od : null;
if (!g.dir) g.moveOutAtMs = play.clockMs;
if (!chasing) ghostBeat(g, i);
}
}
}
function ghostPose(i) {
if (!play.ghosts) ghostsInit();
var g = play.ghosts[i];
var x = g.col + (g.dir ? g.dir[0] * g.prog : 0), y = g.row + (g.dir ? g.dir[1] * g.prog : 0);
var dir = g.dir ? facingOf(g.dir) : 'D';
return { x: x, y: y, dir: dir };
}
function laneDistances(col, row) {
var W = B.MOVE.cols, H = B.MOVE.rows, dist = new Int16Array(W * H); dist.fill(-1);
var q = [[col, row]], head = 0; dist[row * W + col] = 0;
while (head < q.length) {
var c = q[head][0], r = q[head][1]; head++;
var d0 = dist[r * W + c];
for (var k = 0; k < 4; k++) {
var nc = c + GHOST_DIRS[k][0], nr = r + GHOST_DIRS[k][1];
if (nc < 0 || nc >= W || nr < 0 || nr >= H) continue;
if (dist[nr * W + nc] >= 0 || !B.isWalkable(nc, nr)) continue;
dist[nr * W + nc] = d0 + 1; q.push([nc, nr]);
}
}
return dist;
}
function onTik() {
if (!play.ghosts) ghostsInit();
if (play.tik) return;
var dist = laneDistances(play.col, play.row), W = B.MOVE.cols;
var i = 0, best = Infinity;
for (var k = 0; k < play.ghosts.length; k++) {
var g = play.ghosts[k], d = dist[g.row * W + g.col];
if (d >= 0 && d < best) { best = d; i = k; }
}
play.tikCount += 1;
play.tik = { ghost: i, atMs: play.clockMs, strikeAtMs: null };
}
function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t); }
function ghostScreenDir(g, d) {
var a = B.cellToScreen(g.col, g.row), b = B.cellToScreen(g.col + d[0], g.row + d[1]);
var dx = b[0] - a[0], dy = b[1] - a[1], n = Math.sqrt(dx * dx + dy * dy) || 1;
return [dx / n, dy / n];
}
function ghostTurnLean(i, out) {
var g = play.ghosts[i];
if (!g || !g.dir) return;
if (play.tik && play.tik.ghost === i) return;
var per = 1000 / GHOST_SPEED_CELLS_PER_S;
var jx = 1, jy = 1, left = (1 - g.prog) * per;
if (left < GHOST_JUNCTION_MS) {
var nd = ghostPeek(g, i);
if (nd && (nd[0] !== g.dir[0] || nd[1] !== g.dir[1])) {
var q = 1 - left / GHOST_JUNCTION_MS;
jx *= 1 + GHOST_JUNCTION_SQUASH * q; jy *= 1 - GHOST_JUNCTION_SQUASH * q;
}
}
if (g.pdir && g.prog * per < GHOST_JUNCTION_MS) {
var r = 1 - g.prog * per / GHOST_JUNCTION_MS;
jx *= 1 - GHOST_JUNCTION_STRETCH * r; jy *= 1 + GHOST_JUNCTION_STRETCH * r;
}
if (jx !== 1 || jy !== 1) { out.stretchX = (out.stretchX || 1) * jx; out.stretchY = (out.stretchY || 1) * jy; }
if (g.pdir) {
var since = g.prog * per;
if (since < GHOST_LEAN_MS) {
var e = 1 - easeOutBack(since / GHOST_LEAN_MS);
var v = ghostScreenDir(g, g.dir);
out.lean = GHOST_LEAN_DEG * Math.PI / 180 * e * v[0];
out.stretchX = (out.stretchX || 1) * (1 + GHOST_LEAN_STRETCH * e * Math.abs(v[0]));
out.stretchY = (out.stretchY || 1) * (1 + GHOST_LEAN_STRETCH * e * Math.abs(v[1]));
}
}
if ((1 - g.prog) * per < GHOST_EYES_LEAD_MS) {
var nd = ghostPeek(g, i);
if (nd) out.dir = facingOf(nd);
}
}
function ghostClip(i, g) {
if (!g || !ghostClipsReady()) return null;
var t = play.clockMs, k = play.tik;
var fr = function (clip, dt, span) {
return { clip: clip, frame: clipFrame(GHOST_CLIP_FRAMES[clip], dt, span) };
};
var hit = t - g.strikeAtMs;
if (hit >= 0 && hit < GHOST_STRIKE_CLIP_MS) return fr('strike', hit, GHOST_STRIKE_CLIP_MS);
if (k && k.ghost === i && k.strikeAtMs === null) {
var SF = GHOST_CLIP_FRAMES.sprint;
return { clip: 'sprint', frame: Math.floor(t / GHOST_SPRINT_LOOP_MS * SF) % SF };
}
var boo = t - g.spookAtMs;
if (boo >= 0 && boo < GHOST_SPOOK_MS) return fr('spook', boo, GHOST_SPOOK_MS);
var cheek = t - g.tauntAtMs;
if (cheek >= 0 && cheek < GHOST_TAUNT_MS) return fr('taunt', cheek, GHOST_TAUNT_MS);
return null;
}
function ghostScreen(i) {
var p = ghostPose(i);
var xy = B.cellToScreen(p.x, p.y);
var sq = cellPx(Math.max(0, Math.min(B.MOVE.cols - 1, Math.round(p.x))), Math.max(0, Math.min(B.MOVE.rows - 1, Math.round(p.y))));
var out = { x: xy[0], y: xy[1], sq: sq, dir: p.dir, squash: 0, strike: false, lift: GHOST_ART_LIFT_CELLS };
ghostTurnLean(i, out);
var k = play.tik;
if (!k || k.ghost !== i) return out;
out.chasing = true;
if (k.strikeAtMs !== null) {
var u = Math.min(1, (play.clockMs - k.strikeAtMs) / TIK_STRIKE_MS);
out.strike = true; out.squash = Math.sin(u * Math.PI); out.lift = 0.30;
var pp = screenPos(); out.x = pp[0]; out.y = pp[1];
} else {
out.lift = GHOST_ART_LIFT_CELLS * 0.8;
}
return out;
}
function ghostWalkFrame(i) {
var g = play.ghosts && play.ghosts[i];
if (!g) return 0;
var f = Math.floor((g.step + g.prog) / WALK_CELLS_PER_CYCLE * GHOST_ART_FRAMES) + i * GHOST_PHASE_OFFSET_FRAMES;
return ((f % GHOST_ART_FRAMES) + GHOST_ART_FRAMES) % GHOST_ART_FRAMES;
}
var BLINK_CLOSED_MS = 120;
var BLINK_PERIOD_MS = [3200, 4000, 4800, 3600];
var BLINK_OFFSET_MS = [0, 400, 800, 200];
var BLINK_LID_PAD = 0.04;
var BLINK_CREASE_FRAC = 0.16;
var ghostRectDrawn = [];
var GHOST_EYES = {
U: [[[46,38,17,10],[64,38,19,11]],
[[47,36,37,13]],
[[47,36,37,12]],
[[48,36,18,8],[67,34,18,12]],
[[48,35,18,8],[67,33,18,12]],
[[47,32,36,12]],
[[45,34,18,10],[64,34,18,10]],
[[43,32,38,14]],
[[43,33,38,13]],
[[42,34,37,14]],
[[43,35,37,13]],
[[44,38,18,10],[63,38,19,11]]],
D: [[[45,42,18,18],[64,43,19,17]],
[[45,44,19,17],[65,44,19,17]],
[[46,45,18,16],[65,44,19,16]],
[[46,43,18,16],[65,42,19,16]],
[[46,41,18,17],[65,41,19,16]],
[[44,40,20,17],[65,40,18,16]],
[[45,38,18,18],[64,39,20,17]],
[[44,38,19,18],[64,39,18,18]],
[[44,40,18,17],[64,40,19,18]],
[[44,41,18,17],[64,40,18,19]],
[[44,42,18,17],[64,42,19,18]],
[[45,42,18,18],[64,42,19,18]]],
L: [[[43,36,22,24]],
[[44,37,22,23]],
[[44,37,23,22]],
[[44,35,22,22]],
[[44,34,22,22]],
[[43,33,22,23]],
[[43,32,22,24]],
[[42,33,24,24]],
[[41,33,23,25]],
[[41,35,24,25]],
[[42,36,24,25]],
[[42,36,22,25]]],
R: [[[62,36,22,24]],
[[63,37,22,24]],
[[64,37,23,24]],
[[65,35,22,24]],
[[64,34,23,24]],
[[64,33,22,24]],
[[63,32,23,24]],
[[61,32,23,24]],
[[61,33,22,24]],
[[60,34,22,24]],
[[60,35,23,24]],
[[61,36,22,24]]]
};
var GHOST_LID = {
cyan:    { U: '#175b51', D: '#337764', L: '#28755e', R: '#317364' },
violet:  { U: '#332687', D: '#4d3ea0', L: '#48359d', R: '#4a3aa5' },
pink:    { U: '#54233b', D: '#6f3148', L: '#702644', R: '#6c2f48' },
white:   { U: '#584a23', D: '#786543', L: '#7a633c', R: '#716142' }
};
var GHOST_CREASE = {
cyan:    { U: '#12453d', D: '#275a4b', L: '#1e5847', R: '#25574c' },
violet:  { U: '#271d66', D: '#3a2f79', L: '#362876', R: '#382c7c' },
pink:    { U: '#3f1a2d', D: '#542536', L: '#551d33', R: '#522336' },
white:   { U: '#42381b', D: '#5a4c32', L: '#5c4b2e', R: '#564932' }
};
var reducedMotionXLCache = null;
function prefersReducedMotionXL() {
if (reducedMotionXLCache === null) {
var mq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
reducedMotionXLCache = !!(mq && mq.matches);
if (mq && mq.addEventListener) mq.addEventListener('change', function (e) { reducedMotionXLCache = !!e.matches; });
else if (mq && mq.addListener) mq.addListener(function (e) { reducedMotionXLCache = !!e.matches; });
}
return reducedMotionXLCache;
}
function ghostBlinkClosed(i, t) {
if (prefersReducedMotionXL()) return false;
var p = BLINK_PERIOD_MS[i];
var u = ((t - BLINK_OFFSET_MS[i]) % p + p) % p;
return u < BLINK_CLOSED_MS;
}
function drawGhostLids(ctx, i, dir, frame, dx, dy, dw, dh) {
var rows = GHOST_EYES[dir];
if (!rows) return;
var bb = rows[((frame % rows.length) + rows.length) % rows.length];
if (!bb || !bb.length) return;
var colour = GHOST_COLOURS[i], k, b, cx, cy;
ctx.save();
ctx.fillStyle = GHOST_LID[colour][dir];
for (k = 0; k < bb.length; k++) {
b = bb[k];
cx = dx + (b[0] + b[2] / 2) / GHOST_ART_BOX * dw;
cy = dy + (b[1] + b[3] / 2) / GHOST_ART_BOX * dh;
ctx.beginPath();
ctx.ellipse(cx, cy, b[2] / 2 * (1 + BLINK_LID_PAD) / GHOST_ART_BOX * dw,
b[3] / 2 * (1 + BLINK_LID_PAD) / GHOST_ART_BOX * dh, 0, 0, TAU);
ctx.fill();
}
ctx.fillStyle = GHOST_CREASE[colour][dir];
for (k = 0; k < bb.length; k++) {
b = bb[k];
cx = dx + (b[0] + b[2] / 2) / GHOST_ART_BOX * dw;
cy = dy + (b[1] + b[3] / 2) / GHOST_ART_BOX * dh;
ctx.beginPath();
ctx.ellipse(cx, cy, b[2] / 2 * 0.82 / GHOST_ART_BOX * dw,
Math.max(0.4, b[3] * BLINK_CREASE_FRAC / 2 / GHOST_ART_BOX * dh), 0, 0, TAU);
ctx.fill();
}
ctx.restore();
}
function drawGhostS41(ctx, i, fig) {
var C = CS41();
var g = ghostScreen(i);
var gw = play.ghosts[i];
var sk = C.skinFor(g.dir), skin = sk[0], flip = sk[1];
var cl = ghostClip(i, gw);
var t = play.clockMs, clip = 'idle', n = 0;
var turnRec = C.pick(fig, 'turn', skin);
var turnT = turnRec ? s41TurnMs(i) : -1;
if (turnT >= C.clipMs(turnRec)) turnT = -1;
var inRec = C.pick(fig, 'move_in', skin), outRec = C.pick(fig, 'move_out', skin);
var inT = (inRec && C.has(fig, 'move_in', skin)) ? t - gw.moveInAtMs : -1;
var outT = (outRec && C.has(fig, 'move_out', skin)) ? t - gw.moveOutAtMs : -1;
if (!(inT >= 0 && inT < C.clipMs(inRec))) inT = -1;
if (!(outT >= 0 && outT < C.clipMs(outRec))) outT = -1;
if (cl && cl.clip === 'strike') clip = 'power';
else if (cl && cl.clip === 'sprint') clip = 'move';
else if (cl && cl.clip === 'spook') clip = 'power';
else if (cl && cl.clip === 'taunt') clip = 'idle';
else if (turnT >= 0) clip = 'turn';
else if (!gw.dir && outT >= 0) clip = 'move_out';
else if (gw.dir && inT >= 0) clip = 'move_in';
else if (gw.dir) clip = 'move';
var rec = C.pick(fig, clip, skin);
if (!rec) return;
if (clip === 'move') {
var tpc = S41_WALK_TILES_PER_CYCLE[S41_GHOST_FIGURES[i]] || 2;
var k = play.tik;
if (k && k.ghost === i) {
n = C.cycleFrame(rec, (t - k.atMs) / 1000 * (GHOST_SPEED_CELLS_PER_S / tpc));
} else {
n = C.walkFrame(rec, gw.step + gw.prog, tpc);
}
} else if (clip === 'move_in') {
n = C.onceFrameAt(rec, inT);
} else if (clip === 'move_out') {
n = C.onceFrameAt(rec, outT);
} else if (clip === 'turn') {
n = C.onceFrameAt(rec, turnT);
} else if (clip === 'power') {
var at = (cl && cl.clip === 'strike') ? gw.strikeAtMs : gw.spookAtMs;
n = C.loopFrameAt(rec, t - at);
} else {
n = s41IdleFrame(rec, ALIVE_BREATH_HZ, i * GHOST_BREATH_PHASE_RAD);
}
if (g.strike) {
var flashR = s41RingR(g, rec) * (0.62 + 0.68 * g.squash);
var flashA = TIK_FLASH_ALPHA * Math.max(0, Math.min(1, g.squash));
var flashG = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, flashR);
flashG.addColorStop(0, 'rgba(' + TIK_FLASH_RGB + ',0)');
flashG.addColorStop(0.55, 'rgba(' + TIK_FLASH_RGB + ',0)');
flashG.addColorStop(0.80, 'rgba(' + TIK_FLASH_RGB + ',' + flashA.toFixed(3) + ')');
flashG.addColorStop(1, 'rgba(' + TIK_FLASH_RGB + ',0)');
ctx.fillStyle = flashG;
ctx.beginPath(); ctx.arc(g.x, g.y, flashR, 0, TAU); ctx.fill();
}
if (!layersOff) s41Shadow(ctx, g.x, g.y, g.sq, GHOST_SHADOW_SIZE_FRAC);
var rect = s41Blit(ctx, rec, n, g.x, g.y, g.sq, flip, s41Cell(gw), undefined);
s41DispDrawSource[i] = s41DispBlitSource;
var blinkN = -1;
if (clip === 'idle' || clip === 'move') {
var brec = C.pick(fig, 'blink', skin);
var brect = C.blinkRect(fig, skin);
if (brec && brect) {
var closedMs = Math.max(BLINK_CLOSED_MS, C.clipMs(brec));
var u = s41BlinkMs(i, fig, t, closedMs);
if (u >= 0) {
blinkN = C.onceFrameAt(brec, u);
s41BlinkOverlay(ctx, brec, blinkN, g.x, g.y, g.sq, flip, brect);
}
}
}
if (rect) {
var gr = ghostRectDrawn[i];
if (!gr || gr.length !== 4) gr = ghostRectDrawn[i] = [0, 0, 0, 0];
gr[0] = rect[0]; gr[1] = rect[1]; gr[2] = rect[2]; gr[3] = rect[3];
}
if (s41DrawnOn) {
var dispRec = s41Display(rec, g.sq);
s41Drawn[i] = { figure: fig, clip: clip, skin: skin, frame: n, flip: !!flip,
cell: [rec.cell[0], rec.cell[1]], root: [rec.root[0], rec.root[1]],
cellBoard: rec.cellBoard.slice(), rootBoard: rec.rootBoard.slice(),
scale: rec.scale,
frames: rec.frames, fps: rec.fps, loop: rec.loop,
clipMs: C.clipMs(rec), rect: rect.slice(), sq: g.sq, clockMs: t,
turnMs: turnT, moveInMs: inT, moveOutMs: outT,
displaySource: s41DispDrawSource[i],
displayServed: s41DispDrawSource[i] === 'record' || s41DispDrawSource[i] === 'late',
disp: dispRec ? { key: dispRec.key, cellW: dispRec.cellW, cellH: dispRec.cellH,
ratioX: dispRec.ratioX, ratioY: dispRec.ratioY,
rim: !!dispRec.rim,
cellReady: !!(!dispRec.evicted && dispRec.cells && dispRec.cells[((n % rec.frames) + rec.frames) % rec.frames]),
rimCellReady: !!(!dispRec.evicted && dispRec.rimCells && dispRec.rimCells[((n % rec.frames) + rec.frames) % rec.frames]) } : null,
blink: blinkN >= 0, blinkFrame: blinkN };
}
}
function s41Cell(gw) {
s41CellScratch[0] = gw.col; s41CellScratch[1] = gw.row;
return s41CellScratch;
}
function s41RingR(g, rec) {
return rec ? (rec.cellBoard || rec.cell)[0] / 2 * (g.sq / s41TileBoardPx()) : g.sq;
}
function drawGhosts(ctx, layer) {
if (!ghostsReady() || play.ghostsHidden) return;
ctx.save();
ctx.imageSmoothingEnabled = true;
ctx.imageSmoothingQuality = 'high';
for (var i = 0; i < GHOST_COLOURS.length; i++) {
var striking = !!play.tik && play.tik.ghost === i;
if ((layer === 'strike') !== striking) continue;
var s41fig = s41() ? s41Figure(i) : null;
if (s41fig && s41Ready(s41fig)) { drawGhostS41(ctx, i, s41fig); continue; }
var g = ghostScreen(i);
var ra = GHOST_ART_RADIUS_CELLS * g.sq;
var cl = ghostClip(i, play.ghosts[i]);
var br = breathSine(ALIVE_BREATH_HZ, i * GHOST_BREATH_PHASE_RAD);
var sqz = cl ? 0 : g.squash;
var wsq = (1 + 0.18 * sqz) * (1 - ALIVE_BREATH * 0.6 * br), hsq = (1 - 0.22 * sqz) * (1 + ALIVE_BREATH * br);
if (g.chasing && !g.strike && !cl) { wsq *= 0.88; hsq *= 1.15; }
if (g.strike) {
var flashR = ra * (0.62 + 0.68 * g.squash);
var flashA = TIK_FLASH_ALPHA * Math.max(0, Math.min(1, g.squash));
var flashG = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, flashR);
flashG.addColorStop(0, 'rgba(' + TIK_FLASH_RGB + ',0)');
flashG.addColorStop(0.55, 'rgba(' + TIK_FLASH_RGB + ',0)');
flashG.addColorStop(0.80, 'rgba(' + TIK_FLASH_RGB + ',' + flashA.toFixed(3) + ')');
flashG.addColorStop(1, 'rgba(' + TIK_FLASH_RGB + ',0)');
ctx.fillStyle = flashG;
ctx.beginPath(); ctx.arc(g.x, g.y, flashR, 0, TAU); ctx.fill();
}
var gdrop = shadowDrop('ghost', g.dir, GHOST_ART_LIFT_CELLS, GHOST_ART_RADIUS_CELLS,
PLAYER_SHADOW_RY_CELLS * GHOST_SHADOW_SIZE_FRAC, GHOST_SHADOW_DROP_CELLS);
ctx.fillStyle = 'rgba(0,0,0,' + GHOST_SHADOW_ALPHA + ')';
ctx.beginPath();
ctx.ellipse(g.x, g.y + gdrop * g.sq,
PLAYER_SHADOW_RX_CELLS * g.sq * GHOST_SHADOW_SIZE_FRAC,
PLAYER_SHADOW_RY_CELLS * g.sq * GHOST_SHADOW_SIZE_FRAC, 0, 0, TAU);
ctx.fill();
wsq *= (g.stretchX || 1); hsq *= (g.stretchY || 1);
var lean = g.lean || 0;
if (lean) {
var by = g.y - g.lift * g.sq + ra * hsq;
ctx.save(); ctx.translate(g.x, by); ctx.rotate(lean); ctx.translate(-g.x, -by);
}
var fr = cl ? cl.frame : ghostWalkFrame(i);
var sheet = cl ? art.ghostClip[GHOST_COLOURS[i]][cl.clip][g.dir] : art.ghost[GHOST_COLOURS[i]][g.dir];
var sx = (fr % PLAYER_ART_COLS) * GHOST_ART_BOX;
var sy = Math.floor(fr / PLAYER_ART_COLS) * GHOST_ART_BOX;
var gdx = g.x - ra * wsq, gdy = g.y - g.lift * g.sq - ra * hsq;
var gdw = 2 * ra * wsq, gdh = 2 * ra * hsq;
ghostRectDrawn[i] = [gdx, gdy, gdw, gdh];
ctx.drawImage(sheet, sx, sy, GHOST_ART_BOX, GHOST_ART_BOX, gdx, gdy, gdw, gdh);
if (!cl) {
drawLavaBounce(ctx, art.ghostWarm[GHOST_COLOURS[i]] && art.ghostWarm[GHOST_COLOURS[i]][g.dir],
sx, sy, GHOST_ART_BOX, gdx, gdy, gdw, gdh,
[play.ghosts[i].col, play.ghosts[i].row]);
if (ghostBlinkClosed(i, play.clockMs)) drawGhostLids(ctx, i, g.dir, fr, gdx, gdy, gdw, gdh);
}
if (lean) ctx.restore();
}
if (s41()) {
s41DispEvictStale();
if (s41DispQueue.length) s41DispDrain(S41_DISP_PER_PAINT);
if (s41DispShotQueue.length) s41DispDrainShots();
}
ctx.restore();
}
function draw(ctx) {
s41DispPaintDepth += 1;
if (s41DispPaintDepth === 1) {
s41DispShotDeadline = 0; s41DispShotAttempted = false; s41DispShotPaintMs = 0;
s41DispPaintSeq += 1;
s41DispDrawSource[0] = s41DispDrawSource[1] = s41DispDrawSource[2] = s41DispDrawSource[3] = null;
}
try {
if (layersOff) {
drawGhosts(ctx, 'idle');
drawGhosts(ctx, 'strike');
return;
}
var view = hud();
drawGhosts(ctx, 'idle');
if (play.ropeCell) {
var rp = B.cellToScreen(play.ropeCell[0], play.ropeCell[1]);
var rs = cellPx(play.ropeCell[0], play.ropeCell[1]);
var rout = outwardAt(play.ropeCell);
if (view.ropeLive) drawAppendixGlow(ctx, rp[0], rp[1], rs);
drawRope(ctx, rp[0], rp[1], rs, view.ropeLive, rout, play.ropeCell);
drawSign(ctx, rp[0], rp[1], rs, rout, view.ropeLive, play.ropeCell);
}
var pp = screenPos();
var alpha = roundRunning() || play.hunter ? 1 : PLAYER_IDLE_ALPHA;
drawPlayer(ctx, pp[0], pp[1], cellPx(play.col, play.row), alpha);
drawGhosts(ctx, 'strike');
if (play.hunter) {
var hp = hunterPos(play.hunter);
var hg = hunterSegment(play.hunter);
drawHunter(ctx, hp[0], hp[1], cellPx(hg.a[0], hg.a[1]));
}
} finally {
s41DispPaintDepth -= 1;
if (s41DispPaintDepth === 0) {
s41DispShotDeadline = 0; s41DispShotAttempted = false;
}
touchResident(ctx);
}
}
function resetWalker() {
play.col = SPAWN[0]; play.row = SPAWN[1];
play.dir = null; play.want = null; play.prog = 0;
play.facing = PLAYER_FACING_AT_SPAWN;
play.artFrame = 0; play.artRise = 0; play.walkCells = 0;
play.stalled = false;
play.hunter = null;
play.hunterFacing = HUNTER_FACING_AT_SPAWN;
play.tik = null; play.tikCount = 0; play.ghosts = null;
play.wasMoving = false; play.moveEdgeMs = -1e9; play.hitAtMs = -1e9; play.celebrateAtMs = -1e9;
play.ropeCell = null; play.ropeNeighbourCell = null;
play.ropeDropAtMs = 0;
play.hudHold = null;
play.tunnelWraps = 0;
}
function setWant(name) {
var d = DIRS[name];
if (!d) return false;
play.want = d;
if (!play.dir) { if (canGo(d)) { play.dir = d; play.prog = 0; } return true; }
if (play.dir[0] === -d[0] && play.dir[1] === -d[1]) {
if (play.prog === 0) { if (canGo(d)) play.dir = d; return true; }
var n = nextCell(play.col, play.row, play.dir);
if (n && !n[2]) {
play.col = n[0]; play.row = n[1];
play.prog = 1 - play.prog;
play.dir = d;
}
return true;
}
return true;
}
function startRound() {
if (round.phase.kind === 'settled') RD.newRound(round);
if (round.phase.kind !== 'bet-entry') return Promise.resolve(false);
play.banner = '';
return RD.commit(round);
}
function setWager(v) {
if (round.phase.kind !== 'bet-entry') return false;
if (typeof v !== 'bigint' || v < RD.MIN_WAGER || v > round.balanceLamports) return false;
round.wagerLamports = v;
return true;
}
function init(opts) {
opts = opts || {};
needsPaint = typeof opts.paint === 'function' ? opts.paint : null;
loadArt();
resetWalker();
return true;
}
function __hunterProbe() {
var h = play.hunter;
if (!h) return null;
var p = hunterPos(h), g = hunterSegment(h);
return {
x: p[0], y: p[1], stage: h.stage, t: h.t, dot: h.dot,
col: g.a[0], row: g.a[1],
next: g.b ? [g.b[0], g.b[1]] : null,
prog: g.p, wrapped: g.wrapped,
spawn: [h.path[0][0], h.path[0][1]],
target: [h.target[0], h.target[1]],
path: h.path.map(function (c) { return [c[0], c[1]]; }),
approachSteps: h.approachSteps, approachMs: h.approachMs,
withdrawSteps: h.withdrawSteps, fellBack: h.fellBack, ringSize: h.ringSize,
revealReads: h.__revealReads, revealedAtMs: h.__revealedAtMs,
script: h.script,
searchCell: h.searchCell ? [h.searchCell[0], h.searchCell[1]] : null,
path2: h.path2 ? h.path2.map(function (c) { return [c[0], c[1]]; }) : null,
approachSteps2: h.approachSteps2, approachMs2: h.approachMs2,
};
}
root.SwoobahXLPlay = {
init: init, update: update, draw: draw, animating: animating,
eatenMask: function () { return play.eaten; },
hud: hud, banner: function () { return play.banner; },
formatUnits: formatUnits,
setWant: setWant, startRound: startRound, setWager: setWager,
roundState: function () { return round; },
roundRunning: roundRunning,
ropeDropped: function () { return play.ropeCell !== null; },
ropeCell: function () { return play.ropeCell ? [play.ropeCell[0], play.ropeCell[1]] : null; },
ropeNeighbourCell: function () { return play.ropeNeighbourCell ? [play.ropeNeighbourCell[0], play.ropeNeighbourCell[1]] : null; },
playerCell: function () { return [play.col, play.row]; },
repaint: function () { if (needsPaint) needsPaint(); },
SPAWN: SPAWN, TUNNEL_ROWS: TUNNEL_ROWS,
PLAYER_SPEED_CELLS_PER_S: PLAYER_SPEED_CELLS_PER_S,
HUNTER_APPROACH_MS: HUNTER_APPROACH_MS, HUNTER_WITHDRAW_MS: HUNTER_WITHDRAW_MS,
HUNTER_SPAWN_DIST: HUNTER_SPAWN_DIST, HUNTER_STEP_MS: HUNTER_STEP_MS,
HUNTER_WITHDRAW_CELLS: HUNTER_WITHDRAW_CELLS,
SEARCH_SCRIPT_ONE_IN: SEARCH_SCRIPT_ONE_IN, HUNTER_SEARCH_MS: HUNTER_SEARCH_MS,
NOBODY_HERE_TEXT: NOBODY_HERE_TEXT,
PLAYER_RADIUS_CELLS: PLAYER_RADIUS_CELLS, ROPE_RADIUS_CELLS: ROPE_RADIUS_CELLS,
HUNTER_RADIUS_CELLS: HUNTER_RADIUS_CELLS, ROPE_RING_FRAC: ROPE_RING_FRAC,
PLAYER_FILL: PLAYER_FILL, ROPE_DEAD_STROKE: ROPE_DEAD_STROKE,
ROPE_LIVE_FILL: ROPE_LIVE_FILL, HUNTER_FILL: HUNTER_FILL,
ROPE_ART_BOX: ROPE_ART_BOX, ROPE_ART_COLS: ROPE_ART_COLS,
ROPE_ART_FRAMES: ROPE_ART_FRAMES, ROPE_ART_FPS: ROPE_ART_FPS,
ROPE_ART_ANCHOR_X_FRAC: ROPE_ART_ANCHOR_X_FRAC, ROPE_ART_ANCHOR_Y_FRAC: ROPE_ART_ANCHOR_Y_FRAC,
ROPE_ART_COIL_TILE_FRAC: ROPE_ART_COIL_TILE_FRAC, ROPE_ART_COIL_CELLS: ROPE_ART_COIL_CELLS,
ROPE_ART_OUT_CELLS: ROPE_ART_OUT_CELLS, ROPE_ART_PLANE_FOLLOW: ROPE_ART_PLANE_FOLLOW,
ROPE_ART_HANG_SRC: ROPE_ART_HANG_SRC, ROPE_ART_DROP_SRC: ROPE_ART_DROP_SRC,
MAX_FRAME_MS: MAX_FRAME_MS,
PLAYER_PLACEHOLDER_FILL: PLAYER_PLACEHOLDER_FILL,
PLAYER_ART_RADIUS_CELLS: PLAYER_ART_RADIUS_CELLS, PLAYER_ART_LIFT_CELLS: PLAYER_ART_LIFT_CELLS,
PLAYER_ART_FPS: PLAYER_ART_FPS, PLAYER_ART_FRAMES: PLAYER_ART_FRAMES,
PLAYER_WALK_HZ: PLAYER_WALK_HZ, PLAYER_BOB_FRAC: PLAYER_BOB_FRAC,
PLAYER_ART_LIGHT: PLAYER_ART_LIGHT, PLAYER_ART_LIGHT_ALPHA: PLAYER_ART_LIGHT_ALPHA,
PLAYER_SHADOW_DROP_CELLS: PLAYER_SHADOW_DROP_CELLS,
PLAYER_SHADOW_RX_CELLS: PLAYER_SHADOW_RX_CELLS, PLAYER_SHADOW_RY_CELLS: PLAYER_SHADOW_RY_CELLS,
PLAYER_SHADOW_RISE_SHRINK: PLAYER_SHADOW_RISE_SHRINK, PLAYER_SHADOW_FILL: PLAYER_SHADOW_FILL,
__castSet: function (v) {
if (v === 's38' || v === 's41') {
castSet = v;
s41DispRecordBudgetInvalidate(0, true);
if (v === 's41') s41Load();
if (needsPaint) needsPaint();
}
return castSet;
},
__s41DispWarm: function (oneShotsToo) {
if (s41()) {
s41DispScan(!!oneShotsToo); s41DispDrain(1e9);
s41DispFillAll();
s41DispFillSlice(null, true);
}
return s41DispCensus();
},
__castVariant: function (v) {
if (v !== undefined) {
castVariant = v || null;
s41DispRecordBudgetInvalidate(0, true);
var C = CS41();
if (C && s41()) s41BaseFigures().forEach(function (b) { C.ensure(C.figureFor(b, castVariant)); });
if (needsPaint) needsPaint();
}
return castVariant;
},
__castS41: function () {
var C = CS41();
var figs = {}, k;
for (k in S41_GHOST_FIGURES) figs[k] = s41Figure(+k);
return {
set: castSet, variant: castVariant, on: s41(),
tileBoardPx: s41TileBoardPx(),
blink: s41BlinkCheck(),
ghosts: figs, base: S41_GHOST_FIGURES,
walkTilesPerCycle: S41_WALK_TILES_PER_CYCLE,
rim: { frac: S41_RIM_FRAC, fade: S41_RIM_FADE, hueDeg: S41_RIM_HUE_DEG,
chromaMul: S41_RIM_CHROMA_MUL, chromaAdd: S41_RIM_CHROMA_ADD, dL: S41_RIM_DL,
alpha: S41_RIM_ALPHA, bands: LAVA_BOUNCE_BANDS.slice(), fill: s41RimFill },
layersOff: layersOff, drawnArmed: s41DrawnOn,
dispCache: s41DispCensus(),
built: C ? C.__built() : null,
ready: !!(C && s41() && (function () {
for (var j in S41_GHOST_FIGURES) if (!s41Ready(s41Figure(+j))) return false;
return true;
})()),
progress: C ? C.progress() : null,
eyes: C ? C.eyes() : null,
blinkRect: C && figs[0] ? C.blinkRect(figs[0], 'front') : null,
};
},
__s41Drawn: function (i) {
s41DrawnOn = true;
return s41Drawn[i] ? s41Drawn[i] : null;
},
__layersOff: function (v) { if (v !== undefined) { layersOff = !!v; if (needsPaint) needsPaint(); } return layersOff; },
__setManual: function (on) { play.manual = !!on; },
__play: function () { return play; },
__pos: screenPos,
__cellPx: cellPx,
__playerPose: function () {
var moving = playerMoving();
return {
facing: playerFacing(), moving: moving,
frame: moving ? Math.floor(playerWalkPhase() * PLAYER_ART_FRAMES) % PLAYER_ART_FRAMES : 0,
rise: moving ? 0.5 - 0.5 * Math.cos(playerWalkPhase() * TAU) : 0,
walkCells: play.walkCells,
};
},
__breath: function () {
var gh = [];
for (var i = 0; i < GHOST_COLOURS.length; i++) gh.push(breathSine(ALIVE_BREATH_HZ, i * GHOST_BREATH_PHASE_RAD));
return {
clockMs: play.clockMs,
thief: breathSine(ALIVE_BREATH_HZ, PLAYER_BREATH_PHASE),
warden: breathSine(HUNTER_BREATH_HZ, HUNTER_BREATH_PHASE),
ghosts: gh,
hz: { thief: ALIVE_BREATH_HZ, warden: HUNTER_BREATH_HZ, ghost: ALIVE_BREATH_HZ },
phase: { thief: PLAYER_BREATH_PHASE, warden: HUNTER_BREATH_PHASE, ghostStep: GHOST_BREATH_PHASE_RAD },
amp: { thief: ALIVE_BREATH, warden: HUNTER_BREATH, ghost: ALIVE_BREATH },
};
},
__blink: function () {
var out = [];
for (var i = 0; i < GHOST_COLOURS.length; i++) out.push(ghostBlinkClosed(i, play.clockMs));
return { clockMs: play.clockMs, closed: out, colours: GHOST_COLOURS.slice(),
periodMs: BLINK_PERIOD_MS.slice(), offsetMs: BLINK_OFFSET_MS.slice(),
closedMs: BLINK_CLOSED_MS,
eyeCounts: { U: GHOST_EYES.U.map(function (r) { return r.length; }),
D: GHOST_EYES.D.map(function (r) { return r.length; }),
L: GHOST_EYES.L.map(function (r) { return r.length; }),
R: GHOST_EYES.R.map(function (r) { return r.length; }) } };
},
__ghostRect: function (i) { return ghostRectDrawn[i] ? ghostRectDrawn[i].slice() : null; },
__pinClock: function (ms) { play.clockMs = (+ms || 0); return play.clockMs; },
__hunter: __hunterProbe,
__forceBuster: function (fake, dot, forceScript) {
onBuster({ type: 'buster', fake: !!fake, dot: dot, forceScript: forceScript });
},
__readout: readout,
__resetWalker: resetWalker,
__unsubscribeRound: function () { return unsubscribeRound(); },
__placeAt: function (col, row) {
play.col = col; play.row = row; play.prog = 0; play.dir = null; play.want = null;
},
__ghostsVisible: function (on) { play.ghostsHidden = !on; },
__artReady: function () {
var rope = !!(art.ropeDrop.dead && art.ropeDrop.live && art.ropeHang.dead && art.ropeHang.live);
var pellets = !B.pelletsReady || B.pelletsReady();
var r = { player: playerArtReady(), hunter: hunterArtReady(), loom: loomArtReady(), ghosts: ghostsReady(), rope: rope, pellets: pellets, clips: clipsReady(),
hunterClips: hunterClipsReady(),
loaded: art.playerLoaded, hunterLoaded: art.hunterLoaded, loomLoaded: art.loomLoaded, ghostLoaded: art.ghostLoaded,
hunterClipLoaded: art.hclipLoaded,
ghostClips: ghostClipsReady(), ghostClipLoaded: art.ghostClipLoaded,
touch: { off: touchOff, perCadence: TOUCH_PER_CADENCE, maxPerPaint: TOUCH_MAX_PER_PAINT, batch: touchLastBatch,
cadenceMs: TOUCH_CADENCE_MS, revisitMs: TOUCH_REVISIT_MS, clock: 'play', set: touchSet.length,
draws: touchLastDraws, labels: touchLastLabels.slice(), clockMs: touchLastClockMs,
totalDraws: touchDraws, warmRemaining: touchWarmRemaining, windows: touchLastWindows,
warmCovered: touchWarmCount, warmSweeps: touchWarmSweeps, warmLabels: Object.keys(touchWarmCovered).sort(),
lastMs: Math.round(touchLastMs * 1000) / 1000, maxMs: Math.round(touchMaxMs * 1000) / 1000, paints: touchPaints } };
r.all = r.player && r.hunter && r.loom && r.ghosts && r.rope && r.pellets && r.clips && r.hunterClips && r.ghostClips;
return r;
},
__ghostScreen: function (i) { return ghostScreen(i); },
__lavaBounce: function (c, r) { return lavaBounceAt(c, r); },
__lavaFlicker: function (t) {
return { mul: lavaBounceFlicker(t === undefined ? play.clockMs : t),
clockMs: play.clockMs,
depth: LAVA_BOUNCE_FLICKER_DEPTH, harmonic: LAVA_BOUNCE_FLICKER_HARMONIC,
periodMs: LAVA_BREATH_PERIOD_MS_XL / LAVA_BOUNCE_FLICKER_HARMONIC,
breathMs: LAVA_BREATH_PERIOD_MS_XL, alpha: LAVA_BOUNCE_ALPHA };
},
__lavaBounceOff: function (v) { lavaBounceOff = !!v; return lavaBounceOff; },
__lavaFlickerOff: function (v) { lavaFlickerOff = !!v; return lavaFlickerOff; },
__warmReady: function () {
var n = 0, k;
for (k in art.playerWarm) if (art.playerWarm[k]) n += 1;
for (k in art.hunterWarm) if (art.hunterWarm[k]) n += 1;
for (k in art.loomWarm) if (art.loomWarm[k]) n += 1;
var g = 0, c;
for (c in art.ghostWarm) for (k in art.ghostWarm[c]) if (art.ghostWarm[c][k]) g += 1;
return { walkers: n, ghosts: g };
},
__ghostClip: function (i) { return play.ghosts ? ghostClip(i, play.ghosts[i]) : null; },
__hunterLoom: function () { return hunterLoomWeight(); },
__ropeSpriteReady: function (isLive) { return !!ropeSprite(!!isLive); },
__playerClip: function () { return playerClip(); },
__hunterClip: function () { return hunterClip(play.hunter); },
__hunterFacing: function () { return play.hunter ? hunterFacing(play.hunter) : null; },
};
})(typeof window !== 'undefined' ? window : globalThis);