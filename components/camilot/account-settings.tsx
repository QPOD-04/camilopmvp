"use client"

import { useState } from "react"
import { updateAccountAction, updateNotificationPrefsAction, updatePasswordAction } from "@/lib/actions/account-settings"
import { createSupabaseBrowser } from "@/lib/supabase/browser"
import { Field, Notice, Section, Spinner } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"
import { roleLabel } from "@/lib/auth/roles"
import type { UserRole } from "@/lib/domain/types"

export function AccountSettings({
  name,
  email,
  company,
  role,
  showCompany,
}: {
  name: string
  email: string
  company: string
  role: UserRole
  showCompany: boolean
}) {
  const [accountError, setAccountError] = useState("")
  const [accountOk, setAccountOk] = useState("")
  const [passwordError, setPasswordError] = useState("")
  const [passwordOk, setPasswordOk] = useState("")
  const [pending, setPending] = useState<"account" | "password" | "notes" | null>(null)
  const [productNotes, setProductNotes] = useState(true)
  const [campaignNotes, setCampaignNotes] = useState(true)

  return (
    <div className="grid grid-cols-1 gap-10">
      <Section eyebrow="Account" title="Who you are">
        <form
          className="grid grid-cols-1 gap-5"
          onSubmit={(event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            setPending("account")
            setAccountError("")
            setAccountOk("")
            void updateAccountAction({
              name: String(form.get("name") ?? ""),
              companyName: String(form.get("company") ?? ""),
            }).then((result) => {
              setPending(null)
              if (!result.ok) setAccountError(result.error)
              else setAccountOk("Saved.")
            })
          }}
        >
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Name">
              <input name="name" defaultValue={name} className="field" />
            </Field>
            {showCompany ? (
              <Field label="Company">
                <input name="company" defaultValue={company} className="field" />
              </Field>
            ) : null}
          </div>
          <p className="text-sm text-muted-foreground">
            {email} · {roleLabel(role)}
          </p>
          {accountError ? <Notice tone="error">{accountError}</Notice> : null}
          {accountOk ? <Notice tone="success">{accountOk}</Notice> : null}
          <Button type="submit" disabled={pending === "account"}>
            {pending === "account" ? <Spinner /> : null}
            Save account
          </Button>
        </form>
      </Section>

      <Section eyebrow="Security" title="Password">
        <form
          className="grid grid-cols-1 gap-5"
          onSubmit={(event) => {
            event.preventDefault()
            const password = String(new FormData(event.currentTarget).get("password") ?? "")
            setPending("password")
            setPasswordError("")
            setPasswordOk("")
            void updatePasswordAction({ password }).then((result) => {
              setPending(null)
              if (!result.ok) setPasswordError(result.error)
              else setPasswordOk("Password updated.")
            })
          }}
        >
          <Field label="New password" hint="At least 8 characters.">
            <input name="password" type="password" minLength={8} required className="field" autoComplete="new-password" />
          </Field>
          {passwordError ? <Notice tone="error">{passwordError}</Notice> : null}
          {passwordOk ? <Notice tone="success">{passwordOk}</Notice> : null}
          <Button type="submit" disabled={pending === "password"}>
            {pending === "password" ? <Spinner /> : null}
            Update password
          </Button>
        </form>
      </Section>

      <Section eyebrow="Notifications" title="What we can tell you later">
        <form
          className="grid grid-cols-1 gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            setPending("notes")
            void updateNotificationPrefsAction({ product: productNotes, campaigns: campaignNotes }).then(() => setPending(null))
          }}
        >
          <label className="flex items-center justify-between gap-3 text-sm">
            Product updates
            <input type="checkbox" className="size-4" checked={productNotes} onChange={(event) => setProductNotes(event.target.checked)} />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm">
            Campaign activity
            <input type="checkbox" className="size-4" checked={campaignNotes} onChange={(event) => setCampaignNotes(event.target.checked)} />
          </label>
          <p className="text-xs text-muted-foreground">Preferences are stored on your account. Delivery is not connected yet.</p>
          <Button type="submit" variant="outline" disabled={pending === "notes"}>
            Save preferences
          </Button>
        </form>
      </Section>

      <Section eyebrow="Session" title="Sign out">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            const supabase = createSupabaseBrowser()
            void (supabase ? supabase.auth.signOut() : Promise.resolve()).then(() => {
              window.location.assign("/login")
            })
          }}
        >
          Sign out
        </Button>
      </Section>
    </div>
  )
}
