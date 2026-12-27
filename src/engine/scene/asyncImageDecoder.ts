/**
 * 后台线程图片解码（D-327 第 14 条）：优先通过 fetch + createImageBitmap 在后台线程完成 WebP/PNG 解码，
 * 避免主线程图片解码掉帧；不支持或选项抛错时自动回退至 THREE.TextureLoader。
 */
import * as THREE from 'three';

interface CloseableBitmap {
  close?: () => void;
}

export async function loadImageTextureOffThread(
  url: string,
  fallbackLoader: THREE.TextureLoader,
): Promise<THREE.Texture> {
  if (typeof createImageBitmap === 'function' && typeof fetch === 'function') {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const bitmap = await createImageBitmap(blob, {
        imageOrientation: 'flipY',
        premultiplyAlpha: 'none',
      });
      const tex = new THREE.Texture(bitmap);
      tex.flipY = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      tex.userData.__bitmap = bitmap;
      return tex;
    } catch {
      // Safari 部分版本不支持 imageOrientation 选项或离线环境回退 TextureLoader
    }
  }

  const tex = await fallbackLoader.loadAsync(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function disposeTextureSafe(tex: THREE.Texture): void {
  const bitmap = tex.userData?.__bitmap as CloseableBitmap | undefined;
  if (typeof bitmap?.close === 'function') {
    bitmap.close();
    tex.userData.__bitmap = undefined;
  }
  tex.dispose();
}
