import os, numpy as np, pygame, subprocess
os.environ["SDL_VIDEODRIVER"] = "dummy"; os.environ["SDL_AUDIODRIVER"] = "dummy"
import lily_bouquet as L
pygame.init(); pygame.display.set_mode((1, 1), pygame.HIDDEN)

W, H, FPS, SECS = 576, 1024, 30, 10.0
N = int(SECS * FPS)
FADE_FRAMES = FPS  # ค่อยๆจางหายในวินาทีสุดท้าย
L.Painter._draw_hud = lambda self, *a, **k: None  # ปิดข้อความ HUD
painter = L.Painter(W, H)

cmd = ["ffmpeg", "-y", "-loglevel", "error",
       "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
       "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "44",
       "-row-mt", "1", "-auto-alt-ref", "0", "-an", "lily_alpha.webm"]
proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)

for i in range(N):
    canvas = painter.draw(i / FPS)
    rgb = pygame.surfarray.array3d(canvas).swapaxes(0, 1).astype(np.float32)  # H,W,3
    m = rgb.max(axis=2)
    # พื้นหลังดำ (~5,5,5) -> โปร่งใส ; ค่อยๆ เพิ่มความทึบตามความสว่าง
    a = np.clip((m - 12.0) / 45.0, 0.0, 1.0)
    # ทำให้ขอบดอกไม้ไม่กลายเป็นสีมืด (unpremultiply)
    col = np.clip(rgb / np.maximum(a, 1e-3)[..., None], 0, 255)
    col[a == 0] = 0
    if i >= N - FADE_FRAMES:
        a = a * ((N - i) / FADE_FRAMES)
    out = np.dstack([col, a * 255.0]).astype(np.uint8)
    proc.stdin.write(out.tobytes())
proc.stdin.close(); proc.wait()
print("done", proc.returncode)
