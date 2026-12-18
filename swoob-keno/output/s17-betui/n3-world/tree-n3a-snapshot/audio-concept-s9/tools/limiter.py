"""AUDIO CONCEPT S9: look-ahead sample-peak limiter (gain computer on |x|, 1.5 ms look-ahead with a matching attack ramp,
exponential release). Returns the output and the gain curve (for reporting gain reduction)."""
import numpy as np
from au import SR
def limit(x, ceiling_db=-1.0, look_ms=1.5, release_ms=40.0):
    c = 10 ** (ceiling_db / 20); L = max(1, int(look_ms * SR / 1000))
    need = np.minimum(1.0, c / np.maximum(np.abs(x), 1e-12))            # per-sample required gain
    # look-ahead: the gain at n must already satisfy every sample in [n, n+L]
    pad = np.concatenate([need, np.ones(L)])
    from numpy.lib.stride_tricks import sliding_window_view
    req = sliding_window_view(pad, L + 1).min(axis=1)[:len(x)]
    g = np.empty_like(req); r = np.exp(-1.0 / (release_ms * SR / 1000)); cur = 1.0
    for n in range(len(req)):
        cur = req[n] if req[n] < cur else min(req[n], 1 - (1 - cur) * r)  # instant down (pre-ramped by look-ahead), slow up
        g[n] = cur
    # smooth the attack: a linear ramp over the look-ahead window into every gain drop
    k = np.ones(L) / L; gs = np.convolve(np.concatenate([np.ones(L - 1), g]), k, mode='valid')[:len(g)]
    g = np.minimum(g, gs) if False else gs
    g = np.minimum(g, req) ; y = x * g
    return y, g
