"""Preflight only. No generation, source-asset edits or accepted-art claims.
The bound concerns the SAME region for luma and numeral contrast.
A separate dark numeral backing on a brighter face is not ruled out.
"""
from pathlib import Path
import json
P = Path(__file__).resolve().parent

def linear(x):
    v = x / 255
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

cream = sum(w * linear(c) for w, c in zip((0.2126, 0.7152, 0.0722), (243, 230, 200)))
limit = (cream + 0.05) / 4.5 - 0.05
ceiling = 255 * (1.055 * limit ** (1 / 2.4) - 0.055)
data = {
    'status': 'BLOCKED_PREFLIGHT_NOT_ASSET_QA',
    'generation_count': 0, 'spent_usd': 0, 'cap_usd': 0.75,
    'foreground': '#F3E6C8', 'foreground_relative_luminance': cream,
    'contrast_bounds': [
        {'background_BT709_L': v, 'contrast_upper_bound': (cream + 0.05) / (linear(v) + 0.05), 'target': 4.5, 'pass': False}
        for v in (120, 135, 140, 145)
    ],
    'necessary_max_BT709_L_same_region_for_4_5': ceiling,
    'method': 'Jensen convexity: relative Y >= linear(mean gamma-encoded BT709 L). Bounds contrast against mean relative Y and achievable minimum contrast over the same region. Neutral uniform grey attains the bound; saturated timber does not.',
    'scope_warning': 'Not a proof against a bright average face with a separate dark numeral backing. No alternative numeral treatment or measurement ROI was authorised.',
    'generation_blocker': 'Required image_gen tool exposes no pricing quote; USD0.75 cap cannot be preflighted through it. No account/model failure observed, no fallback attempted.',
    'unrun_asset_gates': [
        'Idle face L135-145 and S110-125', 'Logs-face deltaL<=20', 'Taper<=6pct',
        'Aspect1.10/source width352', 'Side logs12-14pct each/face>=72pct',
        'Lit faceL200-220/hue44-50deg', 'Lit logs deltaL<=15', 'Idle-lit alphaIoU>=0.98',
        'Bloom20-30px', 'Shadow darkening45pct/falloff12-16px at88px', 'Edge green spill<2/255',
        'Chest body60-70pct of cell/15pct margin', 'Chest bodyIoU>=0.95', 'Coin count8-12',
        '88px lid readability', 'Live-rect composite proof', 'Rest-body headroom'
    ],
    'independent_art_approval': 'NOT_RUN'
}
(P / 'preflight-numbers.json').write_text(json.dumps(data, indent=2) + '\n', encoding='utf-8')
print(json.dumps(data, indent=2))
