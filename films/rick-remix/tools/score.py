# Score the remix against rick 0-60 s, shot by shot (b1a brief, step 2).
#   .pixi/envs/default/bin/python films/rick-remix/tools/score.py <ours.mp4> [--shots SH010,SH020] [--out shots.json] [--tag name]
# Per shot: cut error (frames), SSIM of a|m|z (grayscale 270x480), luma mean/spread diff, mean chroma diff, camera speed
# (px/frame at 720x1280, phase correlation between consecutive frames). Merges into shots.json and keeps `used`, `gap`, `tries`.
import json, sys, os, re, subprocess, argparse
import numpy as np
from scipy.ndimage import gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
FILM = os.path.dirname(HERE)
W, H = 270, 480
SB = os.path.expanduser('~/.claude/orchestrate/dream-studio/p1q/remix/storyboard.json')
REF = os.path.join(FILM, 'score', 'ref_270.rgb')


def load_raw(path, n=None):
    a = np.memmap(path, dtype=np.uint8, mode='r')
    k = a.size // (W * H * 3)
    return a[: k * W * H * 3].reshape(k, H, W, 3)


def decode(mp4, out):
    if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(mp4):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', mp4, '-frames:v', '1800', '-vf', f'scale={W}:{H}:flags=area',
                        '-pix_fmt', 'rgb24', '-f', 'rawvideo', out], check=True)
    return load_raw(out)


def gray(f):
    f = f.astype(np.float64)
    return 0.299 * f[..., 0] + 0.587 * f[..., 1] + 0.114 * f[..., 2]


def ssim(x, y):
    C1, C2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2
    g = lambda a: gaussian_filter(a, 1.5, truncate=3.5)
    mx, my = g(x), g(y)
    sxx, syy, sxy = g(x * x) - mx * mx, g(y * y) - my * my, g(x * y) - mx * my
    m = ((2 * mx * my + C1) * (2 * sxy + C2)) / ((mx * mx + my * my + C1) * (sxx + syy + C2))
    return float(m.mean())


def chroma(f):
    f = f.astype(np.float64)
    cb = -0.168736 * f[..., 0] - 0.331264 * f[..., 1] + 0.5 * f[..., 2]
    cr = 0.5 * f[..., 0] - 0.418688 * f[..., 1] - 0.081312 * f[..., 2]
    return float(np.sqrt(cb * cb + cr * cr).mean())


TH, TW = 96, 90   # tiles: 5 x 3 over 480 x 270
HANN = np.outer(np.hanning(TH), np.hanning(TW))
STRIDE = 4


def sub(r, i, n):
    a, b, c = r[(i - 1) % n], r[i], r[(i + 1) % n]
    d = a - 2 * b + c
    return 0.0 if d == 0 else 0.5 * (a - c) / d


def tshift(a, b):
    A, B = np.fft.fft2((a - a.mean()) * HANN), np.fft.fft2((b - b.mean()) * HANN)
    R = A * np.conj(B); R /= np.abs(R) + 1e-9
    r = np.fft.ifft2(R).real
    y, x = np.unravel_index(np.argmax(r), r.shape)
    dy, dx = y + sub(r[:, x], y, TH), x + sub(r[y, :], x, TW)
    if dy > TH / 2: dy -= TH
    if dx > TW / 2: dx -= TW
    return float(np.hypot(dx, dy))


def speed(V, a, z):
    """median image motion in px/frame at 720x1280: tile phase correlation (5 x 3 tiles, so a push shows too) over 4-frame steps"""
    v = []
    for i in range(a, min(z, len(V) - 1) - STRIDE + 1, 2):
        g0, g1 = gray(V[i]), gray(V[i + STRIDE])
        v.append(np.median([tshift(g0[y:y + TH, x:x + TW], g1[y:y + TH, x:x + TW]) for y in range(0, H, TH) for x in range(0, W, TW)]))
    return float(np.median(v)) / STRIDE * (1280 / H) if v else 0.0


def blend_range(join, f0):
    m = re.search(r'\((\d+)-(\d+)\)', join)
    if m: return int(m.group(1)), int(m.group(2))
    return f0, f0


def crossover(V, pre, post):
    """first frame t in (pre, post] that is nearer to frame post than to frame pre (mean abs diff, grayscale)"""
    P, Q = gray(V[pre]), gray(V[post])
    for t in range(pre + 1, post + 1):
        g = gray(V[t])
        if np.abs(g - Q).mean() <= np.abs(g - P).mean(): return t
    return post


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('mp4'); ap.add_argument('--shots'); ap.add_argument('--out', default=os.path.join(FILM, 'shots.json')); ap.add_argument('--tag'); ap.add_argument('--from', dest='off', type=int, default=0, help='the mp4 starts at this film frame (a range render)')
    o = ap.parse_args()
    sb = json.load(open(SB)); shots = sb['shots']
    ref = load_raw(REF)
    ours0 = decode(o.mp4, os.path.join(FILM, 'score', os.path.basename(o.mp4) + '.rgb'))
    class Off:   # ours[f] = the render's frame f - off
        def __init__(s, a, k): s.a, s.k = a, k
        def __getitem__(s, f): return s.a[f - s.k]
        def __len__(s): return len(s.a) + s.k
    ours = Off(ours0, o.off)
    rows = {r['id']: r for r in (json.load(open(o.out))['shots'] if os.path.exists(o.out) else [])}
    want = set(o.shots.split(',')) if o.shots else None
    for i, s in enumerate(shots):
        if want and s['id'] not in want: continue
        a, m, z = s['a'], s['m'], s['z']
        if max(a, m, z) >= len(ours) or a < o.off: continue
        r = rows.get(s['id'], {'id': s['id']})
        sc = {}
        sc['ssim'] = {k: round(ssim(gray(ref[f]), gray(ours[f])), 3) for k, f in (('a', a), ('m', m), ('z', z))}
        sc['ssim_mean'] = round(float(np.mean(list(sc['ssim'].values()))), 3)
        fr = range(a, z + 1, 2)
        ly = lambda V: np.array([gray(V[f]) for f in fr])
        Lr, Lo = ly(ref), ly(ours)
        sc['luma'] = {'rick_mean': round(float(Lr.mean()), 1), 'ours_mean': round(float(Lo.mean()), 1), 'mean_diff': round(float(Lo.mean() - Lr.mean()), 1),
                      'rick_spread': round(float(Lr.std()), 1), 'ours_spread': round(float(Lo.std()), 1), 'spread_diff': round(float(Lo.std() - Lr.std()), 1)}
        cr, co = np.mean([chroma(ref[f]) for f in fr]), np.mean([chroma(ours[f]) for f in fr])
        sc['chroma'] = {'rick': round(float(cr), 1), 'ours': round(float(co), 1), 'diff': round(float(co - cr), 1)}
        vr, vo = speed(ref, a, z), speed(ours, a, z)
        sc['cam_px_per_f_720'] = {'rick': round(vr, 2), 'ours': round(vo, 2), 'diff': round(vo - vr, 2)}
        if i > 0:
            b0, b1 = blend_range(s['join'], s['f0'])
            pre, post = max(shots[i - 1]['f0'] + 1, b0 - 3, o.off), min(s['f1'] - 1, b1 + 3)
            tr, to = crossover(ref, pre, post), crossover(ours, pre, post)
            sc['cut'] = {'sheet_f0': s['f0'], 'rick_cross': tr, 'ours_cross': to, 'error_f': to - tr, 'window': [pre, post]}
        else:
            sc['cut'] = {'sheet_f0': 0, 'error_f': 0}
        r['score'] = sc
        if o.tag: r.setdefault('tries', {})[o.tag] = {'ssim_mean': sc['ssim_mean'], 'cut_error_f': sc['cut']['error_f']}
        rows[s['id']] = r
    out = [rows[s['id']] for s in shots if s['id'] in rows]
    scored = [r for r in out if 'score' in r]
    summ = {'shots': len(scored), 'ssim_mean': round(float(np.mean([r['score']['ssim_mean'] for r in scored])), 3) if scored else None,
            'cut_abs_error_mean_f': round(float(np.mean([abs(r['score']['cut']['error_f']) for r in scored[1:] if 'error_f' in r['score']['cut']])), 2) if len(scored) > 1 else None,
            'mp4': o.mp4}
    json.dump({'film': 'rick-remix', 'ref': 'refs/ref-VS1Z_Q-Klt8.mp4 frames 0-1799', 'measure': 'tools/score.py', 'summary': summ, 'shots': out}, open(o.out, 'w'), indent=1)
    for r in scored:
        s = r['score']; print(f"{r['id']}  ssim {s['ssim_mean']:.3f} ({s['ssim']['a']:.2f}|{s['ssim']['m']:.2f}|{s['ssim']['z']:.2f})  cut {s['cut'].get('error_f', 0):+d}f  "
                              f"luma {s['luma']['mean_diff']:+.0f}/{s['luma']['spread_diff']:+.0f}  chroma {s['chroma']['diff']:+.1f}  cam {s['cam_px_per_f_720']['rick']:.1f}->{s['cam_px_per_f_720']['ours']:.1f}")
    print('SUMMARY', json.dumps(summ))


if __name__ == '__main__':
    main()
