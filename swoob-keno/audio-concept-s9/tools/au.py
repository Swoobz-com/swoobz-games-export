"""AUDIO CONCEPT S9 analysis helpers (ffmpeg decode + numpy)."""
import subprocess, numpy as np, json
SR = 48000
def load(path, ch=2):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, ch).copy()
    return x
def save_wav(path, x):
    x = np.clip(x, -1, 1).astype(np.float32)
    ch = x.shape[1] if x.ndim == 2 else 1
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-i', '-', '-c:a', 'pcm_s16le', path], input=x.tobytes(), check=True)
def db(v): return 20 * np.log10(np.maximum(v, 1e-12))
def rms_env(m, win_ms, hop_ms=None):
    w = int(SR * win_ms / 1000); h = int(SR * (hop_ms or win_ms) / 1000)
    n = max(1, (len(m) - w) // h + 1)
    return np.array([np.sqrt(np.mean(m[i*h:i*h+w] ** 2)) for i in range(n)]), h
def lufs(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    tail = r[r.rfind('Summary:'):]
    out = {}
    for line in tail.splitlines():
        line = line.strip()
        for key, name in (('I:', 'I_LUFS'), ('LRA:', 'LRA_LU'), ('Peak:', 'truepeak_dBFS')):
            if line.startswith(key): out[name] = float(line.split()[1])
    return out
