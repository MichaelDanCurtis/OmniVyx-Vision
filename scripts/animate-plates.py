"""Bake periodic displacement fields into the two organic keynote plates."""
from pathlib import Path
import subprocess
import cv2
import numpy as np

root = Path(__file__).resolve().parents[1] / "src/keynote/art"
w, h, frames, rate = 1600, 900, 288, 30
y, x = np.mgrid[0:h, 0:w].astype(np.float32)
u, v = x / w, y / h
for name in ("resonance", "field"):
    source = cv2.imread(str(root / (name + ".webp")))
    sh, sw = source.shape[:2]
    scale = max(w / sw, h / sh) * 1.04
    bx, by = (x - w / 2) / scale + sw / 2, (y - h / 2) / scale + sh / 2
    pipe = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo",
        "-pix_fmt", "bgr24", "-s", f"{w}x{h}", "-r", str(rate), "-i", "-",
        "-an", "-c:v", "libx264", "-preset", "fast", "-crf", "19",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(root / (name + ".mp4"))],
        stdin=subprocess.PIPE)
    for n in range(frames):
        phase = 2 * np.pi * n / frames
        if name == "resonance":
            weight = np.clip((u + v - .48) * 1.8, 0, 1)
            dx = weight * (5 * np.sin(11*v + phase) + 2 * np.cos(19*u - 2*phase))
            dy = weight * (10 * np.sin(9*u + 3*v - phase) + 3 * np.sin(14*v + 2*phase))
        else:
            # The land holds still as swell travels diagonally through the surf.
            weight = np.clip((u - .60*v + .14) * 2.2, 0, 1)
            dx = weight * (10 * np.sin(13*u - 9*v + phase) + 3 * np.cos(23*v + 2*phase))
            dy = weight * (7 * np.sin(13*u - 9*v + phase) + 4 * np.sin(20*u - 2*phase))
        pixels = cv2.remap(source, bx + dx, by + dy, cv2.INTER_LINEAR,
                           borderMode=cv2.BORDER_REFLECT_101)
        pipe.stdin.write(pixels.tobytes())
    pipe.stdin.close()
    if pipe.wait():
        raise RuntimeError(f"Encoding {name} failed")
