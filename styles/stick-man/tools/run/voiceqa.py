# The measures of a voice take, for voiceqa.mjs (which judges them): JSON on stdout, nothing written.
#   python styles/stick-man/tools/run/voiceqa.py <take.wav> <spans.json> [--no-asr]
# spans.json: {"spans": [{"id", "spans": [{"t0", "t1"}]}], "words": ["the", "script's", "clean", "words"]}
# Per span: f0 = median pitch in semitones over 100 Hz (autocorrelation, voiced frames, octave jumps over 7 st dropped),
# loud = mean of the louder half of 50 ms frames in dB. Whole take: seconds; with ASR (faster-whisper small.en, as align.py),
# the share of the script's words heard in order.
import json, re, sys, difflib, subprocess, os
import numpy as np

SR = 16000
def pcm(wav):
    raw = subprocess.check_output([os.environ.get('FFMPEG', 'ffmpeg'), '-v', 'error', '-i', wav, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'])
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768

def pitch(x):
    """semitones over 100 Hz of each voiced 40 ms frame (10 ms hop), 75-400 Hz, normalised autocorrelation peak >= 0.6"""
    n, hop, lo, hi, out = 640, 160, SR // 400, SR // 75, []
    if len(x) < n: return np.array([])
    rms = np.array([np.sqrt(np.mean(x[i:i + n] ** 2)) for i in range(0, len(x) - n, hop)])
    floor = np.max(rms) * 0.1 if len(rms) else 0
    for k, i in enumerate(range(0, len(x) - n, hop)):
        if rms[k] < floor: continue
        f = x[i:i + n] - np.mean(x[i:i + n])
        ac = np.fft.irfft(np.abs(np.fft.rfft(f, 2 * n)) ** 2)[:n]
        if ac[0] <= 0: continue
        ac = ac / ac[0]
        lag = lo + int(np.argmax(ac[lo:hi]))
        if ac[lag] < 0.6: continue
        a, b, c = ac[lag - 1], ac[lag], ac[min(lag + 1, n - 1)]
        d = 0.5 * (a - c) / (a - 2 * b + c) if (a - 2 * b + c) else 0
        out.append(12 * np.log2(SR / (lag + d) / 100))
    return np.array(out)

def measure(x, spans):
    rows = []
    for s in spans:
        seg = np.concatenate([x[int(p['t0'] * SR):int(p['t1'] * SR)] for p in s['spans']] or [np.zeros(1)])
        st = pitch(seg)
        if len(st): st = st[np.abs(st - np.median(st)) <= 7]
        fr = int(0.05 * SR)
        db = np.array([20 * np.log10(np.sqrt(np.mean(seg[i:i + fr] ** 2)) + 1e-9) for i in range(0, len(seg) - fr, fr)])
        rows.append({'id': s['id'], 'f0': round(float(np.median(st)), 2) if len(st) else None,
                     'loud': round(float(np.mean(np.sort(db)[len(db) // 2:])), 2) if len(db) else None})
    return rows

def heard(x, words):
    from faster_whisper import WhisperModel
    segs, _ = WhisperModel('small.en', device='cpu', compute_type='int8').transcribe(x, word_timestamps=True, vad_filter=False)
    norm = lambda w: re.sub(r"[^a-z0-9']", '', w.lower())
    got = [norm(w.word) for s in segs for w in s.words if norm(w.word)]
    want = [norm(w) for w in words if norm(w)]
    m = difflib.SequenceMatcher(None, want, got, autojunk=False)
    return round(100 * sum(b.size for b in m.get_matching_blocks()) / max(len(want), 1), 1)

if __name__ == '__main__':
    wav, spans = sys.argv[1], json.load(open(sys.argv[2]))
    x = pcm(wav)
    out = {'seconds': round(len(x) / SR, 2), 'rows': measure(x, spans['spans'])}
    if '--no-asr' not in sys.argv: out['asr_pct'] = heard(x, spans['words'])
    print(json.dumps(out))
