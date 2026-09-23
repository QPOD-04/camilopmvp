"use client"

import { useActionState } from "react"
import { updateProfileAction } from "@/lib/actions/settings"
import { Notice } from "@/components/cadence/bits"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

export function SettingsForm({ name, email, company, role, createdAt }: { name: string; email: string; company: string; role: string; createdAt: string }) {
  const [state, action, pending] = useActionState(updateProfileAction, null)
  return (
    <form action={action} className="mt-6 grid gap-4">
      <label className="grid gap-2"><Label>Name</Label><input name="name" defaultValue={name} className="field" /></label>
      <label className="grid gap-2"><Label>Company</Label><input name="company" defaultValue={company} className="field" /></label>
      <p className="text-sm text-muted-foreground">Email {email} · {role} · joined {createdAt}</p>
      {state && !state.ok ? <Notice tone="error">{state.error}</Notice> : null}
      <Button type="submit" disabled={pending} className="h-10 w-fit">{pending ? "Saving…" : "Save"}</Button>
    </form>
  )
}
