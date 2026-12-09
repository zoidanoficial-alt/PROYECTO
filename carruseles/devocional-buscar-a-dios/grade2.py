import numpy as np
from PIL import Image, ImageStat
from scipy.ndimage import distance_transform_edt
D='/tmp/claude-0/s/852896724582/scratchpad/dev/'
a=np.asarray(Image.open(D+'17.jpg').convert('RGB').resize((1066,1600),Image.LANCZOS)).astype(np.float32)
b=np.asarray(Image.open(D+'12.jpg').convert('RGB')).astype(np.float32)
ga,gb=a.mean(2),b.mean(2)
print('corr',np.corrcoef(ga.ravel(),gb.ravel())[0,1])
N=17; idx=np.clip((a/256*N).astype(int),0,N-1)
flat=idx[...,0]*N*N+idx[...,1]*N+idx[...,2]
cnt=np.bincount(flat.ravel(),minlength=N**3)
lut=np.zeros((N**3,3))
for c in range(3): lut[:,c]=np.bincount(flat.ravel(),weights=b[...,c].ravel(),minlength=N**3)
ok=cnt>=20
lut[ok]/=cnt[ok,None]
# fill empty bins: nearest filled bin, then add offset relative to its center
grid=ok.reshape(N,N,N)
_,ind=distance_transform_edt(~grid,return_indices=True)
centers=(np.stack(np.meshgrid(*[np.arange(N)]*3,indexing='ij'),-1)+0.5)*256/N
L=lut.reshape(N,N,N,3)
near=tuple(ind)
filled=L[near]+(centers-centers[near])
L=np.where(grid[...,None],L,filled)
np.save(D+'lut3d.npy',L)
from scipy.ndimage import map_coordinates
rng=np.random.default_rng(7)
def apply(name,out):
    im=np.asarray(Image.open(D+name).convert('RGB')).astype(np.float32)
    co=im/256*N-0.5
    o=np.stack([map_coordinates(L[...,c],[co[...,0],co[...,1],co[...,2]],order=1,mode='nearest') for c in range(3)],-1)
    o+=rng.normal(0,2.5,o.shape[:2])[...,None]
    Image.fromarray(np.clip(o,0,255).astype(np.uint8)).save(D+out,quality=95)
apply('17.jpg','17_look.jpg'); apply('16.jpg','16_look.jpg')
for f in ['12.jpg','17_look.jpg','16_look.jpg']:
    s=ImageStat.Stat(Image.open(D+f)); print(f,[round(x) for x in s.mean])
ims=[Image.open(D+f).resize((400,600)) for f in ['12.jpg','17_look.jpg','16.jpg','16_look.jpg']]
c=Image.new('RGB',(1600,600)); [c.paste(im,(i*400,0)) for i,im in enumerate(ims)]; c.save(D+'gradeprev.jpg')
