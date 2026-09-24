export function CreatorAvatar({ name, className = "" }: { name: string; className?: string }) {
  const hue = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 40
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full font-medium text-primary-foreground ${className}`}
      style={{ background: `oklch(0.45 0.13 ${265 + hue * 3})` }}
      aria-hidden
    >
      {initials}
    </span>
  )
}
