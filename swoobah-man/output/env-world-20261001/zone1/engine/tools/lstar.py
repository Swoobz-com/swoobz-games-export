import numpy as np
def lstar(rgb):
    c = rgb/255.0
    lin = np.where(c <= 0.04045, c/12.92, ((c+0.055)/1.055)**2.4)
    Y = 0.2126*lin[...,0] + 0.7152*lin[...,1] + 0.0722*lin[...,2]
    return np.where(Y > 0.008856, 116*np.cbrt(Y) - 16, 903.3*Y)
