"""r6-party generation (lead, 2026-11-20): the owner asked for a cheerful party-board-game sound. Original sound in that
genre: bouncy looping music + cartoon cues for the same 12 cue slots. No game, studio or character names in any prompt.
Reads FAL_KEY from the environment and never prints it. Hard cap on the ESTIMATED spend; a job that already has a
request id in ledger.json is never submitted again (re-run = resume). python -B gen.py plan | run"""
import json, os, sys, time, urllib.request, urllib.error

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
RAW = os.path.join(ROOT, 'raw')
LEDGER = os.path.join(ROOT, 'ledger.json')
CAP_USD = 3.00
EL, MI, MM = 'elevenlabs/sound-effects/v3', 'mirelo-ai/sfx2.0/text-to-audio', 'fal-ai/mmaudio-v2/text-to-audio'
ELM, SAM = 'elevenlabs/music/v2.5', 'fal-ai/stable-audio-3/medium/text-to-audio'
NEG = 'voices, speech, singing, crowd, long reverb tail, background noise, drum loop'
NEG_MUS = 'vocals, singing, speech, crowd, applause, sad, dark, slow, long intro, fade out, silence'

# slot -> (generation seconds, prompt)
SFX = {
    'start':    (1.5, 'Cartoon game start jingle: three quick bright xylophone notes going up, ending on one sparkling glockenspiel ding. Cheerful, bouncy, very short. Dry, close. Then silence.'),
    'dot':      (1.0, 'One tiny cute bubble pop, like a cartoon coin blip. Bright, round, very short. A single pop, then silence.'),
    'power':    (1.5, 'Cartoon power-up: a fast sparkling upward glissando on glockenspiel with a magical shimmer. Bright, happy, short. One event, then silence.'),
    'rope':     (1.5, 'Cartoon slide whistle going down quickly, ending in a springy boing. Playful, funny, short. One event, then silence.'),
    'ropeLive': (1.0, 'Two quick bright toy bell dings, the second higher than the first. Happy, clear, short. Then silence.'),
    'cashout':  (2.0, 'Short happy cartoon success jingle: a quick rising marimba and glockenspiel arpeggio that ends on a bright sparkling chord. Cheerful, warm, under one second. No coins, no voice. Then silence.'),
    'strike':   (1.0, 'One cartoon bonk: a hollow wooden knock with a short rubbery boing. Funny, punchy, very short. A single hit, then silence.'),
    'step':     (1.0, 'One soft comic stomp: a single short round tuba note like a big cartoon character taking one step. Bouncy, short, dry. One note, then silence.'),
    'search':   (1.0, 'Two plucked pizzicato string notes going up like a curious question. Playful, sneaky, short and dry. Then silence.'),
    'lunge':    (1.0, 'One fast cartoon zip whoosh, like a character dashing off screen. Bright, quick, dry. One event, no impact, then silence.'),
    'caught':   (1.0, 'One cartoon bump: a soft rubber mallet bonk on a hollow wooden block with a tiny spring wobble. Comic, short, dry. A single hit, no voice, then silence.'),
    'withdraw': (1.5, 'Cartoon tiptoe away: four quick soft pizzicato plucks going down and getting quieter. Sneaky, playful, dry. Then silence.'),
}
# name -> (bpm, prompt)
MUS = {
    'musBoard': (120, 'Cheerful instrumental background music for a cartoon party board game, 120 BPM, 4/4, C major. Bouncy marimba and xylophone melody, pizzicato strings, a playful tuba bass line, ukulele chords, handclaps, shaker and bongos. Bright, silly, friendly. The same steady groove and energy from the first bar to the last, made to loop. No intro, no outro, no breakdown, no vocals.'),
    'musChase': (140, 'Fast playful instrumental music for a cartoon party minigame where a sneaky thief runs through a maze, 140 BPM, 4/4, G major. Xylophone and pizzicato strings play a quick tiptoe melody, bouncy bassoon and tuba bass, short brass stabs, woodblock, shaker and snare brushes. Funny, bright, exciting. The same steady groove and energy from the first bar to the last, made to loop. No intro, no outro, no breakdown, no vocals.'),
}

def jobs():
    out = []
    for slot, (dur, p) in SFX.items():
        for i, infl in enumerate((0.3, 0.5, 0.7)):
            out.append((f'{slot}__el{i}', EL, {'text': p, 'duration_seconds': dur, 'prompt_influence': infl, 'output_format': 'pcm_44100'}, -(-dur // 1) * 0.002))
        for i, seed in enumerate((11, 23)):
            out.append((f'{slot}__mm{i}', MM, {'prompt': p, 'negative_prompt': NEG, 'duration': dur, 'seed': seed}, dur * 0.001))
        out.append((f'{slot}__mi', MI, {'prompt': p, 'negative_prompt': NEG, 'duration': dur, 'num_samples': 3, 'seed': 101, 'upload_audio_format': 'wav'}, dur * 3 * 0.01))
    for name, (bpm, p) in MUS.items():
        out.append((f'{name}__elm', ELM, {'prompt': p, 'music_length_ms': 60000, 'force_instrumental': True, 'output_format': 'mp3_48000_192'}, 0.60))
        for i, seed in enumerate((7, 31)):
            out.append((f'{name}__sam{i}', SAM, {'prompt': p, 'negative_prompt': NEG_MUS, 'duration': 48, 'seed': seed, 'output_format': 'wav'}, 0.0376))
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
            save(led); print('SUBMIT FAIL', key, e.code, msg, flush=True)
            if e.code in (401, 403):
                sys.exit('account refused the first paid call: stopped')
            continue
        led[key] = {'endpoint': ep, 'input': inp, 'est_usd': cost, 'request_id': r['request_id'], 'status_url': r['status_url'], 'response_url': r['response_url']}
        save(led)
    t0 = time.time()
    while time.time() - t0 < 900:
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
                v['error'] = f'result {e.code}: ' + e.read().decode(errors='replace')[:300]; save(led); print('RESULT FAIL', k, v['error'], flush=True); continue
            au = res.get('audio') or res.get('audio_file') or res.get('audios'); au = au if isinstance(au, list) else [au]
            if not au or not au[0]:
                v['error'] = 'no audio in result: ' + json.dumps(res)[:300]; save(led); print('RESULT FAIL', k, v['error'], flush=True); continue
            v['billable_units'] = hd.get('x-fal-billable-units') or hd.get('X-Fal-Billable-Units')
            v['seed'] = res.get('seed') or res.get('seeds'); v['files'] = []
            for n, a in enumerate(au):
                ext = os.path.splitext(a['url'].split('?')[0])[1] or '.bin'
                fn = f'{k}_{n}{ext}' if len(au) > 1 else f'{k}{ext}'
                urllib.request.urlretrieve(a['url'], os.path.join(RAW, fn)); v['files'].append(fn)
            save(led); print('ok', k, v['files'], 'units', v['billable_units'], flush=True)
        time.sleep(1.5)
    left = [k for k, v in led.items() if not v.get('files')]
    print('done; without files:', left)

main()
