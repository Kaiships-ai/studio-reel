#!/usr/bin/env python
"""rickbar: machine measures of picture quality for vertical videos (numpy + ffmpeg only).
Usage: python rickbar.py <video.mp4> [more.mp4 ...] [--json out.json] [--bar refs.json]
--bar: a json of rows this tool wrote for the rick clips; each video is then judged against their band (min..max of the
refs on each BAR measure): in, low or high, and the run exits 1 when any measure of any video is out of the band."""
import sys, os, json, subprocess
import numpy as np

BIN = os.path.dirname(sys.executable)
FF = os.path.join(BIN, 'ffmpeg') if os.path.exists(os.path.join(BIN, 'ffmpeg')) else 'ffmpeg'
FP = os.path.join(BIN, 'ffprobe') if os.path.exists(os.path.join(BIN, 'ffprobe')) else 'ffprobe'
W, H = 180, 320
Y0, Y1 = int(H * 0.08), int(H * 0.78)


def frames(path, vf, w, h, pix):
    ch = 3 if pix == 'rgb24' else 1
    p = subprocess.Popen([FF, '-v', 'error', '-i', path, '-vf', vf, '-f', 'rawvideo', '-pix_fmt', pix, '-'],
                         stdout=subprocess.PIPE)
    n = w * h * ch
    while True:
        b = p.stdout.read(n)
        if len(b) < n:
            break
        yield np.frombuffer(b, np.uint8).reshape(h, w, ch) if ch == 3 else np.frombuffer(b, np.uint8).reshape(h, w)
    p.wait()


def fps_of(path):
    o = subprocess.run([FP, '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate',
                        '-of', 'csv=p=0', path], capture_output=True, text=True).stdout.strip()
    o = o.split()[0].strip(',') if o else '30/1'
    a, b = o.split('/') if '/' in o else (o, '1')
    return float(a) / float(b)


def largest_h(mask):
    ys, xs = np.nonzero(mask)
    if len(ys) == 0:
        return 0
    h, w = mask.shape
    seen = np.zeros(mask.shape, bool)
    best = 0
    for y, x in zip(ys, xs):
        if seen[y, x]:
            continue
        st = [(y, x)]; seen[y, x] = True
        cnt = 0; ymin = ymax = y
        while st:
            cy, cx = st.pop(); cnt += 1
            ymin = min(ymin, cy); ymax = max(ymax, cy)
            for ny, nx in ((cy+1, cx), (cy-1, cx), (cy, cx+1), (cy, cx-1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True; st.append((ny, nx))
        if cnt >= 20 and (ymax - ymin + 1) > best:
            best = ymax - ymin + 1
    return best


def lab_ab(rgb):
    c = rgb.astype(np.float32) / 255
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    X = (c[..., 0]*0.4124 + c[..., 1]*0.3576 + c[..., 2]*0.1805) / 0.95047
    Y = c[..., 0]*0.2126 + c[..., 1]*0.7152 + c[..., 2]*0.0722
    Z = (c[..., 0]*0.0193 + c[..., 1]*0.1192 + c[..., 2]*0.9505) / 1.08883
    f = lambda t: np.where(t > 0.008856, np.cbrt(t), 7.787*t + 16/116)
    fx, fy, fz = f(X), f(Y), f(Z)
    return float((500*(fx-fy)).mean()), float((200*(fy-fz)).mean())


def cuts_of(path):
    fps = fps_of(path)
    prev = None; d = []
    for g in frames(path, 'scale=90:160', 90, 160, 'gray'):
        g = g.astype(np.float32)
        d.append(0.0 if prev is None else float(np.abs(g - prev).mean()))
        prev = g
    times = []
    for i in range(1, len(d)):
        med = np.median(d[max(1, i-10):i]) if i > 1 else 0
        if d[i] > 34 and d[i] > 4 * med:
            times.append(round(i / fps, 2))
    dur = len(d) / fps
    return len(times), (len(times) * 30 / dur if dur else 0), times


def measure(path):
    lum_all = []; sat = []; col = []; det = []; hf = []; lab = []; sh = []; lm = []
    for f in frames(path, f'fps=4,scale={W}:{H}', W, H, 'rgb24'):
        b = f[Y0:Y1].astype(np.float32)
        R, G, B = b[..., 0], b[..., 1], b[..., 2]
        L = 0.2126*R + 0.7152*G + 0.0722*B
        lm.append(L.mean()); lum_all.append(L[::2, ::2].ravel())
        mx = b.max(-1); mn = b.min(-1)
        sat.append(float(np.where(mx > 0, (mx-mn)/np.maximum(mx, 1e-6), 0).mean()))
        rg = R - G; yb = 0.5*(R+G) - B
        col.append(float(np.hypot(rg.std(), yb.std()) + 0.3*np.hypot(rg.mean(), yb.mean())))
        gx = (L[:-2, 2:] + 2*L[1:-1, 2:] + L[2:, 2:]) - (L[:-2, :-2] + 2*L[1:-1, :-2] + L[2:, :-2])
        gy = (L[2:, :-2] + 2*L[2:, 1:-1] + L[2:, 2:]) - (L[:-2, :-2] + 2*L[:-2, 1:-1] + L[:-2, 2:])
        det.append(float((np.hypot(gx, gy) > 40).mean()))
        m = (R > 225) & (G > 225) & (B > 225) & ((mx - mn) < 25)
        hf.append(largest_h(m) / b.shape[0])
        lab.append(lab_ab(b[::2, ::2]))
        t = L[2*L.shape[0]//3:]
        sh.append(float((t < 0.45*np.median(L)).mean()))
    if not lm:
        return {'file': os.path.basename(path), 'error': 'no frames'}
    pooled = np.concatenate(lum_all)
    lab = np.array(lab)
    nw = max(1, len(lab)//4)
    wins = np.array([lab[i*4:(i+1)*4].mean(0) for i in range(nw)])
    nc, cp30, times = cuts_of(path)
    return {
        'file': os.path.basename(path), 'frames': len(lm),
        'luma_mean': round(float(np.mean(lm)), 1),
        'luma_p10': round(float(np.percentile(pooled, 10)), 1),
        'luma_p90': round(float(np.percentile(pooled, 90)), 1),
        'sat_mean': round(float(np.mean(sat)), 3),
        'colourfulness': round(float(np.mean(col)), 1),
        'detail': round(float(np.mean(det)), 4),
        'cuts': nc, 'cuts_per_30s': round(cp30, 2), 'cut_times': times,
        'head_frac': round(float(np.median(hf)), 3),
        'hue_spread': round(float(np.sqrt(wins[:, 0].var() + wins[:, 1].var())), 2),
        'warm_cool': round(float(lab[:, 1].mean()), 2),
        'b_range': round(float(wins[:, 1].max() - wins[:, 1].min()), 2),
        'shadow_dark': round(float(np.mean(sh)), 4),
    }


BAR = ['luma_mean', 'luma_p90', 'sat_mean', 'colourfulness', 'detail', 'cuts_per_30s', 'hue_spread']   # head_frac: not trusted yet


def judge(row, refs):
    out = {}
    for k in BAR:
        lo, hi = min(r[k] for r in refs), max(r[k] for r in refs)
        v = row.get(k)
        out[k] = 'in' if v is not None and lo <= v <= hi else ('low' if v is not None and v < lo else 'high')
    return out


def main():
    a = sys.argv[1:]; out = None; bar = None
    if '--json' in a:
        i = a.index('--json'); out = a[i+1]; a = a[:i] + a[i+2:]
    if '--bar' in a:
        i = a.index('--bar'); bar = [r for r in json.load(open(a[i+1])) if r['file'].startswith('ref-')]; a = a[:i] + a[i+2:]
    rows = [measure(p) for p in a]
    keys = ['luma_mean', 'luma_p10', 'luma_p90', 'sat_mean', 'colourfulness', 'detail', 'cuts_per_30s',
            'head_frac', 'hue_spread', 'warm_cool', 'b_range', 'shadow_dark']
    print(f"{'file':28s}" + ''.join(f'{k[:11]:>12s}' for k in keys))
    for r in rows:
        print(f"{r['file'][:27]:28s}" + ''.join(f"{r.get(k, float('nan')):>12}" for k in keys))
    bad = 0
    if bar:
        print('band (rick clips):' + ''.join(f" {k} {min(r[k] for r in bar)}..{max(r[k] for r in bar)}" for k in BAR))
        for r in rows:
            j = judge(r, bar); r['bar'] = j; n = sum(v == 'in' for v in j.values()); bad += n < len(BAR)
            print(f"{r['file'][:27]:28s} {n}/{len(BAR)} in band  " + ' '.join(f"{k}:{v}" for k, v in j.items() if v != 'in'))
    if out:
        os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
        json.dump(rows, open(out, 'w'), indent=1)
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
