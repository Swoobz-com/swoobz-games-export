"""AUDIO CONCEPT S9: one fal generation per invocation. There is no retry loop on purpose.
usage: python gen.py <id> <take> [--retake-reason "..."] [--override-json file]
The payloads mirror PROMPTS.md. Every call is logged to raw/ledger.json. A call is refused when the ledger's
worst-case spend plus this call's worst case would pass CAP_USD. Worst case means music billed per started minute.
"""
import json, math, os, sys, time, hashlib, datetime, requests

CAP_USD = 2.50
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, '..', 'raw')
LEDGER = os.path.join(RAW, 'ledger.json')
MUSIC = 'elevenlabs/music/v2.5'
SFX = 'fal-ai/elevenlabs/sound-effects/v2'
PRICE = {MUSIC: 0.60 / 60.0, SFX: 0.002}   # USD per second (fal /v1/models/pricing, checked 2026-09-25)

MA = ("Instrumental background loop for a cozy cartoon pirate harbour game. 88 BPM, 4/4, D major with a light Mixolydian colour. "
      "Warm, relaxed and friendly, with the same even energy from the first bar to the last. Plucked nylon acoustic guitar and "
      "pizzicato strings carry a small, memorable two-bar melody, and each phrase is answered by a rest. A soft marimba lightly "
      "doubles the melody. A warm, round upright bass plays roots and fifths. A sparse clarinet plays a short answering phrase "
      "now and then. Light hand percussion (shaker, soft cajon, small wood block) keeps a gentle pulse. Mixed dry and close, "
      "small room, mellow top end, sitting comfortably under game sound effects. Starts straight in the groove with no intro "
      "and has no outro or fade-out, so it can be cut into a seamless loop. No vocals, no choir, no humming, no build-up, no "
      "drops, no drum fills into new sections, no crescendo, no sudden accents, no cymbal crashes, no brass fanfare, no "
      "sea-shanty singing. No sound effects: no cannons, no water, no waves, no seagulls, no coins.")
MB = ("Instrumental background loop for a playful, friendly cartoon pirate adventure game. 88 BPM, 4/4, D major. Light and "
      "cheerful, with even energy throughout. The same small acoustic sound world as a cozy harbour, with a bit more rhythmic "
      "motion: pizzicato strings and plucked nylon guitar play a bouncy eighth-note ostinato, a soft marimba adds a light "
      "syncopated counter-line, a warm upright bass walks gently, and light hand percussion (shaker, softly tapped tambourine, "
      "wood block) keeps it moving. A subtle solo violin carries a short, singable melody with rests between phrases, and a "
      "clarinet answers once in a while. Mixed dry and close, mellow and never loud, sitting under game sound effects. Starts "
      "straight in the groove with no intro and has no outro or fade-out, so it loops seamlessly. No vocals, no choir, no "
      "build-up, no epic or trailer style, no crescendo, no big drums, no cymbal crashes, no brass fanfare, no sudden peaks. "
      "No sound effects: no cannons, no water, no waves, no seagulls, no coins.")
AMB = ("Seamless looping ambience of a calm, sunny tropical harbour, heard close to the water: soft, gentle water lapping "
       "against floating wooden rafts and a wooden pier, small slow wavelets, a quiet creak of wooden planks and rope now and "
       "then, and once in a while a soft flap of loose sailcloth in a light breeze. Even and steady, warm and close. No music, "
       "no voices, no birds, no seagulls, no animals, no bells, no engines, no thunder, no big waves.")
S = lambda text, d, pi: {'text': text, 'duration_seconds': d, 'prompt_influence': pi, 'loop': False, 'output_format': 'pcm_48000'}
CANNON_BASE_TIM = ("Single isolated stylized pirate ship cannon shot for a polished, playful game. Immediate rounded punch, a short warm low-mid pressure thump, a compact puff of gunpowder, followed by a subtle wooden carriage knock and a tiny muted metal recoil clunk. Full-bodied and tactile, with a clean, fast decay. Charming miniature naval cannon with convincing weight. Close perspective, centered sound, minimal outdoor reflections. Comfortable and satisfying when repeated in a rapid sequence. No music, voices, ocean ambience, projectile whistle, target impact, debris, ringing metal, sharp rifle crack, huge cinematic explosion or long rumbling reverb.")
# the endpoint caps text at 450 chars (422 string_too_long, 0 billable units): condensed, every element kept
CANNON_BASE = 'Isolated stylized pirate cannon shot, playful game. Immediate rounded punch, short warm low-mid pressure thump, compact powder puff, then subtle wooden carriage knock and tiny muted metal clunk. Tactile, full-bodied, fast clean decay. Small cannon, real weight. Close, centered, dry. Pleasant repeated fast. No music, voices, ocean, whistle, impact, debris, ringing metal, rifle crack, big explosion, reverb.'
CANNON_ACCENT = {'cannon_a': ' Accent: round, warm pressure-wave focus.', 'cannon_b': ' Accent: dry, sturdy, clear wooden recoil.', 'cannon_c': ' Accent: brighter, clear on phone speaker.'}
JOBS = {
  'mus_a': (MUSIC, {'prompt': MA, 'music_length_ms': 49000, 'force_instrumental': True, 'output_format': 'mp3_48000_192'}),
  'mus_b': (MUSIC, {'prompt': MB, 'music_length_ms': 49000, 'force_instrumental': True, 'output_format': 'mp3_48000_192'}),
  'amb':   (SFX, {'text': AMB, 'duration_seconds': 20, 'prompt_influence': 0.45, 'loop': True, 'output_format': 'pcm_48000'}),
  'sfx_01_raft_press': (SFX, S("A single soft, warm wooden tick: a fingertip pressing on a small raft of thick round logs. A short, dull, hollow knock with a tiny rope squeak. Close, dry, gentle, cartoon style, very short, no reverb, silence after.", 0.5, 0.70)),
  'sfx_02_raft_break': (SFX, S("A small wooden raft of round logs breaking apart: one short, crisp wood crack followed by a few tiny splinters and logs knocking apart. Light and toy-like, warm cartoon style, close and dry, no water, short natural tail, silence after.", 1.0, 0.65)),
  'sfx_03_boat_land': (SFX, S("A small wooden toy boat dropping into calm, shallow water: one compact splash with a bit of weight, a soft round plop and a short spray settling. Close, cartoon style, no big waves, no music, silence after.", 1.0, 0.65)),
  'sfx_04_cannon': (SFX, S("A small cartoon pirate cannon firing once: a round, short, warm boom with a soft low thump, then a light wooden-carriage recoil rattle. Pleasant and not harsh, no metallic ring, no explosion debris, no echo tail, no whistle. Dry and close, ends quickly, silence after.", 1.2, 0.60)),
  'sfx_05_boat_hit': (SFX, S("A cannonball hitting a small wooden toy boat: a clear, solid wood contact knock, followed right away by a short crunch of planks breaking. Cartoon style, warm and punchy but not harsh. No explosion, no fire, no metal, no water, short tail, silence after.", 1.0, 0.65)),
  'sfx_06_boat_sink': (SFX, S("A small broken wooden boat sinking into calm water: a short, gentle water swirl and a handful of small bubbles gurgling up. Soft and close, cartoon style, no splash impact, no music, fading out naturally within a second.", 1.5, 0.60)),
  'sfx_07_chest_surface': (SFX, S("A wooden treasure chest rising up out of calm water: water running and dripping off a wooden box, a soft rising pour that peaks quickly and trickles away, a faint wet wood creak. Close, cartoon style. No splash impact, no bubbles, no coins, no music.", 2.0, 0.60)),
  'sfx_08_lid_open': (SFX, S("A small wooden treasure chest lid opening: a short, subtle brass hinge creak, then a tiny, soft jingle of a few gold coins settling. Light and warm. Not a slot machine, not a cash register, no bells, no fanfare, no chime. Dry and close, short tail, silence after.", 1.5, 0.65)),
}
for _k, _acc in CANNON_ACCENT.items():
    JOBS[_k] = (SFX, {'text': CANNON_BASE + _acc, 'duration_seconds': 0.5, 'prompt_influence': 0.6, 'loop': False, 'output_format': 'pcm_48000'})

def seconds(ep, p): return p['music_length_ms'] / 1000.0 if ep == MUSIC else float(p['duration_seconds'])
def cost_pro_rata(ep, p): return seconds(ep, p) * PRICE[ep]
def cost_worst(ep, p): return math.ceil(seconds(ep, p) / 60.0) * 0.60 if ep == MUSIC else cost_pro_rata(ep, p)

def load():
    return json.load(open(LEDGER)) if os.path.exists(LEDGER) else {'cap_usd': CAP_USD, 'calls': []}

def main():
    cid, take = sys.argv[1], int(sys.argv[2])
    reason = sys.argv[sys.argv.index('--retake-reason') + 1] if '--retake-reason' in sys.argv else None
    ep, payload = JOBS[cid]
    if '--override-json' in sys.argv: payload = json.load(open(sys.argv[sys.argv.index('--override-json') + 1]))
    if ep == SFX and len(payload.get('text', '')) > 450: sys.exit('refused: text %d chars > 450 (endpoint limit)' % len(payload['text']))
    L = load()
    done = [c for c in L['calls'] if c['id'] == cid and c['status'] == 'ok']
    if take == 1 and done: sys.exit('refused: take 1 of %s already exists' % cid)
    if take == 2 and (not reason or len(done) != 1): sys.exit('refused: a retake needs --retake-reason and exactly one prior take')
    if take > 2: sys.exit('refused: at most one retake per item')
    spent_worst = sum(c['cost_worst_usd'] for c in L['calls'] if c['status'] == 'ok')
    if spent_worst + cost_worst(ep, payload) > CAP_USD + 1e-9:
        sys.exit('refused: cap %.2f would be passed (worst-case spent %.4f + %.4f)' % (CAP_USD, spent_worst, cost_worst(ep, payload)))
    H = {'Authorization': 'Key ' + os.environ['FAL_KEY'], 'Content-Type': 'application/json'}
    t0 = time.time()
    r = requests.post('https://queue.fal.run/' + ep, headers=H, json=payload, timeout=60); r.raise_for_status()
    sub = r.json(); rid = sub['request_id']
    print('submitted', cid, rid, flush=True)
    while True:
        s = requests.get(sub['status_url'], headers=H, timeout=60).json()
        if s.get('status') == 'COMPLETED': break
        if s.get('status') not in ('IN_QUEUE', 'IN_PROGRESS'): break
        time.sleep(3)
    res = requests.get(sub['response_url'], headers=H, timeout=120)
    hdr = {k: v for k, v in res.headers.items() if k.lower().startswith('x-fal') or 'bill' in k.lower() or 'cost' in k.lower()}
    body = res.json()
    rec = {'id': cid, 'take': take, 'endpoint': ep, 'request_id': rid, 'utc': datetime.datetime.utcnow().isoformat() + 'Z',
           'payload': payload, 'payload_sha256': hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()[:16],
           'retake_reason': reason, 'wall_s': round(time.time() - t0, 1), 'result_headers': hdr, 'status_body': s,
           'cost_pro_rata_usd': round(cost_pro_rata(ep, payload), 5), 'cost_worst_usd': round(cost_worst(ep, payload), 5)}
    if res.status_code != 200 or 'audio' not in body:
        rec['status'] = 'error'; rec['error'] = body
        L['calls'].append(rec); json.dump(L, open(LEDGER, 'w'), indent=1)
        sys.exit('error: %s' % json.dumps(body)[:400])
    a = body['audio']; data = requests.get(a['url'], timeout=120).content
    ext = 'wav' if data[:4] == b'RIFF' else {'audio/mpeg': 'mp3'}.get(a.get('content_type'), 'bin')   # fal returns RIFF for pcm_48000
    fn = '%s_take%d.%s' % (cid, take, ext)
    outdir = os.path.join(HERE, '..', 'cannon', 'raw') if cid.startswith('cannon_') else RAW
    open(os.path.join(outdir, fn), 'wb').write(data)
    units = float(hdr.get('x-fal-billable-units', 'nan'))
    unit_price = 0.60 if ep == MUSIC else 0.002
    rec.update({'status': 'ok', 'file': fn, 'bytes': len(data), 'audio': a, 'billable_units': units, 'billed_usd': round(units * unit_price, 5)})
    json.dump(rec, open(os.path.join(outdir, fn + '.json'), 'w'), indent=1)
    L['calls'].append(rec); json.dump(L, open(LEDGER, 'w'), indent=1)
    print(json.dumps({k: rec[k] for k in ('file', 'bytes', 'wall_s', 'result_headers', 'cost_pro_rata_usd', 'cost_worst_usd')}))

if __name__ == '__main__': main()
