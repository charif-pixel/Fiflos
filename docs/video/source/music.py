import numpy as np, wave
SR = 44100; DUR = 75.0; N = int(SR * DUR)
rng = np.random.default_rng(7)
L = np.zeros(N); R = np.zeros(N)
BPM = 100; BEAT = 60 / BPM; BAR = 4 * BEAT
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def add(sig, t0, pan=0.0, gain=1.0):
    i = int(t0 * SR); j = min(N, i + len(sig))
    if i >= N or j <= 0: return
    s = sig[: j - i] * gain
    L[i:j] += s * np.sqrt((1 - pan) / 2) * 1.414 / 2 * 2 ** .5
    R[i:j] += s * np.sqrt((1 + pan) / 2) * 1.414 / 2 * 2 ** .5
def env(n, a, r, total):
    t = np.arange(n) / SR
    e = np.minimum(1, t / a) if a > 0 else np.ones(n)
    rel = np.clip((total - t) / r, 0, 1)
    return e * rel
def pad_note(f, dur):
    n = int((dur + 1.6) * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for det in (-0.004, 0, 0.0045):
        for h in range(1, 7):
            s += np.sin(2 * np.pi * f * (1 + det) * h * t + rng.random() * 6.28) / (h ** 1.6)
    s *= env(n, 1.4, 1.6, dur + 1.6) * (1 + 0.15 * np.sin(2 * np.pi * 0.2 * t))
    return s / 6
def pluck(f, d=0.6):
    n = int(d * SR); t = np.arange(n) / SR
    s = (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) + 0.12 * np.sin(6 * np.pi * f * t)) * np.exp(-t / 0.22)
    return s * np.minimum(1, t / 0.004)
def kick():
    n = int(0.45 * SR); t = np.arange(n) / SR
    f = 45 + 80 * np.exp(-t / 0.04)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.18)
def hat():
    n = int(0.08 * SR); x = rng.standard_normal(n); x = np.diff(x, prepend=0); x = np.diff(x, prepend=0)
    return x * np.exp(-np.arange(n) / SR / 0.02) * 0.08
def bass(f, d):
    n = int(d * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * t) + 0.2 * np.sin(4 * np.pi * f * t)) * env(n, 0.02, 0.15, d)
def whoosh(d=0.9):
    n = int(d * SR); x = rng.standard_normal(n); t = np.arange(n) / SR
    # filtre passe-bas glissant simple (moyenne exponentielle à coefficient variable)
    y = np.zeros(n); a = np.linspace(0.02, 0.35, n) ** 1.0; acc = 0.0
    for i in range(n): acc += a[i] * (x[i] - acc); y[i] = acc
    return y * np.sin(np.pi * t / d) ** 2 * 0.5
def boom():
    n = int(2.5 * SR); t = np.arange(n) / SR
    f = 38 + 40 * np.exp(-t / 0.15)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.9)
    sh = sum(np.sin(2 * np.pi * hz(m) * t) for m in (88, 93, 95, 100)) * np.exp(-t / 1.2) * 0.05 * np.minimum(1, t / 0.05)
    return s * 0.9 + sh
# progression : Am – F – C – G (2 mesures chacune)
CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55, 60], [55, 59, 62]]
ROOT = [45, 41, 48, 43]
t = 0.0; k = 0
while t < 72.2:
    c = CH[k % 4]; dur = 2 * BAR
    for m in c: add(pad_note(hz(m), dur), t, pan=rng.uniform(-.4, .4), gain=0.09)
    add(pad_note(hz(ROOT[k % 4] - 12), dur), t, gain=0.07)
    # arpèges dès le logo
    for b in range(16):
        tt = t + b * BEAT / 2
        if tt < 9.4 or tt > 71.5: continue
        notes = [m + 12 for m in c] + [c[0] + 24]
        seq = [0, 1, 2, 3, 2, 1, 2, 3]
        g = 0.10 if tt < 15 else 0.13
        add(pluck(hz(notes[seq[b % 8]])), tt, pan=0.35 if b % 2 else -0.35, gain=g)
    # rythme à partir du tableau de bord
    for b in range(8):
        tt = t + b * BEAT
        if 15.0 <= tt < 67.8:
            if b % 2 == 0: add(kick(), tt, gain=0.26)
            add(hat(), tt + BEAT / 2, pan=0.2, gain=1.0)
            if b % 2 == 0: add(bass(hz(ROOT[k % 4]), BEAT * 1.8), tt, gain=0.16)
    t += dur; k += 1
# accord final
for m in (57, 60, 64, 69, 76): add(pad_note(hz(m), 2.5), 71.0, gain=0.08)
add(boom(), 71.0, gain=0.35)
# transitions
for ts in (4.4, 22.4, 29.4, 36.4, 44.0, 51.0, 56.6, 62.4, 68.0):
    add(whoosh(), ts - 0.55, gain=0.22)
add(whoosh(1.4), 8.0, gain=0.3)
add(boom(), 9.35, gain=0.6)
add(whoosh(0.9), 14.5, gain=0.25)
# réverbération par convolution
ir_n = int(2.8 * SR); ti = np.arange(ir_n) / SR
def rev(x, seed):
    r = np.random.default_rng(seed).standard_normal(ir_n) * np.exp(-ti / 0.7); r[0] = 0
    nf = 1 << int(np.ceil(np.log2(len(x) + ir_n)))
    y = np.fft.irfft(np.fft.rfft(x, nf) * np.fft.rfft(r, nf), nf)[: len(x)]
    return y / np.max(np.abs(r)) * 0.012
Lw, Rw = rev(L, 1), rev(R, 2)
L = L + Lw; R = R + Rw
# fondu
fade = np.ones(N); fi = int(0.8 * SR); fade[:fi] = np.linspace(0, 1, fi); fo = int(3.0 * SR); fade[-fo:] = np.linspace(1, 0, fo) ** 1.5
L *= fade; R *= fade
peak = max(np.abs(L).max(), np.abs(R).max()); L /= peak / 0.89; R /= peak / 0.89
st = np.stack([L, R], 1)
st = np.tanh(st * 1.1) / np.tanh(1.1)
with wave.open("music.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((st * 32000).astype(np.int16).tobytes())
print("ok")
