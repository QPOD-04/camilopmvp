import { notFound } from "next/navigation"
import { ArrowLeftIcon, ExternalLinkIcon } from "lucide-react"
import { requireAdmin } from "@/lib/auth"
import { adminCreatorDetail } from "@/lib/db/admin-creators"
import {
  NO_DATA_YET,
  NO_VALUE,
  showBoolean,
  showCount,
  showDate,
  showDateTime,
  showList,
  showMoney,
  showNumber,
  showPercent,
  showText,
} from "@/lib/admin/display"
import { DataList, Meter, Notice, PageHeader, Panel } from "@/components/camilot/bits"
import { CreatorActions } from "@/components/camilot/admin/creator-actions"
import { CreatorPerformancePanel } from "@/components/camilot/admin/creator-performance"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Creator profile" }

const PLATFORM_LABEL: Record<string, string> = { instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok" }
const VERIFICATION_TONE: Record<string, "success" | "warning" | "secondary" | "destructive"> = {
  verified: "success",
  pending: "warning",
  unverified: "secondary",
  rejected: "destructive",
}

function number(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function text(value: unknown): string | null {
  if (value === null || value === undefined) return null
  const trimmed = String(value).trim()
  return trimmed === "" ? null : trimmed
}

function list(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : []
}

function bool(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null
}

/** A section heading plus its content. Sections read top to bottom on a phone. */
function Block({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <Panel>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg">{title}</h2>
        {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
      </div>
      <div className="mt-4">{children}</div>
    </Panel>
  )
}

export default async function AdminCreatorProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin()
  if (!admin) return null

  const { id } = await params
  const detail = await adminCreatorDetail(id)
  if (!detail) notFound()

  const {
    creator,
    contact,
    audience,
    rates,
    availability,
    internal,
    performance,
    performanceSummary,
    reliability,
    completeness,
    campaignCount,
  } = detail

  const profileHref = `/admin/creators/${creator.creatorCode || creator.id}`
  const currency = String(rates?.currency ?? "INR")

  const audienceRows = audience
    ? [
        { label: "Female audience", value: showPercent(number(audience.gender_female_pct)) },
        { label: "Male audience", value: showPercent(number(audience.gender_male_pct)) },
        { label: "Age 13-17", value: showPercent(number(audience.age_13_17_pct)) },
        { label: "Age 18-24", value: showPercent(number(audience.age_18_24_pct)) },
        { label: "Age 25-34", value: showPercent(number(audience.age_25_34_pct)) },
        { label: "Age 35-44", value: showPercent(number(audience.age_35_44_pct)) },
        { label: "Age 45+", value: showPercent(number(audience.age_45_plus_pct)) },
        { label: "Top cities", value: showList(list(audience.top_cities)) },
        { label: "Top states", value: showList(list(audience.top_states)) },
        { label: "Top countries", value: showList(list(audience.top_countries)) },
        { label: "Audience languages", value: showList(list(audience.languages)) },
        { label: "Audience interests", value: showList(list(audience.interests)) },
      ]
    : []

  const rateRows = rates
    ? [
        { label: "Reel", value: showMoney(number(rates.reel_rate), currency) },
        { label: "Story", value: showMoney(number(rates.story_rate), currency) },
        { label: "Static post", value: showMoney(number(rates.post_rate), currency) },
        { label: "YouTube video", value: showMoney(number(rates.youtube_video_rate), currency) },
        { label: "YouTube short", value: showMoney(number(rates.youtube_short_rate), currency) },
        { label: "Bundle", value: showMoney(number(rates.bundle_rate), currency) },
        { label: "Affiliate commission preference", value: showText(text(rates.affiliate_commission_preference)) },
      ]
    : []

  return (
    <div className="grid grid-cols-1 gap-6">
      <div>
        <Button
          nativeButton={false}
          variant="ghost"
          size="sm"
          render={<a href="/admin/creators" />}
          data-icon="inline-start"
        >
          <ArrowLeftIcon />
          Creator Database
        </Button>
      </div>

      <PageHeader
        eyebrow={creator.creatorCode || "Creator"}
        title={creator.name}
        description={
          creator.bio ||
          "No bio recorded yet. Add one through the creator editor or a CSV import to give brands context."
        }
        actions={
          <CreatorActions
            variant="header"
            profileHref={profileHref}
            creator={{
              id: creator.id,
              name: creator.name,
              creatorCode: creator.creatorCode,
              status: creator.status,
              verificationStatus: creator.verificationStatus,
              blacklisted: creator.blacklisted,
              blacklistReason: text(internal?.blacklist_reason),
              internalNotes: String(internal?.internal_notes ?? ""),
            }}
          />
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={creator.status === "active" ? "success" : "secondary"}>{showText(creator.status)}</Badge>
        <Badge variant={VERIFICATION_TONE[creator.verificationStatus] ?? "secondary"}>
          {showText(creator.verificationStatus)}
        </Badge>
        {creator.isDemo ? <Badge variant="warning">Demo record</Badge> : null}
        {creator.blacklisted ? <Badge variant="destructive">Blacklisted</Badge> : null}
      </div>

      {creator.status === "archived" ? (
        <Notice tone="warning" title="This creator is archived">
          They are excluded from brand discovery and new recommendations. Everything recorded about them, including
          performance history, is intact and returns the moment they are restored.
          {creator.archivedAt ? ` Archived ${showDate(creator.archivedAt)}.` : ""}
        </Notice>
      ) : null}

      {creator.blacklisted ? (
        <Notice tone="error" title="This creator is blacklisted">
          {text(internal?.blacklist_reason) ??
            "No reason was recorded. Do not include this creator in campaigns until it is reviewed."}
        </Notice>
      ) : null}

      <Panel tone="sunken">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <div>
            <p className="eyebrow">Profile completeness</p>
            <p className="metric mt-1.5 text-2xl">{completeness.percent}%</p>
          </div>
          <p className="max-w-md text-[0.8125rem] leading-5 text-muted-foreground">
            {completeness.filled} of {completeness.total} fields recorded. Missing information is expected for a newly
            imported creator and is shown as {NO_VALUE} rather than guessed at.
          </p>
        </div>
        <Meter className="mt-4" value={completeness.percent} tone={completeness.percent >= 70 ? "ink" : "coral"} label="Profile completeness" />
        <ul className="mt-4 grid grid-cols-1 gap-x-8 gap-y-1.5 sm:grid-cols-2">
          {completeness.sections.map((section) => (
            <li key={section.id} className="flex items-baseline justify-between gap-4 text-[0.8125rem]">
              <span className={section.missing.length ? "text-muted-foreground" : "text-foreground"}>
                {section.label}
              </span>
              <span className="num shrink-0 font-medium">
                {section.filled}/{section.total}
              </span>
            </li>
          ))}
        </ul>
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="grid grid-cols-1 gap-6 lg:col-span-2">
          <Block title="Basic information">
            <DataList
              columns={2}
              items={[
                {
                  label: "Creator code",
                  value: <span className="font-mono text-xs">{showText(creator.creatorCode)}</span>,
                },
                { label: "Gender", value: showText(creator.gender) },
                { label: "Date of birth", value: showDate(contact.dateOfBirth) },
                { label: "Languages", value: showList(creator.languages) },
                { label: "City", value: showText(creator.city) },
                { label: "State", value: showText(creator.state) },
                { label: "Country", value: showText(creator.country) },
                { label: "Added", value: showDate(creator.createdAt) },
                { label: "Last updated", value: showDateTime(creator.updatedAt) },
                { label: "Campaigns joined", value: showNumber(campaignCount) },
              ]}
            />
          </Block>

          <Block
            title="Social Platforms"
            note="One row per platform. YouTube counts subscribers; the others count followers."
          >
            {creator.platforms.length ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {creator.platforms.map((platform) => (
                  <div key={platform.platform} className="rounded-xl border border-border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{PLATFORM_LABEL[platform.platform] ?? platform.platform}</span>
                      {platform.isPrimary ? <Badge variant="outline">Primary</Badge> : null}
                    </div>
                    <p className="mt-1 text-[0.8125rem]">
                      {platform.url ? (
                        <a
                          className="inline-flex items-center gap-1.5 text-muted-foreground underline decoration-border-strong underline-offset-4 hover:text-foreground hover:decoration-foreground"
                          href={platform.url}
                          target="_blank"
                          rel="noreferrer noopener"
                        >
                          {showText(platform.channelName)}
                          <ExternalLinkIcon className="size-3.5 text-subtle" />
                        </a>
                      ) : (
                        <span className="text-muted-foreground">{showText(platform.channelName)}</span>
                      )}
                    </p>
                    <DataList
                      className="mt-3"
                      items={[
                        {
                          label: platform.platform === "youtube" ? "Subscribers" : "Followers",
                          value: showCount(platform.platform === "youtube" ? platform.subscribers : platform.followers),
                        },
                        { label: "Average views", value: showCount(platform.averageViews) },
                        { label: "Average likes", value: showCount(platform.averageLikes) },
                        { label: "Engagement rate", value: showPercent(platform.engagementRate) },
                      ]}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {NO_DATA_YET}. Add a channel through the creator editor so this creator can be matched to campaigns.
              </p>
            )}
          </Block>

          <Block title="Content and category">
            <DataList
              columns={2}
              items={[
                { label: "Primary category", value: showText(creator.primaryCategory) },
                { label: "Secondary categories", value: showList(creator.secondaryCategories) },
                { label: "Niche", value: showText(creator.niche) },
                { label: "Content types", value: showList(creator.contentTypes) },
                { label: "Creator type", value: showText(creator.creatorType) },
              ]}
            />
          </Block>

          <Block title="Audience">
            {audienceRows.length ? (
              <DataList columns={2} items={audienceRows} />
            ) : (
              <p className="text-sm text-muted-foreground">
                {NO_DATA_YET}. Audience demographics arrive with a CSV import or a creator submission.
              </p>
            )}
          </Block>

          <CreatorPerformancePanel
            summary={performanceSummary}
            records={performance.slice(0, 8)}
            reliability={reliability}
            historyHref={`${profileHref}/performance`}
          />
        </div>

        <div className="grid grid-cols-1 gap-6">
          <Block title="Contact" note="Internal only">
            <DataList
              items={[
                { label: "Email", value: showText(contact.email) },
                { label: "Phone", value: showText(contact.phone) },
              ]}
            />
            <p className="mt-3 text-xs leading-5 text-muted-foreground">
              Contact details are stored in an admin-only table and are never returned to brand accounts.
            </p>
          </Block>

          <Block title="Commercials">
            {rateRows.length ? (
              <DataList items={rateRows} />
            ) : (
              <p className="text-sm text-muted-foreground">{NO_DATA_YET}. No rate card has been supplied.</p>
            )}
          </Block>

          <Block title="Availability">
            <DataList
              items={[
                {
                  label: "Turnaround",
                  value:
                    availability?.turnaround_days == null
                      ? NO_VALUE
                      : `${showNumber(number(availability.turnaround_days))} days`,
                },
                { label: "Brand deals", value: showBoolean(bool(availability?.available_for_brand_deals)) },
                { label: "Affiliate", value: showBoolean(bool(availability?.available_for_affiliate)) },
                { label: "Clipping", value: showBoolean(bool(availability?.available_for_clipping)) },
              ]}
            />
          </Block>

          <Block title="Internal" note="Internal only">
            <DataList
              items={[
                { label: "Source", value: showText(text(internal?.source)) },
                { label: "Relationship owner", value: showText(text(internal?.relationship_owner)) },
                {
                  label: "Internal rating",
                  value:
                    internal?.internal_rating == null
                      ? NO_VALUE
                      : `${showNumber(number(internal.internal_rating))} / 5`,
                },
                { label: "Blacklisted", value: showBoolean(bool(internal?.blacklisted)) },
              ]}
            />
            <div className="mt-4">
              <p className="eyebrow">Internal notes</p>
              <p className="mt-1.5 text-sm leading-6 whitespace-pre-line text-muted-foreground">
                {showText(text(internal?.internal_notes))}
              </p>
            </div>
          </Block>
        </div>
      </div>
    </div>
  )
}
