import { lazy, Suspense, useEffect, useState } from "react";

const ZippyBoulder = lazy(() => import("./zippy-boulder"));

/**
 * A static gradient in the shader's colours, server-rendered so the page looks
 * finished at once. The shader loads after hydration and fades in over it once
 * its first frame is ready; without WebGPU the gradient simply stays.
 */
export function HeroBackground({ className }: { className?: string }) {
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <div className={className}>
      <div
        aria-hidden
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
      {mounted && (
        <Suspense fallback={null}>
          <ZippyBoulder
            className="absolute inset-0 h-full w-full"
            style={{ opacity: ready ? 1 : 0, transition: "opacity 0.6s ease-out" }}
            onReady={() => setReady(true)}
          />
        </Suspense>
      )}
    </div>
  );
}
