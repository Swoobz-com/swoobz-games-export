"""Current round-2 entry point. Round-1 source is frozen at r1/build_cyan.py.
This rebuilds from the archived weighted rig and settled physics bake; no plate writes.
"""
from pathlib import Path
import runpy
runpy.run_path(str(Path(__file__).resolve().with_name('build_r2.py')),run_name='__main__')
