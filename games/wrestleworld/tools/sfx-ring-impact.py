# #8 ring-impact model sample cuts (buckle/springs/squeak) from the CC0 Freesound previews listed in src/audio/sfx/CREDITS.txt.
# Sources are not committed: fetch each preview to wav/<name>.wav (44.1 kHz mono) first.
import numpy as np, scipy.io.wavfile as wf, subprocess, os
from scipy.signal import butter, sosfilt
SR=44100; os.makedirs('out',exist_ok=True); os.makedirs('cutwav',exist_ok=True)
def load(n): sr,x=wf.read(f'wav/{n}.wav'); return x.astype(np.float32)/32768
def filt(x,k,f): return sosfilt(butter(2,f,k,fs=SR,output='sos'),x)
def onset(x,t):
    a0=max(0,int((t-0.12)*SR)); w=np.abs(x[a0:a0+int(0.3*SR)]); b=int(0.003*SR)
    env=np.array([w[i:i+b].max() for i in range(0,len(w)-b,b)]); p=int(np.argmax(env)); thr=env[p]*0.15
    i=p
    while i>0 and env[i-1]>thr: i-=1
    return a0+i*b
CUTS=[ # name, src, t, len, fadeout ms, peak dBFS, hp, lp
 ('buckle1','bag_heavy',1.88,0.32,180,-1,60,4200),
 ('buckle2','bag_heavy',1.66,0.2,120,-1,60,4200),
 ('buckle3','bag_kat',9.18,0.40,200,-1,60,4200),
 ('springs1','spring_kyles',1.87,0.55,300,-3,400,None),
 ('springs2','bedspring',0.72,0.4,220,-3,300,None),
 ('squeak1','rubber_squeeze',0.53,0.34,150,-3,250,7000),
 ('squeak2','rubber_squeeze',0.31,0.22,120,-3,250,7000),
 ('squeak3','swing_rope1',4.65,0.42,180,-4,200,8000),
 ('squeak4','leather_creak',2.09,0.40,180,-4,150,7000),
]
import json; info={}
for n,src,t,L,fo,pk,hp,lp in CUTS:
    x=load(src); s=onset(x,t); y=x[s:s+int(L*SR)].copy()
    if hp: y=filt(y,'hp',hp)
    if lp: y=filt(y,'lp',lp)
    fi=int(0.002*SR); y[:fi]*=np.linspace(0,1,fi); f=int(fo/1000*SR); y[-f:]*=np.linspace(1,0,f)**2
    y=y/np.abs(y).max()*10**(pk/20)
    sp=np.abs(np.fft.rfft(y)); fr=np.fft.rfftfreq(len(y),1/SR); cen=float((sp*fr).sum()/sp.sum())
    wf.write(f'cutwav/{n}.wav',SR,(y*32767).astype(np.int16))
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',f'cutwav/{n}.wav','-ac','1','-ar','32000','-b:a','56k',f'out/{n}.mp3'],check=True)
    info[n]=dict(src=src,start=round(s/SR,3),centroid=int(cen)); print(n,info[n],os.path.getsize(f'out/{n}.mp3'))
json.dump(info,open('out/cuts.json','w'),indent=1)
