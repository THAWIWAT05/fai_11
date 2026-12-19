# เครื่องมือสร้างวิดีโอดอกลิลลี่ (ไม่จำเป็นต้องใช้ถ้าไม่จะแก้แอนิเมชัน)

## ติดตั้ง
```bash
pip install pygame numpy pillow imageio imageio-ffmpeg
```
ต้องมี ffmpeg ที่รองรับ libvpx-vp9 (ตรวจด้วย `ffmpeg -encoders | grep vp9`)

## สร้างวิดีโอใหม่แบบพื้นหลังโปร่งใส (.webm)
```bash
cd tools
python render_alpha.py
```
ได้ไฟล์ `lily_alpha.webm` นำไปแทนที่ที่ `public/Assets/videos/lily_bouquet.webm`

**ปรับความยาววิดีโอ:** แก้ `SECS = 10.0` ในบรรทัด `W, H, FPS, SECS = ...` ของ `render_alpha.py`

**ทำไฟล์สำรอง .mp4:** หลัง render แล้วรันคำสั่งนี้ (ปรับ `-t` ให้ตรงกับความยาวเดิม)
```bash
ffmpeg -y -i lily_bouquet.mp4 -t 10 -vf "scale=576:1024,fade=t=out:st=9:d=1" -c:v libx264 -crf 28 -pix_fmt yuv420p -movflags +faststart -an lily_bouquet_fallback.mp4
```
(ไฟล์ `lily_bouquet.mp4` สร้างได้จาก `python lily_bouquet.py --export social --scale 1`)
