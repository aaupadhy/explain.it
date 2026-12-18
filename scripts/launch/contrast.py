"""Measure temporal contrast at shot boundaries, and rapid repeated changes.
This small production check does not certify photosensitivity safety.
"""
import subprocess as sp
import numpy as np
import sys
p=sp.Popen(['ffmpeg','-threads','3','-v','error','-i',sys.argv[1],'-an','-sn','-vf','scale=160:90:flags=area','-pix_fmt','rgb24','-f','rawvideo','-'],stdout=sp.PIPE)
frames=[]
while True:
    d=p.stdout.read(160*90*3)
    if not d:break
    frames.append(np.frombuffer(d,np.uint8).reshape(-1,3))
assert p.wait()==0 and len(frames)==1776
data=np.stack(frames).astype(np.float32)/255
# Relative luminance, linear-light approximation
def sRGB(x):return np.where(x<.04045,x/12.92,((x+.055)/1.055)**2.4)
y=sRGB(data)@np.array([.2126,.7152,.0722],np.float32)
print("Largest average luminance swing",round(np.abs(np.diff(y.mean(axis=1))).max().item(),3))
# Compare consecutive frames and a three-frame interval to include whips and cuts
for k in [1,3]:
    diff=y[k:]-y[:-k]
    cross=np.minimum(y[k:],y[:-k])<.8
    up=((diff>=.1)&cross).mean(axis=1)
    down=((diff<=-.1)&cross).mean(axis=1)
    changed=np.where(up>.25,1,np.where(down>.25,-1,0))
    direction=0
    changes=[]
    for t,d in enumerate(changed):
        if d and d!=direction:
            changes.append((t,d));direction=d
    counts=np.convolve(np.isin(np.arange(len(y)),[a for a,_ in changes]),np.ones(30),'valid')
    worst=np.where(counts>=6)[0]
    print('lag',k, 'peak opposite changes in one second',int(counts.max()),'at',round(counts.argmax()/30,2),'seconds')
    if len(worst):print('check',np.unique(worst//30))
