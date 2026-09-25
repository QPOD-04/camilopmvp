import { requireBrandReady } from "@/lib/auth"
import { searchPublicCreators } from "@/lib/product/matching"
import { listBrandCampaigns } from "@/lib/product/campaigns"
import { formatFollowers, formatPercent } from "@/lib/format"
import { EmptyState, Field, PageHeader } from "@/components/camilot/bits"
import { ActionForm } from "@/components/camilot/product/forms"
import { inviteCreatorAction, shortlistCreatorAction } from "@/lib/actions/product"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"

export const metadata = { title: "Discover creators" }

export default async function BrandCreatorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  await requireBrandReady()
  const params = await searchParams
  const get = (key: string) => {
    const value = params[key]
    return Array.isArray(value) ? value[0] ?? "" : value ?? ""
  }
  const user = await requireBrandReady()
  const [rows, campaigns] = await Promise.all([
    searchPublicCreators({
      search: get("search"),
      platform: get("platform"),
      category: get("category"),
      country: get("country"),
      minFollowers: get("minFollowers") ? Number(get("minFollowers")) : null,
      maxFollowers: get("maxFollowers") ? Number(get("maxFollowers")) : null,
      minEngagement: get("minEngagement") ? Number(get("minEngagement")) : null,
    }),
    listBrandCampaigns(user.id),
  ])
  const campaignId = get("campaign") || campaigns[0]?.id || ""

  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow="Discover"
        title="Creator marketplace"
        description="Public profile fields only. Email, phone, internal notes, ratings, and blacklist data are not available here."
      />
      <form className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-3 lg:grid-cols-6" method="get">
        <Input name="search" defaultValue={get("search")} placeholder="Search name or niche" />
        <Input name="platform" defaultValue={get("platform")} placeholder="platform" />
        <Input name="category" defaultValue={get("category")} placeholder="category" />
        <Input name="country" defaultValue={get("country")} placeholder="country" />
        <Input name="minFollowers" defaultValue={get("minFollowers")} placeholder="min followers" />
        <Input name="minEngagement" defaultValue={get("minEngagement")} placeholder="min engagement" />
        {campaignId ? <input type="hidden" name="campaign" value={campaignId} /> : null}
        <button className="h-10 rounded-lg bg-primary px-4 text-sm text-primary-foreground sm:col-span-3 lg:col-span-6" type="submit">
          Filter
        </button>
      </form>
      {rows.length === 0 ? (
        <EmptyState title="No creators match those filters." body="Try a wider search. Private creator fields are never returned." />
      ) : (
        <ul className="grid gap-4">
          {rows.map((row) => (
            <li key={row.id} className="rounded-xl border border-border p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{row.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {row.handle} · {row.platform} · {row.country}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {row.primaryCategory ? <Badge variant="secondary">{row.primaryCategory}</Badge> : null}
                    {row.niche ? <Badge variant="secondary">{row.niche}</Badge> : null}
                    {row.followers != null ? <Badge variant="secondary">{formatFollowers(row.followers)}</Badge> : null}
                    {row.engagementRate != null ? <Badge variant="secondary">{formatPercent(row.engagementRate)}</Badge> : null}
                    {row.averageViews != null ? <Badge variant="secondary">{formatFollowers(row.averageViews)} avg views</Badge> : null}
                  </div>
                </div>
                {campaignId ? (
                  <div className="grid gap-2">
                    <ActionForm label="Shortlist" action={async () => shortlistCreatorAction(campaignId, row.id)} />
                    <ActionForm label="Invite" action={(form) => inviteCreatorAction(campaignId, row.id, form)}>
                      <Field label="Note">
                        <Input name="message" />
                      </Field>
                    </ActionForm>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">Create a campaign to shortlist.</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
