import React, { useEffect, useState } from "react";

const prefersReducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* Counts every number inside a formatted string up from zero, e.g. "₹ 12,450.00" or "3 / 3". */
export function AnimatedText({ text, duration = 900 }) {
  const str = String(text ?? "");
  const [p, setP] = useState(() => (prefersReducedMotion() ? 1 : 0));

  useEffect(() => {
    if (prefersReducedMotion()) {
      setP(1);
      return undefined;
    }
    let raf;
    let start;
    setP(0);
    const tick = (now) => {
      if (start === undefined) start = now;
      const x = Math.min(1, (now - start) / duration);
      setP(1 - Math.pow(1 - x, 3)); // ease-out
      if (x < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [str, duration]);

  const out =
    p >= 1
      ? str
      : str.replace(/\d[\d,]*(?:\.\d+)?/g, (m) => {
          const n = Number(m.replace(/,/g, ""));
          if (Number.isNaN(n)) return m;
          const dec = (m.split(".")[1] || "").length;
          return (n * p).toLocaleString("en-IN", { minimumFractionDigits: dec, maximumFractionDigits: dec });
        });

  return <span className="tabular-nums">{out}</span>;
}

/* Shimmering placeholder shown while report data loads. */
export function ReportSkeleton({ rows = 7 }) {
  const widths = [14, 10, 22, 12, 9, 9, 9, 9];
  return (
    <div className="p-4 space-y-3" aria-busy="true" aria-label="Loading report">
      <div className="rp-skel h-9 w-full" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-3">
          {widths.map((w, j) => (
            <div key={j} className="rp-skel h-5" style={{ width: `${w}%` }} />
          ))}
        </div>
      ))}
    </div>
  );
}
