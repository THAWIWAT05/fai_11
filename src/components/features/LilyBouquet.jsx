import React, { memo, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// ⏱️ ตั้งค่าเวลา: หลังวิดีโอเล่นจบ ให้ดอกไม้อยู่ต่ออีกกี่มิลลิวินาทีก่อนหายไป
// เช่น 0 = หายทันทีเมื่อจบ, 2000 = อยู่ต่ออีก 2 วินาที
const HIDE_AFTER_END_MS = 0;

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
        const a = Math.min(1, Math.max(0, (m - 12) / 45));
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

// ดอกไม้เต็มจอ วาดที่ document.body เพื่อให้ fixed ยึดกับหน้าจอ
const LilyBouquet = memo(
    ({
        webm = "/Assets/videos/lily_bouquet.webm",
        mp4 = "/Assets/videos/lily_bouquet_fallback.mp4",
    }) => {
        const [visible, setVisible] = useState(true);
        const [ended, setEnded] = useState(false);
        // canvas = Apple, webm = เบราว์เซอร์ที่รองรับ alpha, screen = สำรองอื่นๆ
        const [mode] = useState(() =>
            isAppleWebKit() ? "canvas" : supportsWebmAlpha() ? "webm" : "screen"
        );
        const videoRef = useRef(null);
        const canvasRef = useRef(null);

        // เมื่อวิดีโอจบ รอตามเวลาที่ตั้งไว้แล้วค่อยซ่อน
        useEffect(() => {
            if (!ended) return;
            const id = setTimeout(() => setVisible(false), HIDE_AFTER_END_MS);
            return () => clearTimeout(id);
        }, [ended]);

        // โหมด canvas: อ่านเฟรมจากวิดีโอ ตัดพื้นดำ แล้ววาดลง canvas ทุกเฟรม
        useEffect(() => {
            if (mode !== "canvas" || !visible) return;
            const video = videoRef.current;
            const canvas = canvasRef.current;
            if (!video || !canvas) return;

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
        }, [mode, visible]);

        if (!visible) return null;

        const fullSize = { width: "100vw", height: "100dvh", objectFit: "contain" };

        return createPortal(
            <div
                className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center"
                style={
                    mode === "screen" ? { mixBlendMode: "screen" } : undefined
                }
            >
                {mode === "canvas" ? (
                    <>
                        <video
                            ref={videoRef}
                            src={mp4}
                            autoPlay
                            muted
                            playsInline
                            preload="auto"
                            onEnded={() => setEnded(true)}
                            style={{
                                position: "absolute",
                                width: 1,
                                height: 1,
                                opacity: 0,
                                pointerEvents: "none",
                            }}
                        />
                        <canvas ref={canvasRef} style={fullSize} />
                    </>
                ) : (
                    <video
                        src={mode === "webm" ? webm : mp4}
                        autoPlay
                        muted
                        playsInline
                        preload="auto"
                        onEnded={() => setEnded(true)}
                        style={fullSize}
                    />
                )}
            </div>,
            document.body
        );
    }
);

export default LilyBouquet;
