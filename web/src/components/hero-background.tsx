import { lazy, Suspense, useEffect, useState } from "react";

const ShaderBackground = lazy(() =>
  import("./shader-background").catch(() => ({ default: (() => null) as unknown as typeof import("./shader-background").default })),
);

/**
 * A static gradient in the shader's colours, shown at once. Where WebGPU runs, the live
 * shader fades in over it; elsewhere (or with reduced motion) the gradient stays.
 */
export function HeroBackground({ className }: { className?: string }) {
  const [live, setLive] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setLive("gpu" in navigator && !calm);
  }, []);

  return (
    <div className={className} aria-hidden>
      <div
        className="absolute inset-0"
        style={{
          background: [
            "radial-gradient(ellipse 60% 55% at 22% 30%, #b5e884cc, transparent 70%)",
            "radial-gradient(ellipse 55% 60% at 70% 62%, #5ea420bb, transparent 70%)",
            "radial-gradient(ellipse 50% 50% at 88% 12%, #113ef5aa, transparent 70%)",
            "radial-gradient(ellipse 55% 55% at 15% 88%, #215469, transparent 70%)",
            "#144a67",
          ].join(", "),
        }}
      />
      {live && (
        <Suspense fallback={null}>
          <ShaderBackground
            className="absolute inset-0 h-full w-full"
            style={{ opacity: ready ? 1 : 0, transition: "opacity 0.6s ease-out" }}
            onReady={() => setReady(true)}
            onUnavailable={() => setLive(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
