"""handoff_r2.py - writes r2/handoff_rigotty.json (round 2) from the measured r2 files. Coordinates: backdrop px of
desktop-d14.png, y DOWN, angles in image convention (clockwise-positive on screen). Spine is y-up: Spine rotation = -angle."""
import json, os
R2 = os.path.dirname(os.path.abspath(__file__)); PK = os.path.dirname(R2); os.chdir(PK)
geo = json.load(open('geometry_d14.json'))['guns']; bm = json.load(open('barrel/barrel_meta.json'))
dn = json.load(open('r2/patch/deshadow_numbers.json')); ph = json.load(open('r2/phone/phone_layout_r2.json'))
gf = json.load(open('r2/qa/gfire_v2_numbers.json')); fx = json.load(open('r2/qa/numbers_fx_r2.json'))
guns = {}
for g in ('bl', 'br'):
    G = geo[g]; B = bm[g]; D = dn[g]
    ang = B['barrel_axis_deg_image']
    guns[g] = dict(
        draw_order_bottom_to_top=[
            dict(slot='basepatch', file=f'r2/patch/basepatch_r2_{g}.png', offset=D['basepatch_r2_offset'], bone='root (static)', blend='normal',
                 note='REPLACES round-1 basepatch_<g>.png: larger (carriage + 22 px shadow reach), painted contact shadow removed'),
            dict(slot='shadow', file=f'r2/patch/shadow_{g}.png', offset=D['shadow_offset'], bone='carriage (recoils)', blend='normal',
                 note='the painted contact shadow, riding the cart; at rest the stack reproduces d14'),
            dict(slot='carriage', file=G['carriage_png'], offset=G['carriage_offset'], bone='carriage (recoils)', blend='normal'),
            dict(slot='barrel', file=f'r2/barrel/barrel_{g}.png', offset=B['barrel_offset'], bone='barrel (child of carriage, +3 deg muzzle-up kick about the trunnion)', blend='normal',
                 note='mode B, bronze; alt: r2/barrel/barrel_%s_alt_d14exact.png' % g),
            dict(slot='occluder', file=G['occluder_png'], offset=G['occluder_offset'], bone='root (static)', blend='normal'),
            dict(slot='muzzle', file='r2/fx/muzzle_flash_{0,1,2}.png', bone='muzzle (child of barrel, gap 0 at the mouth)', blend='normal')],
        pivots=dict(trunnion_mid=G['trunnion_mid'], barrel_mouth=B['muzzle_mouth'], cascabel_end=B['cascabel_end'],
                    hub_rear=G['hub_rear'], hub_front=G['hub_front']),
        recoil=dict(direction_image=G['recoil_dir_image'], amplitude_px=34.0, rule='-18 pct of the mode-A carriage length L (bl 190.5, br 191.3) along the carriage axis; group = carriage bone',
                    barrel_kick_deg=3.0),
        muzzle_region=dict(pivot_px=[20, 96], barrel_axis_deg_image=ang,
                           placement=('rotation %.2f deg (image), no flip' % ang) if g == 'bl' else
                                     ('flipX, rotation %.2f deg (image) so the plate lit side stays screen-up' % (180 + ang)),
                           plate_scale_note='plates are cut at 1 plate px = 1 backdrop px (the barrel is 246 px long); scale with the backdrop view scale'))
hand = dict(round=2, date='2026-09-23', spec='output/artotty-s7/RULING-GUNS.md', coordinates='backdrop px of art/r3/backdrop/desktop-d14.png, y down; image-angle convention; Spine rotation = -image angle',
            desktop_guns=guns,
            muzzle_timeline_24fps=dict(frames=[dict(file='r2/fx/muzzle_flash_0.png', frames=1, ms=[0, 42]), dict(file='r2/fx/muzzle_flash_1.png', frames=2, ms=[42, 125]),
                                               dict(file='r2/fx/muzzle_flash_2.png', frames=4, ms=[125, 292])], total_ms=292, blend='normal', size=[288, 192], pivot=[20, 96]),
            hit_timeline_24fps=dict(frames=[dict(file='r2/fx/fire_hit_0_<px>.png', frames=1, ms=[0, 42], add='r2/fx/fire_core_add_<px>.png ADDITIVE on this frame only'),
                                            dict(file='r2/fx/fire_hit_1_<px>.png', frames=2, ms=[42, 125]), dict(file='r2/fx/fire_hit_2_<px>.png', frames=3, ms=[125, 250])],
                                    total_ms=250, rig_scale='0.75 -> 1.25 linear over the 6 frames', px='176 desktop (88 px cell @2x), 120 phone (60 px cell @2x), 256 master',
                                    attachment_size_cells_at_scale_1=1.4,
                                    why_1p4=('G-FIRE-v2 self-check (flat raft host): K 1.0 FAILS (a) on every fire frame (22-32 %% of the cell); smallest passing K: desktop %s, phone %s. K = 1.4 passes both.'
                                             % (gf['desktop']['smallest_passing_K'], gf['phone']['smallest_passing_K'])),
                                    rg_c5='module const, identical on every hit', blend='normal (core additive)',
                                    alt='r2/fx/fire_hit_1_open_<px>.png = F1 as generated (open centre); fails (a) harder'),
            phone=dict(layout='r2/phone/phone_layout_r2.json', plate='r2/phone/bastion_bl_r2.png', **{k: ph[k] for k in ('gun_group', 'variants')},
                       note='muzzle lands at %s %% (ruling estimate 21.4 %%, 89.4 %%): barrel mouth of mode B rotated -15 deg about the wheelbase centre' % ph['variants']['bastion030']['muzzle_pct']),
            round1_files_superseded=['basepatch_<g>.png -> r2/patch/basepatch_r2_<g>.png (+ shadow_<g>.png)', 'barrel/barrel_<g>.png -> r2/barrel/barrel_<g>.png',
                                     'fx/muzzle_flash_*.png -> r2/fx/muzzle_flash_*.png', 'fx/fire_burst_*.png + fx/fire_core_add_* -> r2/fx/fire_hit_* + r2/fx/fire_core_add_*',
                                     'phone/bastion_bl.png -> r2/phone/bastion_bl_r2.png (bastion_br dropped: one bastion on phone)'])
json.dump(hand, open('r2/handoff_rigotty.json', 'w'), indent=1)
print('ok')
