"""motion-summary.py <motion-check-*.json> <out summary json>: the numbers quoted in BUILD-LOG from tools/motion.cjs.

CONT = the continuous windows (steam, F-B, F-N1, P10 lava south of the stones, SN1 + P03 around it): they must HOLD exactly when reduced motion is ON and ramp smoothly when it goes OFF.
TRANS = the E1 window (eruption, sparks, flash, S15 nudge) + the bubble window: transients, they must fade out within 0.4 s.
Per-frame value = mean |dL*| of the window against the previous frame (50 ms steps)."""
import json, sys, statistics as st
d = json.load(open(sys.argv[1]))
CONT = ('steam', 'fb', 'fn1', 'p10')
def cm(r):          # mean of the continuous windows' per-frame mean change
    return sum(r['d'][k][0] for k in CONT) / len(CONT)
def mx(r, k): return r['d'][k][1]
out = {'viewport': d['viewport'], 'stepMs': d['stepMs'], 'pageErrors': d['pageErrors']}

# ---- load ramp
f = d['scenarios']['load']['frames'][1:]
c = [cm(r) for r in f]
steady = st.mean(c[-30:])
zone = [r['d']['zone'][0] for r in f]
jump = max(abs(c[i] - c[i - 1]) for i in range(1, len(c)))
steadyJump = max(abs(c[i] - c[i - 1]) for i in range(len(c) - 40, len(c)))      # the same statistic over the last 40 frames of the load series (full speed): the noise floor of the metric
# the speed ramp: expected per-frame change ~ rate(t) * steady. rate(t) = smooth(t/3500)
def sm(x): x = min(1, max(0, x)); return x * x * (3 - 2 * x)
dev = []
for r, v in zip(f, c):
    t = r['clock']; exp = sm(t / 3500.0) * steady
    dev.append(abs(v - exp))
perwin = {}
for k in CONT:
    v = [r['d'][k][0] for r in f]; sv = v[-40:]
    perwin[k] = {'maxPerFrameDuringRamp(0-3.5s)': round(max(x for r, x in zip(f, v) if r['clock'] <= 3500), 4), 'maxPerFrameAtFullSpeed(last 40 frames)': round(max(sv), 4),
                 'maxPixelChangeDuringRamp_dLstar': max(r['d'][k][1] for r in f if r['clock'] <= 3500), 'maxPixelChangeAtFullSpeed_dLstar': max(r['d'][k][1] for r in f[-40:])}
at = lambda t: next(i for i, r in enumerate(f) if r['clock'] >= t)
out['load'] = {
    'frames': len(f), 'steadyContinuousMeanPerFrame_dLstar': round(steady, 4),
    'maxContinuousMeanPerFrame': round(max(c), 4), 'maxContinuousStep_between_adjacent_frames': round(jump, 4), 'sameStatistic_atFullSpeed_last40frames': round(steadyJump, 4),
    'around_the_end_of_the_ramp_3500ms': {str(f[i]['clock']): round(c[i], 4) for i in range(at(3000), at(4100), 2)},
    'maxZoneMeanPerFrame': round(max(zone), 4), 'zoneMeanPerFrame_before_first_event(<2.8s)_max': round(max(z for r, z in zip(f, zone) if r['clock'] < 2800), 4),
    'maxAbsDeviationFromTheSpeedRampModel': round(max(dev), 4),
    'perWindow_rampVsFullSpeed': perwin,
    'sn1': 'one stone draw + one ring draw per paint in every frame: %s' % all(r['sn1']['stoneDraws'] == r['sn1']['paints'] and r['sn1']['ringDraws'] == r['sn1']['paints'] and r['sn1']['nonOpaqueDraws'] == 0 for r in d['scenarios']['load']['frames']),
}

# ---- reduced ON / OFF
rm = {}
allSn1 = True; nfr = 0
for k, s in d['scenarios'].items():
    if k == 'load': continue
    fr = s['pre'] + [s['atToggle']] + s['on'] + [s['atResume']] + s['off']
    for r in fr:
        nfr += 1
        allSn1 &= (r['sn1']['stoneDraws'] == r['sn1']['paints'] and r['sn1']['ringDraws'] == r['sn1']['paints'] and r['sn1']['nonOpaqueDraws'] == 0)
    pre = st.mean(cm(r) for r in s['pre'][1:])
    ons = s['on']
    contOn = max(max(r['d'][kk][1] for kk in CONT) for r in ons)         # max pixel change of any continuous window while reduced is ON
    contOnMean = max(cm(r) for r in ons)
    # transient fade: first index after which every later 'on' frame has e1+zone == 0
    last_nonzero = max([i for i, r in enumerate(ons) if r['d']['zone'][0] > 0] or [-1])
    tw = [r['tw'] for r in ons[:10]]
    toggleZero = max(v for kk, v in ((kk, s['atToggle']['d'][kk][1]) for kk in s['atToggle']['d']))
    resumeZero = max(s['atResume']['d'][kk][1] for kk in s['atResume']['d'])
    off = s['off']
    oc = [cm(r) for r in off]
    offJump = max([abs(oc[i] - oc[i - 1]) for i in range(1, len(oc))] or [0])
    ssoff = st.mean(oc[-40:]) if len(oc) >= 40 else None
    rm[k] = {
        'label': s.get('label', ''), 'clockAtToggle': s['atToggle']['clock'], 'mtAtToggle': s['atToggle']['mt'],
        'preToggleContinuousMeanPerFrame': round(pre, 4),
        'repaintAtToggle_maxPixelChange_dLstar': toggleZero,
        'ON_continuousWindows_maxPixelChange_while_held': contOn,
        'ON_transientWeight_first10frames': tw, 'ON_lastFrameWithAnyChange_ms_after_toggle': (last_nonzero + 1) * d['stepMs'] if last_nonzero >= 0 else 0,
        'ON_everyFrameAfter_that_isIdentical': all(r['d']['zone'][0] == 0 and r['d']['zone'][1] == 0 for r in ons[last_nonzero + 1:]),
        'repaintAtResume_maxPixelChange_dLstar': resumeZero,
        'OFF_continuousMeanPerFrame_at_0.5s/1.5s/3s/5s': [round(oc[i], 4) for i in (9, 29, 59, 99) if i < len(oc)],
        'OFF_steadyContinuousMeanPerFrame': round(ssoff, 4) if ssoff else None, 'OFF_maxStepBetweenAdjacentFramesContinuous': round(offJump, 4),
        'OFF_maxContinuousMeanPerFrame': round(max(oc), 4),
    }
out['reducedOnOff'] = rm
out['sn1_everyFrame_oneStoneOneRing_opaque'] = {'frames_checked': nfr + len(d['scenarios']['load']['frames']), 'allOk': bool(allSn1)}
sn = d['sn1']
steps = [x['centroidShiftPx'] for x in sn['stone']]
out['sn1_loop'] = {'frames': sn['count'], 'periodMs': sn['periodMs'], 'frameMs': sn['frameMs'],
                   'stone_step_meanAbsRGBA': [x['meanAbsRGBA'] for x in sn['stone']], 'wrap_23_to_0': sn['stone'][-1], 'step_22_to_23': sn['stone'][-2], 'step_0_to_1': sn['stone'][0],
                   'ring_wrap_23_to_0': sn['ring'][-1], 'ring_step_22_to_23': sn['ring'][-2], 'centroidShift_max_px': max(steps), 'indexAt': sn['indexAt']}
json.dump(out, open(sys.argv[2], 'w'), indent=1)
print(json.dumps(out, indent=1)[:6000])
