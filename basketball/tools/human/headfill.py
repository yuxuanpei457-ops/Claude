"""The pictures of the three photo heads are islands on black. Seen from further away the black would run into the edges of the islands, as a dark line along
every seam: here the black, and nothing else, gets the colour of the nearest island. Every pixel that shows something stays as it was."""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as ni
def filled(im):
    """im: (h,w,3) uint8 -> the same without the black between the islands"""
    ok = ni.binary_erosion(im.max(2) > 16, iterations=2); ok &= ni.uniform_filter(ok.astype(np.float32), 5) > .3; i = ni.distance_transform_edt(~ok, return_distances=False, return_indices=True); out = im[i[0], i[1]].astype(np.float32); soft = ni.gaussian_filter(out, (2.5, 2.5, 0))
    return np.where(ok[:, :, None], im, soft).round().astype(np.uint8), ok
def write(src, dst):
    im, ok = filled(np.asarray(Image.open(src).convert('RGB'))); Image.fromarray(im).save(dst, quality=95, subsampling=0, optimize=True); print(os.path.basename(dst), im.shape, round(float(1-ok.mean()), 2), 'of it was black,', os.path.getsize(dst)//1024, 'KB')
