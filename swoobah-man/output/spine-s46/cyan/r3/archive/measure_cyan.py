"""Current round3 pixel self-check. Frozen earlier instruments remain in their round archives."""
from pathlib import Path
import runpy
runpy.run_path(str(Path(__file__).resolve().with_name('measure_r3.py')),run_name='__main__')
