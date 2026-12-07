import os, sys, wave
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sound_dsp import SR
from sound_bank import BANK

name, out = sys.argv[1], sys.argv[2]
if name not in BANK: sys.exit(f'no sound "{name}" in the bank')
y = BANK[name](np.random.default_rng(1))
y = 0.8 * y / (np.abs(y).max() + 1e-12)
with wave.open(out, 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y * 32767).astype('<i2').tobytes())
