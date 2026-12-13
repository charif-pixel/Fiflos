import numpy as np, wave, json
SR = 44100
H = json.load(open("hits.json"))
DUR = H["dur"]; N = int(SR * DUR)
rng = np.random.default_rng(3)
BEAT = 0.5; BAR = 2.0
mus = np.zeros((N, 2)); drm = np.zeros((N, 2)); sfx = np.zeros((N, 2))
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def put(buf, sig, t0, g=1.0, pan=0.0):
    i = int(round(t0 * SR));
    if i >= N: return
    if i < 0: sig = sig[-i:]; i = 0
    j = min(N, i + len(sig)); s = sig[: j - i] * g
    buf[i:j, 0] += s * np.cos((pan + 1) * np.pi / 4) * 1.414
    buf[i:j, 1] += s * np.sin((pan + 1) * np.pi / 4) * 1.414
def T(d): return np.arange(int(d * SR)) / SR
def saw(f, d, harm=10, det=(-.006, 0, .006)):
    t = T(d); s = np.zeros_like(t)
    for dt in det:
        ph = rng.random() * 6.28
        for h in range(1, harm + 1):
            if f * h > 9000: break
            s += np.sin(2 * np.pi * f * (1 + dt) * h * t + ph * h) / h
    return s / len(det)
def lp1(x, a):  # passe-bas une pôle (boucle, réservée aux sons courts)
    y = np.empty_like(x); acc = 0.0
    for i in range(len(x)): acc += a * (x[i] - acc); y[i] = acc
    return y
# --- batterie ---
def kick():
    t = T(.42); f = 48 + 110 * np.exp(-t / .035)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .2) + 0.3 * np.exp(-t / .004) * rng.standard_normal(len(t)) * .3
def clap():
    t = T(.25); n = rng.standard_normal(len(t)); n = n - lp1(n, .25)
    e = np.zeros_like(t)
    for k, o in enumerate((0, .011, .022)): e += np.exp(-np.clip(t - o, 0, None) / (.008 if k < 2 else .09)) * (t >= o)
    return n * e * .5
def hat(open_=False):
    t = T(.22 if open_ else .05); n = rng.standard_normal(len(t)); n = np.diff(np.diff(n, prepend=0), prepend=0)
    return n * np.exp(-t / (.07 if open_ else .012)) * .12
KICK, CLAP, HAT, OHAT = kick(), clap(), hat(), hat(True)
# --- progression (Am F C G), 1 accord par mesure ---
CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]
RT = [33, 29, 36, 31]
kicks = []
nb = int(DUR / BAR) + 1
for b in range(nb):
    t0 = b * BAR; c = CH[b % 4]; r = RT[b % 4]
    intro = t0 < 4.0; outro = t0 >= 36.0; brk = 28.5 <= t0 < 31.0
    # pad doux tout le long
    for m in c + [c[0] + 12]:
        p = saw(hz(m), BAR + .3, harm=6) * np.minimum(1, T(BAR + .3) / .25) * np.clip((BAR + .3 - T(BAR + .3)) / .3, 0, 1)
        put(mus, p, t0, .028, rng.uniform(-.5, .5))
    for k in range(4):
        tb = t0 + k * BEAT
        if tb >= DUR - .2: continue
        if not intro and not outro and not (brk and k >= 2 and b % 2):
            put(drm, KICK, tb, .9); kicks.append(tb)
        if not intro and not outro:
            if k in (1, 3): put(drm, CLAP, tb, .55)
            for h in range(4):
                th = tb + h * BEAT / 4
                if h == 2: put(drm, OHAT, th, .55, .25)
                else: put(drm, HAT, th, .5 if h else .35, -.2)
            # basse en contretemps
            t = T(.22); bs = (np.sin(2 * np.pi * hz(r) * t) + .5 * np.sin(4 * np.pi * hz(r) * t) + .2 * np.sin(6 * np.pi * hz(r) * t)) * np.minimum(1, t / .005) * np.exp(-t / .16)
            put(mus, bs, tb + BEAT / 2, .38)
            put(mus, np.sin(2 * np.pi * hz(r) * T(.4)) * np.exp(-T(.4) / .2), tb, .22)
        elif intro:
            # intro : pulsation de basse feutrée + tic
            put(drm, HAT, tb + BEAT / 2, .4)
            put(mus, np.sin(2 * np.pi * hz(r) * T(.45)) * np.exp(-T(.45) / .2), tb, .3)
    # stabs d'accords (rythme syncopé)
    if not outro:
        for o in ((0, .75, 1.5) if not intro else (0,)):
            for m in c:
                st = saw(hz(m + 12), .26, harm=12)
                st *= np.minimum(1, T(.26) / .003) * np.exp(-T(.26) / .09)
                put(mus, st, t0 + o, .06, rng.uniform(-.6, .6))
    # arpège aigu
    if not intro and not outro:
        notes = [m + 24 for m in c] + [c[0] + 36]
        for k in range(16):
            tk = t0 + k * BEAT / 4
            f = hz(notes[[0, 1, 2, 3, 2, 1, 2, 3][k % 8]])
            t = T(.18); pl = (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t / .07) * np.minimum(1, t / .002)
            put(mus, pl, tk, .045 if not brk else .07, .4 if k % 2 else -.4)
# --- montées (risers) ---
def riser(d):
    t = T(d); n = rng.standard_normal(len(t)); y = np.empty_like(n); acc = 0.0
    a = np.linspace(.01, .5, len(t)) ** 1.5
    for i in range(len(n)): acc += a[i] * (n[i] - acc); y[i] = acc
    sw = np.sin(2 * np.pi * np.cumsum(np.linspace(200, 1400, len(t))) / SR) * .25
    return (y + sw * (t / d)) * (t / d) ** 2
put(sfx, riser(2.0), 2.0, .55)
put(sfx, riser(2.5), 28.5, .55)
# --- impacts ---
def impact(big=False):
    t = T(1.8 if big else .9); f = 40 + 70 * np.exp(-t / .06)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (.6 if big else .25))
    n = rng.standard_normal(len(t)); n = lp1(n, .15) * np.exp(-t / (.35 if big else .12))
    return s + n * 1.2
for c in H["cuts"]:
    put(sfx, impact(c in (4.0, 31.0)), c, .75 if c in (4.0, 31.0) else .4)
def whoosh(d=.45):
    t = T(d); n = rng.standard_normal(len(t)); y = np.empty_like(n); acc = 0.0
    a = .03 + .4 * np.sin(np.pi * t / d) ** 2
    for i in range(len(n)): acc += a[i] * (n[i] - acc); y[i] = acc
    return y * np.sin(np.pi * t / d) ** 1.5
for c in H["cuts"]:
    put(sfx, whoosh(), c - .42, .7, rng.uniform(-.5, .5))
# --- bruitages synchronisés ---
def pop():
    t = T(.09); f = np.linspace(500, 1300, len(t)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .03)
def boxhit():
    t = T(.3); f = 90 + 120 * np.exp(-t / .02); s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .09)
    n = rng.standard_normal(len(t)); n = (n - lp1(n, .3)) * np.exp(-t / .015)
    return s + n * .5
def stamp():
    t = T(.4); f = 60 + 90 * np.exp(-t / .03); s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .12)
    n = lp1(rng.standard_normal(len(t)), .3) * np.exp(-t / .04)
    return s + n * 2
hits = list(H["hits"])
hits += [[.3 + i * .12 + .1, "pop"] for i in range(5)] + [[25.5 + .7 + i * .1 + .12, "pop"] for i in range(7)]
for t, k in hits:
    if k == "pop": put(sfx, pop(), t, .13, rng.uniform(-.6, .6))
    elif k == "box": put(sfx, boxhit(), t, .32)
    else: put(sfx, stamp(), t, .5)
# --- compression « pompe » sur la musique ---
env = np.ones(N); tt = np.arange(N) / SR
for k in kicks:
    i = int(k * SR); j = min(N, i + int(.3 * SR)); env[i:j] = np.minimum(env[i:j], 1 - .55 * np.exp(-(tt[i:j] - k) / .09))
mus *= env[:, None]
# accord final tenu
for m in (45, 57, 60, 64, 69, 76):
    put(mus, saw(hz(m), 4.0, harm=8) * np.minimum(1, T(4) / .02) * np.exp(-T(4) / 1.6), 36.0, .05)
put(sfx, impact(True), 36.0, .5)
# réverbération légère sur la musique
ir_n = int(1.6 * SR); ti = np.arange(ir_n) / SR
for ch in range(2):
    r = np.random.default_rng(ch + 9).standard_normal(ir_n) * np.exp(-ti / .35); r[0] = 0
    nf = 1 << int(np.ceil(np.log2(N + ir_n)))
    mus[:, ch] += np.fft.irfft(np.fft.rfft(mus[:, ch], nf) * np.fft.rfft(r, nf), nf)[:N] / np.abs(r).max() * .004
mix = mus * 1.0 + drm * .8 + sfx * .9
fo = int(1.5 * SR); mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 2
mix /= np.abs(mix).max() / .95
mix = np.tanh(mix * 1.6) / np.tanh(1.6)
with wave.open("music2.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32000).astype(np.int16).tobytes())
print("ok")
