"""Current round3 builder. Frozen earlier builders live under r1/ and r2/archive/."""
from pathlib import Path
import runpy
runpy.run_path(str(Path(__file__).resolve().with_name('build_r3.py')),run_name='__main__')
