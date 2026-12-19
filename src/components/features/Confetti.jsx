import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

const COLORS = ["#f78da4", "#ffd166", "#06d6a0", "#118ab2", "#ef476f", "#ffffff"];

// คอนเฟตตีพุ่งออกจากกลางจอแล้วร่วงลง ทำงานครั้งเดียวแล้วจบเอง
// เคารพการตั้งค่า "ลดการเคลื่อนไหว" ของเครื่อง (ไม่แสดงถ้าเปิดไว้)
const Confetti = ({ duration = 3500, count = 140 }) => {
    const canvasRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return undefined;
        const reduceMotion =
            window.matchMedia &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reduceMotion) return undefined;

        const ctx = canvas.getContext("2d");
        const dpr = window.devicePixelRatio || 1;
        const resize = () => {
            canvas.width = window.innerWidth * dpr;
            canvas.height = window.innerHeight * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        resize();

        const cx = window.innerWidth / 2;
        const cy = window.innerHeight * 0.4;
        const pieces = Array.from({ length: count }, () => {
            const angle = Math.random() * Math.PI * 2;
            const speed = 4 + Math.random() * 7;
            return {
                x: cx,
                y: cy,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 6,
                size: 6 + Math.random() * 6,
                rot: Math.random() * Math.PI,
                vr: (Math.random() - 0.5) * 0.3,
                color: COLORS[Math.floor(Math.random() * COLORS.length)],
                circle: Math.random() < 0.5,
            };
        });

        const start = performance.now();
        let raf = 0;
        const frame = (now) => {
            const t = now - start;
            ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
            const fade = Math.max(0, 1 - Math.max(0, t - (duration - 800)) / 800);
            for (const p of pieces) {
                p.vy += 0.18;
                p.vx *= 0.99;
                p.vy *= 0.99;
                p.x += p.vx;
                p.y += p.vy;
                p.rot += p.vr;
                ctx.save();
                ctx.globalAlpha = fade;
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);
                ctx.fillStyle = p.color;
                if (p.circle) {
                    ctx.beginPath();
                    ctx.arc(0, 0, p.size / 3, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
                }
                ctx.restore();
            }
            if (t < duration) {
                raf = requestAnimationFrame(frame);
            } else {
                ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
            }
        };
        raf = requestAnimationFrame(frame);
        window.addEventListener("resize", resize);

        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener("resize", resize);
        };
    }, [count, duration]);

    return createPortal(
        <canvas
            ref={canvasRef}
            className="pointer-events-none fixed inset-0 z-[60]"
            style={{ width: "100vw", height: "100vh" }}
        />,
        document.body
    );
};

export default Confetti;
