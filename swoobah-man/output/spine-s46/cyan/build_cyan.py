"""Round4: restore the byte-frozen approved deformation; only renderer coverage changes."""
from pathlib import Path
import hashlib
H=Path(__file__).resolve().parent
source=(H/'cyan-r3.json').read_bytes()
assert hashlib.md5(source).hexdigest()=='57e08ebb21b6fb83c622c5e2b8c37ee1'
(H/'cyan.json').write_bytes(source)
print('Round4 rig restored byte-identical to round3; no deformation rebuilt.')
