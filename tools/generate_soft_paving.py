"""Low-contrast neutral cobblestone diffuse texture for History Walk.
Source: Poly Haven Cobblestone Pavement, CC0, already stored as public/textures/paving.jpg.
No new photograph; a uniformly graded variant of the existing tile.
Requires Python, Pillow and NumPy; periodized blur maintains tileability.
Run: python tools/generate_soft_paving.py
"""
from pathlib import Path
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'public/textures/paving.jpg'
DEST=ROOT/'public/textures/paving-soft.jpg'
QA=ROOT/'assets/qa-paving-soft.png'
# Tweak these values to make stone brighter, warmer/cooler, or more textured.
# Values in sRGB 0..255. Large-block variation deliberately small.
BASE=np.array([154.0,151.0,143.0],dtype=np.float32)
LOW_TONE=.19        # large individual stone color variations
MEDIUM_TONE=.43     # rounded grout lines, worn rock structure
FINE_TONE=.55       # tiny grain and scratches
CHROMA=.12         # preserve just a little of the original mineral color

rgb=np.asarray(Image.open(SOURCE).convert('RGB'),np.float32)
H,W=rgb.shape[:2]
gray=rgb@np.array([.2126,.7152,.0722],np.float32)
# A wrap-aware Gaussian in Fourier domain avoids softening a repeating edge
# differently from the identical interior. 20px captures stone-scale patches,
# 2.0px retains roughness and shallow seams but not harsh black outlines.
def blur_periodic(a,sigma):
    fy=np.fft.fftfreq(H)[:,None];fx=np.fft.rfftfreq(W)[None,:]
    filt=np.exp(-2*np.pi*np.pi*sigma*sigma*(fy*fy+fx*fx))
    return np.fft.irfft2(np.fft.rfft2(a)*filt,s=(H,W)).astype(np.float32)
low=blur_periodic(gray,20)
med=blur_periodic(gray,2.0)
tone=LOW_TONE*(low-low.mean())+MEDIUM_TONE*(med-low)+FINE_TONE*(gray-med)
# Limit extreme speckles with a soft clipping curve.
tone=23*np.tanh(tone/23)
chroma=rgb-gray[:,:,None]
chroma-=chroma.mean(axis=(0,1),keepdims=True)
out=BASE+tone[:,:,None]+CHROMA*chroma
pixels=np.rint(np.clip(out,0,255)).astype(np.uint8)
img=Image.fromarray(pixels)
img.save(DEST,quality=94,subsampling=0,optimize=True)
saved=np.asarray(Image.open(DEST).convert('RGB'),np.float32)
# Adjacent-edge error measured vs typical adjacent samples (tile seam).
def metrics(a):
    y=a@np.array([.2126,.7152,.0722],np.float32)
    return dict(mean=round(float(y.mean()),2),std=round(float(y.std()),2),
        p05=round(float(np.percentile(y,5)),2),p95=round(float(np.percentile(y,95)),2),
        block_variation=round(float(blur_periodic(y,20).std()),2),
        vertical_seam=round(float(np.mean(np.abs(y[:,0]-y[:,-1]))),3),
        horizontal_seam=round(float(np.mean(np.abs(y[0,:]-y[-1,:]))),3),
        typical_adjacent=round(float((np.abs(np.diff(y,axis=0)).mean()+np.abs(np.diff(y,axis=1)).mean())/2),3))
# Preview original → recolored (top), 2-by-2 repeat with no visible tile boundary (bottom).
orig=Image.open(SOURCE).convert('RGB').resize((512,512),Image.Resampling.LANCZOS)
soft=img.resize((512,512),Image.Resampling.LANCZOS)
qa=Image.new('RGB',(1024,1024))
qa.paste(orig,(0,0));qa.paste(soft,(512,0))
repeat=soft.resize((512,256),Image.Resampling.LANCZOS)
# A square two-by-two tile repeat on lower row across both columns, preserving aspect ratio.
tile=soft.resize((256,256),Image.Resampling.LANCZOS)
for y in range(2):
    for x in range(4):qa.paste(tile,(x*256,512+y*256))
qa.save(QA)
print(f'{DEST.name}: {W}x{H}, {DEST.stat().st_size:,} bytes')
print('source metrics:', metrics(rgb))
print('output metrics:', metrics(saved))

