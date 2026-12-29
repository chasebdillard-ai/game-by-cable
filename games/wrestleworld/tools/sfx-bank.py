#!/usr/bin/env python3
"""WrestleWorld 2027 — builds src/audio/sfx/*.mp3 (python3 + numpy + scipy + ffmpeg).
Sources: the CC0 Freesound recordings listed in ASSETS.md ("Sound effects — recordings"), downloaded as their HQ previews and
converted to mono 44.1 kHz WAV in ./wav/<source name>.wav (names = the 2nd field of each CUTS row). Not committed.
usage: python3 tools/sfx-bank.py <out dir>   (then copy the MP3s into src/audio/sfx/)

Cut the CC0 source recordings into the game's small mono sample bank (games/wrestleworld/src/audio/sfx/*.mp3).
Each cut: (out name, source, start s, length s, fade-in ms, fade-out ms, target, filter). target = peak dBFS for one-shots,
'rmsN' = loudness target (dB RMS) for crowd beds. Beds get a loop crossfade so they repeat seamlessly."""
import numpy as np, scipy.io.wavfile as wf, subprocess, os, sys, json
from scipy.signal import butter, sosfilt
OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
os.makedirs(OUT, exist_ok=True)
SR = 44100
def load(n):
    sr, x = wf.read(f'wav/{n}.wav'); return x.astype(np.float32) / 32768
def hp(x, f): return sosfilt(butter(2, f, 'hp', fs=SR, output='sos'), x)
def lp(x, f): return sosfilt(butter(2, f, 'lp', fs=SR, output='sos'), x)
def trim_tail(x, thr_db=-50):
    a = np.abs(x); m = a.max(); thr = m * 10 ** (thr_db / 20)
    idx = np.where(a > thr)[0]; return x[:idx[-1] + int(SR * 0.02)] if len(idx) else x
def onset(x, start, look=0.75):
    """snap to the hit: loudest 5 ms block within [start-0.1, start+look], then back up to where the envelope rises past 10%"""
    a0 = max(0, int((start - 0.1) * SR)); w = np.abs(x[a0:a0 + int((look + 0.1) * SR)]); b = int(0.005 * SR)
    env = np.array([w[i:i + b].max() for i in range(0, len(w) - b, b)]); p = int(np.argmax(env)); m = env[p]
    i = p
    i = max(0, p - 2)
    return max(0, a0 + i * b - int(0.003 * SR))
CUTS = [
  # ---- ring: real wrestling-ring bumps (kyles #454221) — light→heavy variants picked by impact weight ----
  ('ring1', 'ring_thud', 0.59, 0.62, 0, 340, -1, None),
  ('ring2', 'ring_thud', 6.31, 0.62, 0, 340, -1, None),
  ('ring3', 'ring_thud', 13.24, 0.62, 0, 340, -1, None),
  ('ring4', 'ring_thud', 19.68, 0.62, 0, 340, -1, None),
  ('ring5', 'ring_thud', 25.75, 0.62, 0, 340, -1, None),
  ('ring6', 'ring_thud', 32.30, 0.62, 0, 340, -1, None),
  # ---- floor (mats on concrete) ----
  ('floor1', 'bodyfall1', 0.30, 0.45, 0, 200, -1, None),
  ('floor2', 'bodyfall2', 1.14, 0.55, 0, 200, -1, None),
  ('floor3', 'bodyfall2', 6.82, 0.55, 0, 200, -1, None),
  # ---- strikes ----
  ('punch1', 'punch1', 0.29, 0.30, 0, 120, -1, None),
  ('punch2', 'punch4x', 0.19, 0.30, 0, 120, -1, None),
  ('punch3', 'punch4x', 1.66, 0.30, 0, 120, -1, None),
  ('punch4', 'punch4x', 2.96, 0.30, 0, 120, -1, None),
  ('chop1', 'slap1', 0.0, 0.45, 0, 120, -1, ('hp', 120)),
  ('chop2', 'slap2', 0.0, 0.33, 0, 100, -1, ('hp', 120)),
  # ---- steel / weapons ----
  ('steel1', 'metalhit', 0.0, 0.65, 0, 200, -1, None),
  ('post1', 'polehit', 0.0, 0.47, 0, 150, -1, None),
  ('chair1', 'foldchair', 0.58, 0.9, 0, 300, -2, None),
  ('cage1', 'chainfence', 24.33, 0.75, 0, 300, -2, ('hp', 70)),
  ('cage2', 'chainfence', 28.92, 0.75, 0, 300, -2, ('hp', 70)),
  ('barricade1', 'metalfences', 1.37, 0.85, 0, 300, -2, None),
  ('table1', 'tablebreak', 0.0, 1.3, 0, 300, -1, None),
  ('table2', 'tablesmash', 0.0, 0.6, 0, 150, -1, None),
  # ---- bell (boxing-style ring bell, Mateusz_Chenc #520998) ----
  ('bell', 'bell2', 0.08, 3.4, 0, 1200, -1, ('hp', 300)),
  # ---- pyro ----
  ('pyro_launch', 'fwlaunch', 0.0, 2.6, 0, 900, -2, None),
  ('pyro_boom', 'fireworks', 5.12, 1.3, 0, 600, -2, None),
  # ---- crowd one-shots ----
  ('cheer', 'cheer_gsc', 0.85, 6.0, 30, 1800, 'rms-15', ('hp', 120)),
  ('pop', 'cheer_gsc', 0.85, 3.6, 0, 1400, 'rms-13', ('hp', 120)),
  ('boo', 'boo_gsc', 0.75, 6.0, 120, 1800, 'rms-16', ('hp', 120)),
  ('gasp', 'gasp_gsc', 0.40, 2.4, 0, 900, 'rms-15', ('hp', 120)),
  ('nearfall', 'buildup_gsc', 0.30, 2.9, 80, 600, 'rms-14', ('hp', 120)),
  # ---- crowd beds (loop) ----
  ('bed_low', 'stadium_quiet', 0.2, 10.4, 0, 0, 'rms-22', ('hp', 140)),
  ('bed_mid', 'applause_cheer', 2.0, 14.0, 0, 0, 'rms-20', ('hp', 140)),
  ('bed_hot', 'cheer_whistle', 0.5, 14.0, 0, 0, 'rms-18', ('hp', 140)),
]
def loopify(x, xf=0.6):
    n = int(xf * SR); head, body, tail = x[:n], x[n:-n] if False else x[:len(x) - n], x[len(x) - n:]
    r = np.linspace(0, 1, n); body = body.copy(); body[:n] = head * np.sqrt(r) + tail * np.sqrt(1 - r); return body
man = {}
for name, src, st, ln, fi, fo, tgt, flt in CUTS:
    x = load(src); s = onset(x, st) if not str(tgt).startswith('rms') else int(st * SR)
    y = x[s:s + int(ln * SR)].copy()
    if flt: y = hp(y, flt[1]) if flt[0] == 'hp' else lp(y, flt[1])
    if fi: k = int(fi / 1000 * SR); y[:k] *= np.linspace(0, 1, k)
    is_bed = name.startswith('bed_')
    if is_bed: y = loopify(y)
    else:
        if fo: k = min(len(y), int(fo / 1000 * SR)); y[-k:] *= np.linspace(1, 0, k) ** 1.5
        y = trim_tail(y)
    if isinstance(tgt, str):
        rms = np.sqrt(np.mean(y ** 2)); y *= 10 ** (float(tgt[3:]) / 20) / (rms + 1e-9)
        pk = np.abs(y).max();
        if pk > 0.95: y *= 0.95 / pk
    else: y *= 10 ** (tgt / 20) / (np.abs(y).max() + 1e-9)
    wf.write('/tmp/_c.wav', SR, (np.clip(y, -1, 1) * 32767).astype(np.int16))
    br = '40k' if is_bed else '56k'; ar = '32000' if not is_bed else '24000'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/_c.wav', '-ac', '1', '-ar', ar, '-b:a', br, '-write_xing', '1', f'{OUT}/{name}.mp3'], check=True)
    man[name] = round(len(y) / SR, 2)
tot = sum(os.path.getsize(f'{OUT}/{n}.mp3') for n in man)
print(json.dumps(man)); print('total KB', tot // 1024)
