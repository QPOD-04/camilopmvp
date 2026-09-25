import Image from "next/image"
import { APP_NAME } from "@/lib/domain/constants"

const LOCKUP_RATIO = 1017 / 256

export function Logo({ href = "/", light = false, height = 30 }: { href?: string; light?: boolean; height?: number }) {
  return (
    <a href={href} className="inline-flex items-center" aria-label={APP_NAME}>
      <Image
        src={light ? "/camilot/camilot-logo-light.png" : "/camilot/camilot-logo.png"}
        alt={APP_NAME}
        width={Math.round(height * LOCKUP_RATIO)}
        height={height}
        priority
      />
    </a>
  )
}
