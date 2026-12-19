import React, { memo, useEffect, useState } from "react";
import { createPortal } from "react-dom";

// ⏱️ ตั้งค่าเวลา: หลังวิดีโอเล่นจบ ให้ดอกไม้อยู่ต่ออีกกี่มิลลิวินาทีก่อนหายไป
// เช่น 0 = หายทันทีเมื่อจบ, 2000 = อยู่ต่ออีก 2 วินาที
const HIDE_AFTER_END_MS = 0;

// เบราว์เซอร์ที่รองรับ WebM alpha จะใช้ .webm (พื้นหลังโปร่งใส)
// เบราว์เซอร์ที่ไม่รองรับจะใช้ .mp4 แทน โดยใช้ mix-blend-mode: screen ให้พื้นดำกลืนหาย
const supportsWebmAlpha = () => {
    if (typeof navigator === "undefined") return true;
    // iPhone / iPad / Mac Safari และทุกเบราว์เซอร์บน iOS (ใช้เครื่องยนต์ WebKit) เล่น WebM แต่ไม่รองรับ alpha
    const ua = navigator.userAgent || "";
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const isSafari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(ua);
    if (isIOS || isSafari) return false;
    const v = document.createElement("video");
    return v.canPlayType('video/webm; codecs="vp9"') !== "";
};

// ดอกไม้เต็มจอ: ขนาดพอดีกับความสูง/ความกว้างของหน้าจอ (object-fit: contain ไม่ตัดขอบดอกไม้)
const LilyBouquet = memo(
    ({
        webm = "/Assets/videos/lily_bouquet.webm",
        mp4 = "/Assets/videos/lily_bouquet_fallback.mp4",
    }) => {
        const [visible, setVisible] = useState(true);
        const [ended, setEnded] = useState(false);
        const [useWebm] = useState(supportsWebmAlpha);

        // เมื่อวิดีโอจบ รอตามเวลาที่ตั้งไว้แล้วค่อยซ่อน
        useEffect(() => {
            if (!ended) return;
            const id = setTimeout(() => setVisible(false), HIDE_AFTER_END_MS);
            return () => clearTimeout(id);
        }, [ended]);

        if (!visible) return null;

        // วาดที่ document.body โดยตรง เพื่อให้ fixed ยึดกับหน้าจอ ไม่ใช่กล่องแม่ที่มี transform
        return createPortal(
            <div
                className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center"
                style={useWebm ? undefined : { mixBlendMode: "screen" }}
            >
                <video
                    style={{
                        width: "100vw",
                        height: "100dvh",
                        objectFit: "contain",
                    }}
                    src={useWebm ? webm : mp4}
                    autoPlay
                    muted
                    playsInline
                    preload="auto"
                    onEnded={() => setEnded(true)}
                />
            </div>,
            document.body
        );
    }
);

export default LilyBouquet;
