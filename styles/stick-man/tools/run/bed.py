# bed.py: a music bed by mood for a draft reel, synthesized and original (no licence to track). One stereo stem at -26 LUFS,
# the mixer's music target, so mix.py --music-stem places it under the voice as it is.
#   python styles/stick-man/tools/run/bed.py <seconds> <eerie|sad|upbeat> <out.wav> [--seed 7]
# eerie: a low drone with a detuned fifth, a slow noise swell, sparse bell tones from a minor scale.
# sad: a slow minor pad (Am F C G, 4 s a chord) under soft arpeggiated sine-piano notes.
# upbeat: a major pad with plucks at 120 BPM.
import sys
import numpy as np, soundfile as sf
from sound_dsp import SR, NOTE, lp, hp, ts, room, lufs

MOODS = ('eerie', 'sad', 'upbeat')
TARGET = -26.0


def tone(f, d, decay, harm=(1, 0.4, 0.15)):
    t = ts(d)
    y = sum(a * np.sin(2 * np.pi * f * (k + 1) * t) for k, a in enumerate(harm))
    return y * np.exp(-t / decay) * np.minimum(1, t / 0.01)


def put(buf, y, t, g):
    i = int(t * SR); m = max(0, min(len(y), len(buf) - i))
    if m: buf[i:i + m] += g * y[:m]


def pad(chords, n, beat, rng):
    tt = np.arange(n) / SR; y = np.zeros(n)
    for k, ch in enumerate(chords * (1 + int(n / SR / beat / len(chords)))):
        a, b = int(k * beat * SR), min(n, int((k + 1) * beat * SR) + int(0.5 * SR))
        if a >= n: break
        seg = tt[a:b] - tt[a]
        env = np.minimum(1, seg / 0.8) * np.minimum(1, (seg[-1] - seg + 1e-3) / 0.5)
        y[a:b] += env * sum(np.sin(2 * np.pi * NOTE(m) * seg) + 0.3 * np.sin(2 * np.pi * NOTE(m) * 1.003 * seg) for m in ch) / len(ch)
    return lp(y, 2200, 2)


def bed(sec, mood, seed=7):
    n = int(sec * SR); rng = np.random.default_rng(seed); tt = np.arange(n) / SR
    L, R = np.zeros(n), np.zeros(n)
    if mood == 'eerie':
        drone = np.sin(2 * np.pi * NOTE(33) * tt) + 0.6 * np.sin(2 * np.pi * NOTE(40) * 1.004 * tt) + 0.3 * np.sin(2 * np.pi * NOTE(45) * 0.997 * tt)
        drone *= 0.75 + 0.25 * np.sin(2 * np.pi * tt / 7.0)
        swell = lp(hp(rng.standard_normal(n), 300, 2), 1200, 2) * (0.5 + 0.5 * np.sin(2 * np.pi * tt / 11.0 - 1.5)) ** 2
        L += 0.5 * drone + 0.25 * swell; R += 0.5 * drone + 0.25 * np.roll(swell, 911)
        scale = [69, 72, 74, 76, 79, 81]
        for t in np.arange(1.5, sec - 1, 2.6):
            y = tone(NOTE(scale[rng.integers(len(scale))]), 3.0, 1.1, (1, 0.5, 0.25, 0.1)); p = rng.uniform(-0.6, 0.6)
            put(L, y, t + rng.uniform(0, 0.6), 0.22 * (1 - p)); put(R, y, t + rng.uniform(0, 0.6), 0.22 * (1 + p))
    elif mood == 'sad':
        P = pad([[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], n, 4.0, rng)
        L += 0.6 * P; R += 0.6 * np.roll(P, 240)
        arp = [69, 72, 76, 72, 65, 69, 72, 69, 64, 67, 72, 67, 67, 71, 74, 71]
        for k, t in enumerate(np.arange(0.5, sec - 1, 1.0)):
            y = tone(NOTE(arp[k % len(arp)]), 2.2, 0.7); put(L, y, t, 0.3); put(R, y, t + 0.004, 0.3)
    elif mood == 'upbeat':
        P = pad([[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]], n, 2.0, rng)
        L += 0.4 * P; R += 0.4 * P
        notes = [72, 76, 79, 76, 74, 77, 81, 77]
        for k, t in enumerate(np.arange(0.0, sec - 0.5, 0.25)):
            y = tone(NOTE(notes[k % len(notes)]), 0.3, 0.09); put(L if k % 2 else R, y, t, 0.35)
        for t in np.arange(0.0, sec - 0.5, 0.5):
            put(L, tone(NOTE(36), 0.25, 0.12), t, 0.5); put(R, tone(NOTE(36), 0.25, 0.12), t, 0.5)
    else:
        raise SystemExit(f'mood must be one of {", ".join(MOODS)}')
    rr = np.random.default_rng(seed + 1); L, R = room(L, rr, wet=0.18), room(R, rr, wet=0.18)
    fo = int(1.2 * SR)
    for c in (L, R): c[:int(0.5 * SR)] *= np.linspace(0, 1, int(0.5 * SR)); c[-fo:] *= np.linspace(1, 0, fo) ** 2
    g = 10 ** ((TARGET - lufs([L, R])) / 20)
    return np.stack([L * g, R * g], 1)


if __name__ == '__main__':
    a = sys.argv[1:]
    if len(a) < 3: raise SystemExit('usage: bed.py <seconds> <eerie|sad|upbeat> <out.wav> [--seed 7]')
    seed = int(a[a.index('--seed') + 1]) if '--seed' in a else 7
    y = bed(float(a[0]), a[1], seed); sf.write(a[2], y, SR, subtype='PCM_24')
    print(f'{a[2]}: {a[1]} bed {float(a[0]):.1f} s at {lufs([y[:, 0], y[:, 1]]):.1f} LUFS')
