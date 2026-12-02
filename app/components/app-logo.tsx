import { useId } from "react"

/** The Anvil mark: an anvil with a spark above its face (same art as /favicon.svg). */
export function AppLogo({
  className,
  decorative = false,
}: {
  className?: string
  /** Set when "Anvil" is already written next to the logo, so screen readers skip it. */
  decorative?: boolean
}) {
  const gradient = useId()
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": "Anvil" })}
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#215469" />
          <stop offset="1" stopColor="#113a52" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill={`url(#${gradient})`} />
      <path fill="#b5e884" d="M7 26.6 Q10 25.6 14 25.2 L46 25 L46 26.5 L53.5 27 L53.5 29.5 L46 30 L46 32.5 Q40 33.5 39 38 Q39.5 43 47 45.5 L47 49 L17 49 L17 45.5 Q24.5 43 25 38 Q25 34 22 33.6 Q13 32.6 7 26.6 Z" />
      <path fill="#ffffff" d="M35 11 L36.3 14.2 L39.5 15.5 L36.3 16.8 L35 20 L33.7 16.8 L30.5 15.5 L33.7 14.2 Z" />
    </svg>
  )
}
