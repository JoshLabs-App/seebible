"""视觉标准（D-370）共用：sRGB→Lab、照片石色取样、贴图均色。只用 numpy + PIL。"""
import numpy as np
from PIL import Image

def to_lab(rgb):
    c = np.asarray(rgb, dtype=float) / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ m.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)

def kmeans(px, k=8, it=25, seed=1):
    rng = np.random.default_rng(seed)
    c = px[rng.choice(len(px), k, replace=False)]
    for _ in range(it):
        lab = ((px[:, None] - c[None]) ** 2).sum(-1).argmin(1)
        c = np.array([px[lab == i].mean(0) if (lab == i).any() else c[i] for i in range(k)])
    return c, np.bincount(lab, minlength=k) / len(px)

def stone_lab(path):
    """照片里「石头」色簇的加权均值：去掉天空（偏蓝）、植被（偏绿）、阴影与高光。"""
    px = np.asarray(Image.open(path).convert('RGB').resize((240, 160))).reshape(-1, 3).astype(float)
    c, share = kmeans(px)
    lab = to_lab(c)
    keep = (lab[:, 0] > 45) & (lab[:, 0] < 92) & (np.abs(lab[:, 1]) < 8) & (lab[:, 2] > 1) & (lab[:, 2] < 25)
    if not keep.any():
        # 灰色乱石墙（如阶梯石结构）b 值贴近 0：放宽到 b>-3 再取一次（D-387，原先取不到的照片才走这里）
        keep = (lab[:, 0] > 40) & (lab[:, 0] < 92) & (np.abs(lab[:, 1]) < 8) & (lab[:, 2] > -3) & (lab[:, 2] < 25)
    if not keep.any():
        return None
    w = share[keep]
    return (lab[keep] * w[:, None]).sum(0) / w.sum()

def mean_rgb(path):
    return np.asarray(Image.open(path).convert('RGB')).reshape(-1, 3).astype(float).mean(0)
