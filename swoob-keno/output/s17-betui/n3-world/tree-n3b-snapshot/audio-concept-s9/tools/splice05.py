"""AUDIO CONCEPT S9: move the C05 break to contact + 90 ms by repeating a slice of the quiet trough between contact and
break (5 ms equal-power crossfades at zero crossings). Raw stays untouched; this edits edit/sfx_05_boat_hit.wav in place
from a fresh edit_sfx.py output."""
import numpy as np, json
from au import *
p = '../edit/sfx_05_boat_hit.wav'; J = json.load(open(p[:-4] + '.json'))
m = load(p, 1)[:, 0]
e5 = lambda x: db(np.array([np.sqrt(np.mean(x[i:i + 240] ** 2)) for i in range(0, len(x) - 240, 48)]))
e = e5(m); contact = 5 + int(np.argmax(e[5:40])); brk = 40 + int(np.argmax(e[40:120]))
need = (contact + 90) - brk
tr = contact + 15 + int(np.argmin(e[contact + 15:brk - 10]))      # trough centre (ms)
zc = lambda i: i + int(np.argmax(np.diff(np.sign(m[i:i + 480])) != 0))
i = zc(tr * 48); L = need * 48; X = 240
ins = m[i - L:i].copy()                                              # the trough material just before the cut point
w = np.linspace(0, np.pi / 2, X)
a = np.concatenate([m[:i], np.zeros(L)]); b = np.concatenate([np.zeros(i - X), ins, m[i:]])
# crossfade: m[:i] -> ins over X samples before i, then ins -> m[i:] over X samples at i + L - X
y = np.concatenate([m[:i - X], m[i - X:i] * np.cos(w) + ins[:X] * np.sin(w), ins[X:L - X],
                    ins[L - X:] * np.cos(w) + m[i:i + X] * np.sin(w), m[i + X:]])
y *= 10 ** (-3 / 20) / np.abs(y).max()
save_wav(p, y[:, None])
e2 = e5(y); c2 = 5 + int(np.argmax(e2[5:40])); b2 = 40 + int(np.argmax(e2[40:150]))
J.update({'splice': {'reason': 'break was %d ms after contact; wreck frame 1 is at +90 (draw.js:14, :94)' % (brk - contact),
                     'inserted_ms': need, 'at_file_ms': round(i / 48, 2), 'crossfade_ms': 5},
          'contact_file_ms': c2 + 2.5, 'break_file_ms': b2 + 2.5, 'break_after_contact_ms': b2 - c2, 'length_ms': round(len(y) / 48, 1)})
json.dump(J, open(p[:-4] + '.json', 'w'), indent=1, default=float)
print('contact', contact, 'break', brk, '-> inserted', need, 'ms at', round(i / 48, 1), '| new contact', c2, 'break', b2, 'gap', b2 - c2)
