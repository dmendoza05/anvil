import { lazy, Suspense, useEffect, useState } from "react";

import { reportBackground } from "~/lib/boot-signals";

// If the shader's code fails to load, keep the gradient instead of breaking the page.
const ZippyBoulder = lazy(() =>
  import("./zippy-boulder").catch(() => {
    reportBackground("fallback");
    return { default: (() => null) as unknown as typeof import("./zippy-boulder").default };
  }),
);

/**
 * A static gradient in the shader's colours, server-rendered so the page looks
 * finished at once. The shader loads after hydration and fades in over it once
 * its first frame is ready; without WebGPU the gradient simply stays. Either way
 * it tells the startup screen (reportBackground).
 */
export function HeroBackground({ className }: { className?: string }) {
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    // No WebGPU at all: don't download the shader.
    if (!("gpu" in navigator)) {
      setSupported(false);
      reportBackground("fallback");
    }
    setMounted(true);
  }, []);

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
      {mounted && supported && (
        <Suspense fallback={null}>
          <ZippyBoulder
            className="absolute inset-0 h-full w-full"
            style={{ opacity: ready ? 1 : 0, transition: "opacity 0.6s ease-out" }}
            onReady={() => {
              setReady(true);
              reportBackground("ready");
            }}
            onUnavailable={() => {
              setSupported(false);
              reportBackground("fallback");
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
