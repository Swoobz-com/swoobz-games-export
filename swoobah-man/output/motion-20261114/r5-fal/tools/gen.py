"""r5-fal generation (lead, 2026-11-20): candidate SFX + one ambience bed for Swoobah Man via fal's queue API.
Reads FAL_KEY from the environment and never prints it. Hard cap on the ESTIMATED spend; a job that already has a
request id in ledger.json is never submitted again (re-run = resume). python gen.py plan | run
Materials of the scene (r4b BUILD-LOG): brass lanterns, hemp rope, wet stone, lava. Prompt rules from memory
fal-wizper-and-elevenlabs-sfx-gotchas: plain foley words, no Hz figures, no "deep / low / sub / boom"."""
import json, os, sys, time, urllib.request, urllib.error

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
RAW = os.path.join(ROOT, 'raw')
LEDGER = os.path.join(ROOT, 'ledger.json')
CAP_USD = 2.50
EL, MI, MM, SA = ('elevenlabs/sound-effects/v3', 'mirelo-ai/sfx2.0/text-to-audio',
                  'fal-ai/mmaudio-v2/text-to-audio', 'fal-ai/stable-audio-3/small/sfx/text-to-audio')
NEG = 'music, melody, voices, speech, echo, long reverb tail, background noise'
NEG_AMB = 'music, melody, voices, speech, footsteps, bangs, sudden loud sounds, birds'

# slot -> (generation seconds, prompt)
SFX = {
    'start':    (1.0, 'A small brass lantern latch clicks shut, then one soft warm tap on brass. Close, dry, quiet. One short event, then silence.'),
    'dot':      (1.0, 'One tiny pebble tick on wet stone. Very short, soft, close and dry. A single click, then silence.'),
    'power':    (1.0, 'A brass oil lantern flares up: a short soft whoosh of flame catching, warm, with a faint brass ring. One event, then silence.'),
    'rope':     (1.0, 'A coil of thick hemp rope drops from above: a quick fibrous whip through the air that ends in a soft thud on stone. One event, dry.'),
    'ropeLive': (1.0, 'One clean small brass bell tapped once with a soft mallet. Warm, short ring, quiet. A single note, then silence.'),
    'cashout':  (2.0, 'A thick hemp rope pulled tight with a short creak, then one clean warm brass bell note that rings out briefly. Calm and satisfying. One single note, no jingle, no coins.'),
    'strike':   (1.0, 'A quick dull thump of a heavy cloth sack hitting wet stone, with a short gritty scrape. One dry hit, then silence.'),
    'step':     (1.0, 'One heavy leather boot step on wet stone. Slow, close, slightly gritty. A single footstep, then silence.'),
    'search':   (1.0, 'A heavy man turns on the spot on wet stone: a leather creak and a short gravel shuffle. Quiet, close, one short movement.'),
    'lunge':    (1.0, 'A heavy coat swings past very close: one fast cloth whoosh. Short, dry, no impact.'),
    'caught':   (1.0, 'One heavy dull impact of a body against a stone wall. A flat hard thud that stops at once. No ring, no echo, no voice.'),
    'withdraw': (1.0, 'A heavy coat brushing away: soft cloth movement moving off and fading out. Quiet, slow, no footsteps.'),
}
AMB = {
    'ambBed':  'Constant quiet room tone inside a large stone cave beside slow lava: soft steady air movement and a faint continuous rumble. Even and calm from the first second to the last. No drips, no events.',
    'ambDrip': 'Constant quiet room tone inside a large stone cave beside slow lava: soft steady air movement, a faint continuous rumble, and very sparse faint water drips far away. Even and calm, nothing sudden.',
}

def jobs():
    out = []
    for slot, (dur, p) in SFX.items():
        for i, infl in enumerate((0.3, 0.55)):
            out.append((f'{slot}__el{i}', EL, {'text': p, 'duration_seconds': dur, 'prompt_influence': infl, 'output_format': 'pcm_44100'}, -(-dur // 1) * 0.002))
        for i, seed in enumerate((11, 23)):
            out.append((f'{slot}__mm{i}', MM, {'prompt': p, 'negative_prompt': NEG, 'duration': dur, 'seed': seed}, dur * 0.001))
        out.append((f'{slot}__mi', MI, {'prompt': p, 'negative_prompt': NEG, 'duration': dur, 'num_samples': 2, 'seed': 101, 'upload_audio_format': 'wav'}, dur * 2 * 0.01))
        out.append((f'{slot}__sa', SA, {'prompt': p, 'negative_prompt': NEG, 'duration': dur, 'seed': 7, 'output_format': 'wav'}, 0.0206))
    for slot, p in AMB.items():
        out.append((f'{slot}__el0', EL, {'text': p, 'duration_seconds': 15, 'prompt_influence': 0.4, 'output_format': 'pcm_44100', 'loop': True}, 15 * 0.002))
        out.append((f'{slot}__mm0', MM, {'prompt': p, 'negative_prompt': NEG_AMB, 'duration': 12, 'seed': 11}, 12 * 0.001))
        out.append((f'{slot}__sa', SA, {'prompt': p, 'negative_prompt': NEG_AMB, 'duration': 12, 'seed': 7, 'output_format': 'wav'}, 0.0206))
    out.append(('ambBed__mi', MI, {'prompt': AMB['ambBed'], 'negative_prompt': NEG_AMB, 'duration': 12, 'num_samples': 2, 'seed': 101, 'upload_audio_format': 'wav'}, 12 * 2 * 0.01))
    return out

def call(url, body=None):
    req = urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(),
                                 headers={'Authorization': 'Key ' + os.environ['FAL_KEY'], 'Content-Type': 'application/json', 'User-Agent': 'sfx-gen/1'},
                                 method='GET' if body is None else 'POST')
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode()), dict(r.headers)

def save(led):
    with open(LEDGER, 'w', encoding='utf-8') as f:
        json.dump(led, f, indent=1)

def main():
    js = jobs(); est = sum(j[3] for j in js)
    print(f'{len(js)} jobs, estimated {est:.3f} USD, cap {CAP_USD:.2f}')
    if len(sys.argv) < 2 or sys.argv[1] != 'run':
        return
    if est > CAP_USD:
        sys.exit('estimate over the cap: nothing submitted')
    os.makedirs(RAW, exist_ok=True)
    led = json.load(open(LEDGER, encoding='utf-8')) if os.path.exists(LEDGER) else {}
    for key, ep, inp, cost in js:
        if key in led and led[key].get('request_id'):
            continue
        try:
            r, _ = call('https://queue.fal.run/' + ep, inp)
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors='replace')[:300]
            led[key] = {'endpoint': ep, 'input': inp, 'est_usd': cost, 'error': f'submit {e.code}: {msg}'}
            save(led); print('SUBMIT FAIL', key, e.code, msg)
            if e.code in (401, 403):
                sys.exit('account refused the first paid call: stopped')
            continue
        led[key] = {'endpoint': ep, 'input': inp, 'est_usd': cost, 'request_id': r['request_id'], 'status_url': r['status_url'], 'response_url': r['response_url']}
        save(led)
    t0 = time.time()
    while time.time() - t0 < 540:
        todo = [k for k, v in led.items() if v.get('request_id') and not v.get('files') and not v.get('error')]
        if not todo:
            break
        for k in todo:
            v = led[k]
            try:
                st, _ = call(v['status_url'])
                if st.get('status') != 'COMPLETED':
                    continue
                res, hd = call(v['response_url'])
            except urllib.error.HTTPError as e:
                v['error'] = f'result {e.code}: ' + e.read().decode(errors='replace')[:300]; save(led); print('RESULT FAIL', k, v['error']); continue
            au = res.get('audio'); au = au if isinstance(au, list) else [au]
            v['billable_units'] = hd.get('x-fal-billable-units') or hd.get('X-Fal-Billable-Units')
            v['seed'] = res.get('seed') or res.get('seeds'); v['files'] = []
            for n, a in enumerate(au):
                ext = os.path.splitext(a['url'].split('?')[0])[1] or '.bin'
                fn = f'{k}_{n}{ext}' if len(au) > 1 else f'{k}{ext}'
                urllib.request.urlretrieve(a['url'], os.path.join(RAW, fn)); v['files'].append(fn)
            save(led); print('ok', k, v['files'], 'units', v['billable_units'])
        time.sleep(1.5)
    left = [k for k, v in led.items() if not v.get('files')]
    print('done; without files:', left)

main()
