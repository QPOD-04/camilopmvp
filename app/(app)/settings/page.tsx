import { requireUser } from "@/lib/auth"
import { formatDate } from "@/lib/format"
import { PageHeader, Section } from "@/components/camilot/bits"
import { SettingsForm } from "@/components/camilot/settings-form"

export const metadata = { title: "Settings" }

export default async function SettingsPage() {
  const user = await requireUser()
  return (
    <div className="grid grid-cols-1 max-w-2xl gap-10">
      <PageHeader
        eyebrow="Settings"
        title="Account"
        description="Your name and company appear on specialist requests and campaign briefs."
      />
      <Section eyebrow="Profile" title="Who you are">
        <SettingsForm
          name={user.name}
          email={user.email}
          company={user.companyName}
          role={user.role}
          createdAt={formatDate(user.createdAt)}
        />
      </Section>
    </div>
  )
}
