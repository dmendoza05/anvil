import { Shader, CursorRipples, MeshGradient, Truchet } from "shaders/react";

// "Zippy Boulder" — saved shader 4753735 from the Shaders editor.
// Loaded lazily by HeroBackground: the shaders library is ~1.5 MB.
export default function ZippyBoulder({
  className,
  style,
  onReady,
  onUnavailable,
}: {
  className?: string;
  style?: React.CSSProperties;
  onReady?: () => void;
  /** The GPU can't run it here; the caller keeps its fallback. */
  onUnavailable?: () => void;
}) {
  return (
    <Shader className={className} style={style} onReady={onReady} onUnavailable={onUnavailable}>
      <MeshGradient
        drift={0.93}
        smoothness={1.03}
        speed={2.3}
        stops={[
          { color: "#144a67", position: 0 },
          { color: "#b5e884", position: 0.26 },
          { color: "#5ea420", position: 0.52 },
          { color: "#215469", position: 0.76 },
          { color: "#113ef5", position: 1 },
        ]}
        swirl={0.01}
        variation={0.26}
      />
      <Truchet
        cells={18}
        colorA="#00000000"
        colorB="#ffffff21"
        rotation={98}
        seed={28}
        softness={0.06}
        thickness={2.8}
      />
      <CursorRipples chromaticSplit={0.3} decay={2.1} intensity={0.8} />
    </Shader>
  );
}
