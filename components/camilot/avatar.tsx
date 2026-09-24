/** Deterministic avatar. Hues stay inside the ink/cobalt arc so rosters read as one set. */
export function CreatorAvatar({ name, className = "" }: { name: string; className?: string }) {
  const seed = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0)
  const step = seed % 6
  const hue = 256 + step * 7
  const lightness = 0.36 + (seed % 3) * 0.05
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-lg font-display font-semibold tracking-tight text-white ${className}`}
      style={{ background: `oklch(${lightness} 0.115 ${hue})` }}
      aria-hidden
    >
      {initials}
    </span>
  )
}
