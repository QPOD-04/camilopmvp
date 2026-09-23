import { requireUser } from "@/lib/auth"
import { formatDate } from "@/lib/format"
import { SettingsForm } from "@/components/cadence/settings-form"

export const metadata = { title: "Settings" }

export default async function SettingsPage() {
  const user = await requireUser()
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-4xl">Account</h1>
      <SettingsForm name={user.name} email={user.email} company={user.companyName} role={user.role} createdAt={formatDate(user.createdAt)} />
    </div>
  )
}
