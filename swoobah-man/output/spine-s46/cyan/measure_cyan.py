"""Current round4 self-check; render candidate and copied stock checks first."""
from pathlib import Path
import runpy
H=Path(__file__).resolve().parent
runpy.run_path(str(H/'measure_reused_r4.py'),run_name='__main__')
runpy.run_path(str(H/'measure_coverage_r4.py'),run_name='__main__')
