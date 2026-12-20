import React, { memo, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// ===================== ⚙️ ตั้งค่าได้ตรงนี้ =====================
// วินาทีที่ดอกไม้บานครบ แล้วเริ่มย่อตัวไปอยู่ที่กรอบ
const FRAME_AT = 9.5;
// ช่วงที่วนหลังดอกไม้บานครบ (ต้องก่อนช่วงที่เริ่มจางหายในวิดีโอ)
const LOOP_START = 9.5;
const LOOP_END = 13.5;
// id ของกล่องรูปที่จะให้ดอกไม้ไปอยู่ (อยู่ใน App.js)
const FRAME_ANCHOR_ID = "album-anchor";
// ตำแหน่งกรอบเทียบกับกล่องรูป (0 = ซ้าย/บน, 1 = ขวา/ล่าง)
const FRAME_X = 0.98;
const FRAME_Y = 0.72;
// ขนาดกรอบ (px) และเวลาที่ใช้ย่อ (ms)
const FRAME_HEIGHT = 170;
const MOVE_MS = 1000;
// องศาเอียงตอนอยู่ข้างรูป (บวก = เอียงขวา)
const FRAME_TILT_DEG = 10;
// ============================================================

// iPhone / iPad / Safari และเบราว์เซอร์ทุกตัวบน iOS (ใช้ WebKit)
const isAppleWebKit = () => {
    if (typeof navigator === "undefined") return false;
    const ua = navigator.userAgent || "";
    const isIOS =
        /iPad|iPhone|iPod/.test(ua) ||
        (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const isSafari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(ua);
    return isIOS || isSafari;
};

const supportsWebmAlpha = () => {
    if (typeof document === "undefined") return true;
    const v = document.createElement("video");
    return v.canPlayType('video/webm; codecs="vp9"') !== "";
};

// ตัดพื้นดำออกจากแต่ละพิกเซล (ความสว่างต่ำ = โปร่งใส) ใช้กับอุปกรณ์ Apple
const keyOutBlack = (data) => {
    for (let i = 0; i < data.length; i += 4) {
        const m = Math.max(data[i], data[i + 1], data[i + 2]);
        const a = Math.min(1, Math.max(0, (m - 8) / 20));
        if (a <= 0) {
            data[i + 3] = 0;
            continue;
        }
        data[i] = Math.min(255, data[i] / a);
        data[i + 1] = Math.min(255, data[i + 1] / a);
        data[i + 2] = Math.min(255, data[i + 2] / a);
        data[i + 3] = a * 255;
    }
};

const computeFrame = () => {
    const el = document.getElementById(FRAME_ANCHOR_ID);
    const r = el ? el.getBoundingClientRect() : null;
    const h = FRAME_HEIGHT;
    const w = Math.round((h * 9) / 16);
    const cx = r ? r.left + r.width * FRAME_X : window.innerWidth * 0.5;
    const cy = r ? r.top + r.height * FRAME_Y : window.innerHeight * 0.5;
    return { left: cx - w / 2, top: cy - h / 2, width: w, height: h };
};

// ดอกไม้ miraa: เล่นเต็มจอ พอบานครบจะย่อไปเป็นกรอบรูป แล้ววนอยู่ตรงนั้น
const MiraaBouquet = memo(
    ({
        webm = "/Assets/videos/miraa.webm",
        mp4 = "/Assets/videos/miraa_fallback.mp4",
    }) => {
        // รอให้ฉากข้อความเก่า (#overlay ใน index.html) ปิดก่อน
        const [ready, setReady] = useState(false);
        const [framed, setFramed] = useState(false);
        const [frame, setFrame] = useState(null);
        const [moving, setMoving] = useState(false);
        // canvas = Apple, webm = เบราว์เซอร์ที่รองรับ alpha, screen = สำรองอื่นๆ
        const [mode] = useState(() =>
            isAppleWebKit() ? "canvas" : supportsWebmAlpha() ? "webm" : "screen"
        );
        const framedRef = useRef(false);
        const videoRef = useRef(null);
        const canvasRef = useRef(null);

        useEffect(() => {
            const overlayGone = () => {
                const o = document.getElementById("overlay");
                return !o || window.getComputedStyle(o).display === "none";
            };
            if (overlayGone()) {
                setReady(true);
                return undefined;
            }
            const id = setInterval(() => {
                if (overlayGone()) {
                    clearInterval(id);
                    setReady(true);
                }
            }, 250);
            return () => clearInterval(id);
        }, []);

        // ติดตามเวลาวิดีโอ: ถึงเวลาบานครบให้ย่อ และวนช่วงท้ายโดยไม่ให้จางหาย
        const onTimeUpdate = () => {
            const v = videoRef.current;
            if (!v) return;
            if (!framedRef.current && v.currentTime >= FRAME_AT) {
                framedRef.current = true;
                setMoving(true);
                setFramed(true);
            }
            if (framedRef.current && v.currentTime >= LOOP_END) {
                v.currentTime = LOOP_START;
            }
        };

        // เมื่อย่อแล้ว คำนวณตำแหน่งกรอบใหม่ทุกครั้งที่หน้าจอเลื่อนหรือเปลี่ยนขนาด
        useEffect(() => {
            if (!framed) return undefined;
            const settle = setTimeout(() => setMoving(false), MOVE_MS + 50);
            const update = () => setFrame(computeFrame());
            update();
            window.addEventListener("resize", update);
            window.addEventListener("scroll", update, true);
            return () => {
                clearTimeout(settle);
                window.removeEventListener("resize", update);
                window.removeEventListener("scroll", update, true);
            };
        }, [framed]);

        // โหมด canvas: อ่านเฟรมจากวิดีโอ ตัดพื้นดำ แล้ววาดลง canvas ทุกเฟรม
        useEffect(() => {
            if (mode !== "canvas" || !ready) return undefined;
            const video = videoRef.current;
            const canvas = canvasRef.current;
            if (!video || !canvas) return undefined;

            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            const off = document.createElement("canvas");
            const offCtx = off.getContext("2d", { willReadFrequently: true });
            let raf = 0;
            let stopped = false;

            const draw = () => {
                if (stopped) return;
                if (video.readyState >= 2 && video.videoWidth) {
                    const w = video.videoWidth;
                    const h = video.videoHeight;
                    if (off.width !== w || off.height !== h) {
                        off.width = w;
                        off.height = h;
                        canvas.width = w;
                        canvas.height = h;
                    }
                    offCtx.drawImage(video, 0, 0, w, h);
                    const img = offCtx.getImageData(0, 0, w, h);
                    keyOutBlack(img.data);
                    ctx.putImageData(img, 0, 0);
                }
                raf = requestAnimationFrame(draw);
            };

            video.play().catch(() => {});
            raf = requestAnimationFrame(draw);
            return () => {
                stopped = true;
                cancelAnimationFrame(raf);
            };
        }, [mode, ready]);

        if (!ready) return null;

        const fill = { width: "100%", height: "100%", objectFit: "contain", display: "block" };
        // ตอนย่อ ให้มี transition ส่วนตอนเลื่อนหน้าจอให้ตามทันทีโดยไม่หน่วง (กันภาพเลือน)
        const geometry =
            framed && frame
                ? {
                      left: frame.left,
                      top: frame.top,
                      width: frame.width,
                      height: frame.height,
                      transform: `rotate(${FRAME_TILT_DEG}deg)`,
                      transition: moving
                          ? `left ${MOVE_MS}ms ease-in-out, top ${MOVE_MS}ms ease-in-out, width ${MOVE_MS}ms ease-in-out, height ${MOVE_MS}ms ease-in-out, transform ${MOVE_MS}ms ease-in-out`
                          : "none",
                  }
                : { left: 0, top: 0, width: "100vw", height: "100dvh", transform: "none", transition: "none" };

        // แสงสีชมพูทองรอบดอกไม้ตอนอยู่ข้างรูป
        const glow = framed
            ? { filter: "drop-shadow(0 0 6px rgba(255,143,177,.95)) drop-shadow(0 0 16px rgba(255,209,102,.8)) drop-shadow(0 0 28px rgba(217,184,255,.6))" }
            : {};
        const fillGlow = { ...fill, ...glow };

        // ประกายดาวรอบกรอบ (ตำแหน่งเป็น % ของกรอบ) และแสงวงกลมนุ่มๆ ด้านหลัง
        const sparkles = [
            { x: -18, y: 6, size: 14, color: "#ffd166", delay: 0 },
            { x: 108, y: -4, size: 18, color: "#ff8fb1", delay: 0.6 },
            { x: 112, y: 62, size: 12, color: "#ffd166", delay: 1.2 },
            { x: -14, y: 78, size: 16, color: "#ff8fb1", delay: 0.9 },
            { x: 48, y: -12, size: 10, color: "#ffffff", delay: 1.5 },
        ];

        const decor = framed ? (
            <>
                <style>{`
                    @keyframes miraaHalo { 0%,100% { opacity: .55; transform: scale(1); } 50% { opacity: .95; transform: scale(1.06); } }
                    @keyframes miraaTwinkle { 0%,100% { opacity: .2; transform: scale(.6) rotate(0deg); } 50% { opacity: 1; transform: scale(1.1) rotate(45deg); } }
                `}</style>
                <div
                    aria-hidden="true"
                    style={{
                        position: "absolute",
                        inset: "-12%",
                        borderRadius: "50%",
                        background:
                            "radial-gradient(circle, rgba(255,143,177,.45) 0%, rgba(255,209,102,.28) 45%, rgba(255,255,255,0) 70%)",
                        zIndex: -1,
                        animation: "miraaHalo 3.2s ease-in-out infinite",
                    }}
                />
                {sparkles.map((sp, i) => (
                    <span
                        key={i}
                        aria-hidden="true"
                        style={{
                            position: "absolute",
                            left: `${sp.x}%`,
                            top: `${sp.y}%`,
                            fontSize: sp.size,
                            color: sp.color,
                            textShadow: `0 0 6px ${sp.color}`,
                            lineHeight: 1,
                            zIndex: 2,
                            animation: `miraaTwinkle 2.4s ease-in-out ${sp.delay}s infinite`,
                        }}
                    >
                        ✦
                    </span>
                ))}
            </>
        ) : null;

        return createPortal(
            <div
                className="pointer-events-none fixed z-[200]"
                style={{
                    ...geometry,
                    ...(mode === "screen" ? { mixBlendMode: "screen" } : {}),
                }}
            >
                {decor}
                {mode === "canvas" ? (
                    <>
                        <video
                            ref={videoRef}
                            src={mp4}
                            autoPlay
                            muted
                            playsInline
                            preload="auto"
                            onTimeUpdate={onTimeUpdate}
                            style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }}
                        />
                        <canvas ref={canvasRef} style={fillGlow} />
                    </>
                ) : (
                    <video
                        ref={videoRef}
                        src={mode === "webm" ? webm : mp4}
                        autoPlay
                        muted
                        playsInline
                        preload="auto"
                        onTimeUpdate={onTimeUpdate}
                        style={fillGlow}
                    />
                )}
            </div>,
            document.body
        );
    }
);

export default MiraaBouquet;
