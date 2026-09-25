import { requireCreator } from "@/lib/auth"
import { AccountSettings } from "@/components/camilot/account-settings"
import { PageHeader } from "@/components/camilot/bits"

export const metadata = { title: "Creator settings" }

export default async function CreatorSettingsPage() {
  const user = await requireCreator()
  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-10">
      <PageHeader eyebrow="Settings" title="Creator account" description="Account, password, and sign out." />
      <AccountSettings name={user.name} email={user.email} company={user.companyName} role={user.role} showCompany={false} />
    </div>
  )
}
