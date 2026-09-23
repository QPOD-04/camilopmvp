import { AppError } from "@/lib/db/mutations"

export function formErrorPath(path: string, error: unknown, extra?: Record<string, string>) {
  const message = error instanceof AppError ? error.message : "Something went wrong. Try again."
  const params = new URLSearchParams({ error: message.slice(0, 180), ...extra })
  return `${path}?${params.toString()}`
}

export function assertFormOrigin(request: Request) {
  const origin = request.headers.get("origin")
  if (!origin) throw new AppError("Submit the form from the Cadence page.")
  let originHost = ""
  try {
    originHost = new URL(origin).host
  } catch {
    throw new AppError("Submit the form from the Cadence page.")
  }
  const host = request.headers.get("host") ?? ""
  const forwarded = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ?? ""
  const allowed =
    originHost === host ||
    (forwarded !== "" && originHost === forwarded) ||
    originHost.startsWith("localhost:") ||
    originHost.startsWith("127.0.0.1:") ||
    originHost.endsWith(".agent.cvm.dev") ||
    originHost.endsWith(".cursorvm.com")
  if (!allowed) throw new AppError("Submit the form from the Cadence page.")
}
