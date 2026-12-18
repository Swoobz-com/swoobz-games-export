"""prints the markdown tables of README.md from results.json (so the README numbers are never typed by hand)"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
r = json.load(open(os.path.join(HERE, '..', 'results.json')))
S = json.load(open(os.path.join(HERE, '..', 'seeds.json')))
tempi = list(r['tempi'].keys())
NAME = {'normal': 'normaal', 'turbo': 'turbo', 'turbo4x': 'turbo 4x trager (extra)'}
fmt = lambda x, d=2: ('%.' + str(d) + 'f') % x

print('### Rondes\n')
print('| ronde | server seed (eerste 16) | picks | getrokken (schotvolgorde) | raak (patroon) | hits | uitbetaling / inzet |')
print('|---|---|---|---|---|---|---|')
for i, x in enumerate(S['rounds']):
    n = r['tempi']['normal']['rounds'][i]['settled_record']
    print('| %d %s | `%s...` | %s | %s | `%s` | %d | %s / %s micro |' % (i + 1, x['id'].split('-', 1)[1], x['serverSeed'][:16], ' '.join(map(str, S['picks'])), ' '.join(map(str, x['drawn'])), x['hitPattern'], x['hits'], n['payout'], n['wager']))
print('\nVolledige seeds, nonce 0-3, clientSeed `%s`, tag `%s`: `seeds.json` en `results.json`.\n' % (S['clientSeed'], S['tag']))

print('### Zelfde uitkomst in alle tempi\n')
print('| ronde | tempo vs normaal | settled-record byte-gelijk | sha256 gelijk | = seed-zoekactie (getrokken + hits) |')
print('|---|---|---|---|---|')
for x in r['same_gameplay']:
    print('| %d | %s | %s | %s | %s |' % (x['round'], x['normal_vs'], x['settled_record_identical'], x['settled_record_sha256_equal'], x['matches_seed_search_drawn_and_hits']))

print('\n### Bestanden: duur en pieken\n')
print('| bestand | duur s | sample-piek dBFS | true peak dBTP (4x) | ffmpeg dBTP | ffmpeg LUFS geintegreerd | binnenste == sessiebestand |')
print('|---|---|---|---|---|---|---|')
for t in tempi:
    for k, f in r['tempi'][t]['files'].items():
        print('| `%s` | %s | %s | %s | %s | %s | %s |' % (f['file'], fmt(f['seconds']), fmt(f['sample_peak_dBFS']), fmt(f['true_peak_dBTP']), f['ffmpeg_true_peak_dBTP'], f['ffmpeg_lufs_integrated'], f.get('interior_equals_session_exactly', '-')))
print('\nHoogste true peak van alle bestanden: **%s dBTP** (grens -1,0): %s\n' % (fmt(r['worst_true_peak_dBTP_all_files']), 'binnen' if r['peak_gate_minus_1_0_dBTP'] else 'BOVEN'))

print('### Cue-tellingen per ronde (uit het eigen cue-log van het spel; per cel: gespeeld/afgevuurd, dan alleen wat niet 0 is)\n')
print('`ch` = oudere stem van dezelfde cue is weggefaded door een nieuwe inzet (choke) · `fl` = inzet door de flam-vloer (30 ms) later gezet · `max` = meeste gelijktijdige stemmen van die cue · `late` = grootste vertraging in ms. Elke drop-reden staat apart.\n')
print('| ronde | geluid | ' + ' | '.join(NAME[t] for t in tempi) + ' |')
print('|---|---|' + '---|' * len(tempi))
for i in range(4):
    cues = []
    for t in tempi:
        for c in r['tempi'][t]['rounds'][i]['cue_table']:
            if c not in cues: cues.append(c)
    order = ['CANNON', 'DRAWN', 'HIT', 'CHEST', 'SINK', 'HINGE', 'JINGLE']
    for c in [c for c in order if c in cues]:
        cells = []
        for t in tempi:
            row = r['tempi'][t]['rounds'][i]['cue_table'].get(c)
            if not row: cells.append('-'); continue
            s = '%d/%d' % (row.get('played', 0), row['fired'])
            for k in sorted(row):
                if k.startswith('dropped') or k in ('not-ready', 'silent-pre-gesture', 'cancelled', 'once-per-round', 'queued-resume'): s += ', **%s %d**' % (k, row[k])
            if row['voices_choked(older voice faded)']: s += ', ch %d' % row['voices_choked(older voice faded)']
            if row['shifted_by_flam_floor']: s += ', fl %d' % row['shifted_by_flam_floor']
            s += ', max %d' % row['max_simultaneous_voices']
            if row['late_ms_max']: s += ', late %d' % row['late_ms_max']
            cells.append(s)
        print('| %d | %s | %s |' % (i + 1, c, ' | '.join(cells)))

print('\n### Meetcondities\n')
print('| tempo | display | gemeten rAF Hz (kale pagina) | CPU voor / na (%) | wachttijd s | CPU-vertraging | capture-onderbrekingen | frames | Chrome |')
print('|---|---|---|---|---|---|---|---|---|')
for t in tempi:
    v = r['tempi'][t]
    print('| %s | %s | %s | %s / %s | %s | %s | %d | %d | %s |' % (NAME[t], v['display'], fmt(v['raf_hz_measured'], 1), v['cpu_before_after_percent'][0], v['cpu_before_after_percent'][1], v['cpu_waited_s'], ('%dx' % v['cpu_throttle']) if v['cpu_throttle'] else 'geen', v['capture']['discontinuities'], v['capture']['frames'], v['chrome']))
