"""grid.py -- render ONE ghost frame per candidate light rig and print the A8 table for each.

    python output/s35/grid.py "cfgA" "cfgB" ...
"""
import os, sys, subprocess, importlib.util
SM = r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man'
os.chdir(SM)
BL = r'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
spec = importlib.util.spec_from_file_location('probe', 'output/s35/probe.py')
pr = importlib.util.module_from_spec(spec); spec.loader.exec_module(pr)

WHO = {'ghost': ('ghost_cyan', (18, 36, 494, 497), 256, ['--lift', '1.00', '--gamma', '0.94', '--bloom', '0.62', '--radius', '7'], '#76f9e3'),
       'thief': ('thiefglb', (93, 5, 415, 433), 128, ['--lift', '0.90', '--gamma', '1.02', '--bloom', '0.62', '--radius', '7'], None),
       'warden': ('wardenglb', (39, 36, 430, 456), 128, ['--lift', '0.90', '--gamma', '1.0', '--bloom', '0.62', '--radius', '7'], None)}


def run(cfg, who='ghost', label=None, post=None):
    root, bbox, box, dpost, hem = WHO[who]
    post = post.split() if post else dpost
    env = dict(os.environ); env['SWOOBAH_S35_E'] = cfg
    tag = '_g' + who
    subprocess.run([BL, '-b', 'output/blender/cast.blend', '--python', 'tools/blender-cast.py', '--',
                    'rewalk', root, 'D', '--frames', '1', '--tag', tag],
                   env=env, capture_output=True, check=True)
    subprocess.run([sys.executable, 'tools/blender-post.py', tag, 'D'] + post, check=True, capture_output=True)
    return pr.report(tag + 'D', bbox, box, label or cfg[:30], hem)


if __name__ == '__main__':
    who = 'ghost'
    args = sys.argv[1:]
    if args and args[0] in WHO: who = args.pop(0)
    post = None
    if '--post' in args:
        i = args.index('--post'); post = args[i + 1]; args = args[:i] + args[i + 2:]
    for c in args:
        run(c, who, None, post)
