"""handoff_d14.py - writes handoff_rigotty.json: per gun, the plates, offsets and the POINTS (M = muzzle, K = rear/knob)
in PLATE-LOCAL px for build_rig.py, for the two modes (A: carriage only, B: carriage + optional barrel)."""
import json, os
import numpy as np
from PIL import Image
from cut_gun_d14 import OUT

geo = json.load(open(os.path.join(OUT, 'geometry_d14.json')))
bar = json.load(open(os.path.join(OUT, 'barrel', 'barrel_meta.json')))
out = {'base_plate': 'art/r3/backdrop/desktop-d14.png (2752x1536), CSS background, NOT redrawn by the rig',
       'draw_order_bottom_to_top': ['basepatch_<g> (static)', 'carriage_<g> (recoil)', 'barrel_<g> (option B, recoil)', 'occluder_<g> (static)', 'muzzle / puff FX'],
       'view_mapping': {k: dict(scale=v['scale'], offset=v['offset'], note='screen = offset + backdrop_px * scale; .ground swells translateY +-6 px') for k, v in geo['views'].items()},
       'guns': {}}
for name, g in geo['guns'].items():
    a = np.array(Image.open(os.path.join(OUT, g['carriage_png'])))[..., 3] > 127
    ys, xs = np.nonzero(a); ox, oy = g['carriage_offset']
    xs = xs + ox; ys = ys + oy
    ax = np.array(g['muzzle_dir_image']); perp = np.array([-ax[1], ax[0]]); tr = np.array(g['trunnion_mid'])
    band = np.abs((xs - tr[0]) * perp[0] + (ys - tr[1]) * perp[1]) <= 6
    t = (xs - tr[0]) * ax[0] + (ys - tr[1]) * ax[1]
    rear = tr + ax * t[band].min(); front = tr + ax * t[band].max()
    b = bar[name]; box, boy = b['barrel_offset']
    loc = lambda p, o: [round(float(p[0] - o[0]), 1), round(float(p[1] - o[1]), 1)]
    out['guns'][name] = dict(
        replaces_old_corner=('bl' if name == 'bl' else 'br') + ' (the old tl/tr/left/right corners have no painted gun on d14: drop them on desktop)',
        plates=dict(basepatch=[g['basepatch_png'], g['basepatch_offset'], g['basepatch_size']],
                    carriage=[g['carriage_png'], g['carriage_offset'], g['carriage_size']],
                    occluder=[g['occluder_png'], g['occluder_offset'], g['occluder_size']],
                    barrel_optionB=[b['barrel_png'], b['barrel_offset'], b['barrel_size']]),
        MIRROR=(1 if name == 'bl' else -1),
        modeA_carriage_only=dict(POINTS_plate_local=[loc(front, (ox, oy)), loc(rear, (ox, oy))],
                                 M_backdrop=[round(float(front[0]), 1), round(float(front[1]), 1)], K_backdrop=[round(float(rear[0]), 1), round(float(rear[1]), 1)],
                                 L_px=round(float(np.hypot(*(front - rear))), 1), axis_image=list(ax), axis_deg_image=g['muzzle_angle_deg_image'],
                                 note='M = front face of the carriage on the trunnion line (shell spawn / muzzle FX anchor), K = rear face. '
                                      'Recoil = the whole truck carriage rolls back along the axis (it is how a truck carriage recoils); '
                                      'barrel "rise" becomes a <=1.5 deg tilt of the carriage about the rear axle hub.',
                                 rear_axle_hub_backdrop=g['hub_rear'], trunnion_mid_backdrop=g['trunnion_mid']),
        modeB_with_barrel=dict(POINTS_plate_local_barrel=[loc(b['muzzle_mouth'], (box, boy)), loc(b['cascabel_end'], (box, boy))],
                               M_backdrop=b['muzzle_mouth'], K_backdrop=b['cascabel_end'], L_px=b['barrel_length_px'],
                               axis_image=b['barrel_axis_image'], axis_deg_image=b['barrel_axis_deg_image'],
                               angle_vs_carriage_axis_deg=b['angle_vs_carriage_axis_deg'],
                               note='barrel = GENERATED (nano-banana-pro/edit), not painted in d14: owner call. Barrel recoils -18 % L along ITS axis '
                                    'and kicks +4 deg about the trunnion; carriage can stay or roll <= 6 % L.'))
json.dump(out, open(os.path.join(OUT, 'handoff_rigotty.json'), 'w'), indent=1)
print(json.dumps(out['guns'], indent=1))
