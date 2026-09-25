import { requireBrand } from "@/lib/auth"
import { AccountSettings } from "@/components/camilot/account-settings"
import { EmailVerificationNotice } from "@/components/camilot/email-status"
import { PageHeader } from "@/components/camilot/bits"

export const metadata = { title: "Brand settings" }

export default async function BrandSettingsPage() {
  const user = await requireBrand()
  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-10">
      <PageHeader eyebrow="Settings" title="Brand account" description="Account, password, and sign out." />
      <EmailVerificationNotice />
      <AccountSettings name={user.name} email={user.email} company={user.companyName} role={user.role} showCompany />
    </div>
  )
}
