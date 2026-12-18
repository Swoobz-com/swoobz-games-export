"""Current round-2 pixel self-check entry point; no diagnostic-dot head claims.
Original instrument is archived in r1/measure_cyan.py. Run after render_r2.mjs.
"""
from pathlib import Path
import runpy
runpy.run_path(str(Path(__file__).resolve().with_name('score_r2.py')),run_name='__main__')
