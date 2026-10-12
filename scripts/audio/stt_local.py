# LOCAL speech-to-text for the audio gate (round pv13, 2026-10-12): fal is locked, so the gate's speech check runs on this machine.
# faster-whisper (CTranslate2), CPU, int8. No network after the one-time model download from Hugging Face, no spend.
#
#   python scripts/audio/stt_local.py --model small --in <list.txt: one audio path per line> --out <result.json>
#
# Result: { "<path>": { "text": "...", "segments": [[startS, endS, "text", noSpeechProb, avgLogprob], ...], "language": "en" } }.
# Settings are FIXED (language en, beam 5, no VAD filter, no conditioning on earlier text, temperature 0): the same file always gets the same
# transcript, and a pure SFX is not cut away by a VAD before Whisper can call it non-speech.
import argparse
import json
import os
import sys

MODEL_DEFAULT = "small"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default=MODEL_DEFAULT)
    ap.add_argument("--in", dest="inp", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    from faster_whisper import WhisperModel  # imported late so --help works without the package

    files = [l.strip() for l in open(a.inp, encoding="utf-8") if l.strip()]
    model = WhisperModel(a.model, device="cpu", compute_type="int8", cpu_threads=4)
    out = {}
    for f in files:
        if not os.path.isfile(f):
            out[f] = {"error": "missing file"}
            continue
        segs, info = model.transcribe(f, language="en", beam_size=5, vad_filter=False, condition_on_previous_text=False, temperature=0.0)
        rows = [[round(s.start, 2), round(s.end, 2), s.text.strip(), round(s.no_speech_prob, 3), round(s.avg_logprob, 3)] for s in segs]
        out[f] = {"text": " ".join(r[2] for r in rows).strip(), "segments": rows, "language": info.language, "model": f"faster-whisper-{a.model}-int8-cpu"}
        print(json.dumps({"file": os.path.basename(f), "text": out[f]["text"]}), flush=True)
    with open(a.out, "w", encoding="utf-8") as fh:
        json.dump(out, fh, indent=1)
    return 0


if __name__ == "__main__":
    sys.exit(main())
