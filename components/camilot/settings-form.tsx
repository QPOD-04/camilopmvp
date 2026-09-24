"use client"

import { useActionState } from "react"
import { updateProfileAction } from "@/lib/actions/settings"
import { DataList, Field, Notice, Spinner } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"

export function SettingsForm({
  name,
  email,
  company,
  role,
  createdAt,
}: {
  name: string
  email: string
  company: string
  role: string
  createdAt: string
}) {
  const [state, action, pending] = useActionState(updateProfileAction, null)
  return (
    <form action={action} className="grid grid-cols-1 gap-6">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <Field label="Name">
          <input name="name" defaultValue={name} className="field" />
        </Field>
        <Field label="Company">
          <input name="company" defaultValue={company} className="field" />
        </Field>
      </div>
      <DataList
        items={[
          { label: "Email", value: email },
          { label: "Role", value: role },
          { label: "Joined", value: createdAt },
        ]}
      />
      {state && !state.ok ? <Notice tone="error">{state.error}</Notice> : null}
      <div className="flex items-center gap-3 border-t border-border pt-5">
        <Button type="submit" disabled={pending}>
          {pending ? <Spinner /> : null}
          {pending ? "Saving" : "Save changes"}
        </Button>
      </div>
    </form>
  )
}
