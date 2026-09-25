import { requireCreatorReady } from "@/lib/auth"
import { creatorWorkspace } from "@/lib/db/creator-account"
import { DataList, PageHeader, Section } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Creator profile" }

export default async function CreatorProfilePage() {
  const user = await requireCreatorReady()
  const workspace = await creatorWorkspace(user.id)
  const draft = workspace.draft
  return (
    <div className="mx-auto grid max-w-3xl grid-cols-1 gap-10">
      <PageHeader
        eyebrow="Profile"
        title={draft.fullName || user.name}
        description={`Completeness ${workspace.completeness.percent}%`}
        actions={
          <Button nativeButton={false} render={<a href="/creator/onboarding?edit=1" />}>
            Edit profile
          </Button>
        }
      />
      <Section eyebrow="Basics" title="How brands will see you">
        <DataList
          items={[
            { label: "Display name", value: draft.displayName || "—" },
            { label: "Location", value: [draft.city, draft.state, draft.country].filter(Boolean).join(", ") || "—" },
            { label: "Languages", value: draft.languages.join(", ") || "—" },
            { label: "Type", value: draft.creatorType || "—" },
            { label: "Category", value: draft.primaryCategory || "—" },
            { label: "Niche", value: draft.niche || "—" },
            { label: "Platforms", value: draft.platforms.map((entry) => `${entry.platform} ${entry.handle}`).join(" · ") || "—" },
          ]}
        />
        {draft.bio ? <p className="mt-5 text-sm leading-7 text-muted-foreground">{draft.bio}</p> : null}
      </Section>
    </div>
  )
}
