import { notFound } from "next/navigation"
import { ArrowLeftIcon, ExternalLinkIcon, PencilIcon } from "lucide-react"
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
import { DataList, Notice, PageHeader, Panel } from "@/components/camilot/bits"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Creator profile" }

const PLATFORM_LABEL: Record<string, string> = { instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok" }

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

  const { creator, contact, audience, rates, availability, internal, performance, campaignCount } = detail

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
        { label: "Reel", value: showMoney(number(rates.reel_rate), String(rates.currency ?? "INR")) },
        { label: "Story", value: showMoney(number(rates.story_rate), String(rates.currency ?? "INR")) },
        { label: "Static post", value: showMoney(number(rates.post_rate), String(rates.currency ?? "INR")) },
        { label: "YouTube video", value: showMoney(number(rates.youtube_video_rate), String(rates.currency ?? "INR")) },
        { label: "YouTube short", value: showMoney(number(rates.youtube_short_rate), String(rates.currency ?? "INR")) },
        { label: "Bundle", value: showMoney(number(rates.bundle_rate), String(rates.currency ?? "INR")) },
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
          "No bio recorded yet. Add one through the CSV or the creator editor to give brands context."
        }
        actions={
          <Button
            nativeButton={false}
            variant="outline"
            render={<a href={`/admin/creators/${creator.id}/edit`} />}
            data-icon="inline-start"
          >
            <PencilIcon />
            Edit creator
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={creator.status === "active" ? "success" : "secondary"}>{showText(creator.status)}</Badge>
        <Badge variant="outline">{showText(creator.verificationStatus)}</Badge>
        {creator.isDemo ? <Badge variant="warning">Demo record</Badge> : null}
        {creator.blacklisted ? <Badge variant="destructive">Blacklisted</Badge> : null}
      </div>

      {creator.blacklisted ? (
        <Notice tone="error" title="This creator is blacklisted">
          {showText(text(internal?.blacklist_reason)) === NO_VALUE
            ? "No reason was recorded. Do not include this creator in campaigns until it is reviewed."
            : showText(text(internal?.blacklist_reason))}
        </Notice>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="grid grid-cols-1 gap-6 lg:col-span-2">
          <Block title="Overview">
            <DataList
              columns={2}
              items={[
                { label: "Creator code", value: <span className="font-mono text-xs">{showText(creator.creatorCode)}</span> },
                { label: "Creator type", value: showText(creator.creatorType) },
                { label: "Primary category", value: showText(creator.primaryCategory) },
                { label: "Secondary categories", value: showList(creator.secondaryCategories) },
                { label: "Gender", value: showText(creator.gender) },
                { label: "Languages", value: showList(creator.languages) },
                { label: "City", value: showText(creator.city) },
                { label: "State", value: showText(creator.state) },
                { label: "Country", value: showText(creator.country) },
                { label: "Campaigns joined", value: showNumber(campaignCount) },
                { label: "Last updated", value: showDateTime(creator.updatedAt) },
              ]}
            />
          </Block>

          <Block title="Social Platforms" note="One row per platform. Blank metrics have not been supplied yet.">
            {creator.platforms.length ? (
              <div className="overflow-x-auto rounded-xl border border-border">
                <Table className="min-w-[720px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Platform</TableHead>
                      <TableHead>Channel</TableHead>
                      <TableHead className="text-right">Followers</TableHead>
                      <TableHead className="text-right">Avg views</TableHead>
                      <TableHead className="text-right">Avg likes</TableHead>
                      <TableHead className="text-right">Engagement</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {creator.platforms.map((platform) => (
                      <TableRow key={platform.platform}>
                        <TableCell>
                          <span className="flex items-center gap-2">
                            {PLATFORM_LABEL[platform.platform] ?? platform.platform}
                            {platform.isPrimary ? <Badge variant="outline">Primary</Badge> : null}
                          </span>
                        </TableCell>
                        <TableCell>
                          {platform.url ? (
                            <a
                              className="inline-flex items-center gap-1.5 underline decoration-border-strong underline-offset-4 hover:decoration-foreground"
                              href={platform.url}
                              target="_blank"
                              rel="noreferrer noopener"
                            >
                              {showText(platform.channelName)}
                              <ExternalLinkIcon className="size-3.5 text-subtle" />
                            </a>
                          ) : (
                            showText(platform.channelName)
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{showCount(platform.followers)}</TableCell>
                        <TableCell className="text-right tabular-nums">{showCount(platform.averageViews)}</TableCell>
                        <TableCell className="text-right tabular-nums">{showCount(platform.averageLikes)}</TableCell>
                        <TableCell className="text-right tabular-nums">{showPercent(platform.engagementRate)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{NO_DATA_YET}.</p>
            )}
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

          <Block title="Performance" note="Written by the campaign systems as campaigns complete.">
            {performance.length ? (
              <div className="overflow-x-auto rounded-xl border border-border">
                <Table className="min-w-[760px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Campaign</TableHead>
                      <TableHead>Content type</TableHead>
                      <TableHead className="text-right">Views</TableHead>
                      <TableHead className="text-right">Engagement</TableHead>
                      <TableHead className="text-right">Conversions</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                      <TableHead>Published</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {performance.map((row, index) => (
                      <TableRow key={String(row.id ?? index)}>
                        <TableCell>{showText(text(row.campaign_id))}</TableCell>
                        <TableCell>{showText(text(row.content_type))}</TableCell>
                        <TableCell className="text-right tabular-nums">{showCount(number(row.views))}</TableCell>
                        <TableCell className="text-right tabular-nums">{showCount(number(row.engagement))}</TableCell>
                        <TableCell className="text-right tabular-nums">{showNumber(number(row.conversions))}</TableCell>
                        <TableCell className="text-right tabular-nums">{showMoney(number(row.revenue))}</TableCell>
                        <TableCell className="whitespace-nowrap">{showDate(text(row.published_at))}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {NO_DATA_YET}. Reliability, quality and performance scores are calculated once this creator has
                completed campaigns through Camilot.
              </p>
            )}
          </Block>
        </div>

        <div className="grid grid-cols-1 gap-6">
          <Block title="Contact" note="Internal only">
            <DataList
              items={[
                { label: "Email", value: showText(contact.email) },
                { label: "Phone", value: showText(contact.phone) },
                { label: "Date of birth", value: showDate(contact.dateOfBirth) },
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
                  value: internal?.internal_rating == null ? NO_VALUE : `${showNumber(number(internal.internal_rating))} / 5`,
                },
                { label: "Blacklisted", value: showBoolean(bool(internal?.blacklisted)) },
              ]}
            />
            <div className="mt-4">
              <p className="eyebrow">Internal notes</p>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                {showText(text(internal?.internal_notes))}
              </p>
            </div>
          </Block>
        </div>
      </div>
    </div>
  )
}
