import Link from "next/link"
import { ArrowRightIcon, CheckIcon } from "lucide-react"
import { SiteFooter, SiteHeader } from "@/components/marketing/frame"
import { CreatorAvatar } from "@/components/camilot/avatar"
import { Eyebrow } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"
import { APP_NAME, APP_POSITIONING, APP_PROMISE } from "@/lib/domain/constants"

const STEPS = [
  [
    "01",
    "Tell us the product",
    "A site, a document, or a short description. You edit the brand profile before anything is used.",
  ],
  [
    "02",
    "Set the brief",
    "Goal, audience, country, budget, and whether you already know the creator count.",
  ],
  [
    "03",
    "Read the strategy",
    "A creator mix, content direction, posting plan, timeline, and the reason behind each choice.",
  ],
  [
    "04",
    "Shortlist and start",
    "Activate creators with credits, then run it yourself or ask a specialist to take over.",
  ],
]

const STRATEGY_POINTS = [
  "Creator mix sized from the brief",
  "Hooks and a single CTA",
  "Wave one, then wave two",
  "KPIs for the goal you picked",
]

const TIMELINE = [
  ["Day 0", "Shortlist approved"],
  ["Day 0–1", "Outreach"],
  ["Day 1–2", "Negotiation"],
  ["Day 2–3", "Briefing"],
  ["Day 3–5", "Filming"],
  ["Day 5–6", "Your approval"],
  ["Day 6–7", "First post"],
]

const FAQ = [
  [
    "Is this a creator marketplace?",
    "No. Camilot starts from your product and objective, writes a strategy, then recommends creators who fit that plan. It is not a directory you browse at random, and it is not a recruitment product.",
  ],
  [
    "Does the first video really go live in 7 days?",
    "The target is seven days from shortlist approval to the first video, if creators reply and you approve content in time. It is a planning target, not a guarantee.",
  ],
  [
    "What do credits pay for?",
    "Browsing, search, profiles, and the strategy are free. Activating a creator costs 10 credits. New accounts start with 100, which resets every 30 days. Unused credits expire.",
  ],
  [
    "Can someone else run the campaign?",
    "Yes. After you activate creators you can stay self-serve, or request an influencer marketing specialist. That request is a lead for the team. It is not a checkout.",
  ],
  [
    "Are the creators on the demo real?",
    "No. The seeded profiles are fictional and labelled Demo. They exist so you can test matching, credits, and the workspace.",
  ],
  [
    "Do you guarantee sales or reach?",
    "No. The plan recommends what to measure. It does not promise ROI, virality, or a result.",
  ],
]

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        {/* Hero ---------------------------------------------------------- */}
        <section className="mx-auto grid grid-cols-1 max-w-6xl items-center gap-12 px-5 pt-14 pb-20 sm:px-8 md:grid-cols-[1.05fr_0.95fr] md:pt-24 md:pb-28">
          <div>
            <Eyebrow className="text-coral-ink">{APP_POSITIONING}</Eyebrow>
            <h1 className="mt-5 max-w-xl text-[2.75rem] leading-[1.02] sm:text-6xl lg:text-[4.25rem]">
              {APP_PROMISE}
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-8 text-muted-foreground">
              {APP_NAME} writes the influencer strategy, recommends creators who fit it, and plans a first
              video within 7 days of shortlist approval.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button nativeButton={false} size="lg" render={<Link href="/signup?type=brand" />}>
                I’m a Brand
                <ArrowRightIcon />
              </Button>
              <Button nativeButton={false} variant="outline" size="lg" render={<Link href="/signup?type=creator" />}>
                I’m a Creator
              </Button>
              <Button nativeButton={false} variant="outline" size="lg" render={<Link href="/#strategy" />}>
                See a sample plan
              </Button>
            </div>
            <p className="mt-5 text-xs text-subtle">
              100 free credits · no card · demo creator data labelled throughout
            </p>
          </div>

          {/* Illustrative strategy card. Labelled so it is never read as live data. */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-lg">
            <div className="flex items-baseline justify-between gap-3">
              <Eyebrow>Strategy preview</Eyebrow>
              <span className="text-[0.6875rem] text-subtle">Illustrative</span>
            </div>
            <p className="mt-3 font-display text-2xl font-semibold tracking-[-0.025em]">Serum launch, India</p>
            <dl className="mt-5 grid grid-cols-3 gap-px overflow-hidden rounded-lg bg-border">
              {[
                ["Budget", "₹8L"],
                ["Creators", "9"],
                ["First post", "Day 7"],
              ].map(([label, value]) => (
                <div key={label} className="bg-surface-sunken px-3 py-3">
                  <dt className="eyebrow">{label}</dt>
                  <dd className="metric mt-1 text-lg">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6">
              <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
                <div className="w-[55%] rounded-l-full bg-chart-1" />
                <div className="w-[45%] rounded-r-full bg-chart-2" />
              </div>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
                <span className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-chart-1" aria-hidden />
                  5 micro
                </span>
                <span className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-chart-2" aria-hidden />
                  4 mid-tier
                </span>
              </div>
            </div>
            <ol className="mt-6 grid grid-cols-1 gap-2.5 border-t border-border pt-5">
              {["Approve the shortlist", "Brief in two days", "First videos on day 7"].map((item, index) => (
                <li key={item} className="flex gap-3 text-[0.8125rem]">
                  <span className="num text-subtle">0{index + 1}</span>
                  {item}
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* How ----------------------------------------------------------- */}
        <section id="how" className="border-y border-border bg-card">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
            <Eyebrow>How it works</Eyebrow>
            <h2 className="mt-3 max-w-2xl text-[2rem] leading-tight sm:text-[2.5rem]">
              Four steps from product to shortlist.
            </h2>
            <div className="mt-12 grid grid-cols-1 gap-10 md:grid-cols-4 md:gap-8">
              {STEPS.map(([index, title, body]) => (
                <article key={index} className="border-t border-border pt-5">
                  <p className="num text-xs font-semibold text-coral">{index}</p>
                  <h3 className="mt-3 text-lg leading-snug">{title}</h3>
                  <p className="mt-2 text-[0.8125rem] leading-6 text-muted-foreground">{body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Strategy ------------------------------------------------------ */}
        <section
          id="strategy"
          className="mx-auto grid grid-cols-1 max-w-6xl gap-12 px-5 py-20 sm:px-8 md:grid-cols-2 md:gap-20"
        >
          <div>
            <Eyebrow>The strategy</Eyebrow>
            <h2 className="mt-3 text-[2rem] leading-tight sm:text-[2.75rem]">
              A strategist, not a search box.
            </h2>
            <p className="mt-5 text-base leading-7 text-muted-foreground">
              The plan covers creator tiers, content, posting waves, a budget split, and the KPIs that match
              the objective. It also says why. If your creator count fights the budget, the plan says that
              too, instead of pretending the number works.
            </p>
          </div>
          <ul className="grid grid-cols-1 content-start gap-0">
            {STRATEGY_POINTS.map((item) => (
              <li key={item} className="flex items-center gap-3 border-b border-border py-4 last:border-b-0">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-coral-soft">
                  <CheckIcon className="size-3 text-coral-ink" />
                </span>
                <span className="text-sm">{item}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Creators ------------------------------------------------------ */}
        <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
          <Eyebrow>Creator recommendations</Eyebrow>
          <h2 className="mt-3 text-[2rem] leading-tight sm:text-[2.5rem]">Creators come after the plan.</h2>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
            Recommendations carry a fit score and a reason: audience, niche, content, geography. You can
            filter the database — country, niche, followers, engagement — without spending a credit.
          </p>
          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              ["Demo Creator", "Beauty · Mumbai", "86K", "4.2%", 84],
              ["Demo Creator", "Fitness · Delhi", "156K", "3.3%", 79],
              ["Demo Creator", "Food · Kolkata", "58K", "4.9%", 88],
            ].map(([name, meta, followers, er, fit], index) => (
              <article key={String(meta)} className="rounded-xl border border-border bg-card p-5">
                <div className="flex items-start gap-3">
                  <CreatorAvatar name={`Sample ${index + 1}`} className="size-11 text-sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{name}</p>
                    <p className="text-[0.8125rem] text-muted-foreground">{meta}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="metric text-xl">{fit}</p>
                    <p className="eyebrow">Fit</p>
                  </div>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-border">
                  <div className="bg-surface-sunken px-3 py-2.5">
                    <dt className="eyebrow">Followers</dt>
                    <dd className="num mt-1 text-sm font-semibold">{followers}</dd>
                  </div>
                  <div className="bg-surface-sunken px-3 py-2.5">
                    <dt className="eyebrow">Engagement</dt>
                    <dd className="num mt-1 text-sm font-semibold">{er}</dd>
                  </div>
                </dl>
                <p className="mt-4 text-xs leading-6 text-muted-foreground">
                  Example card. Real recommendations explain the match in a sentence, and demo profiles are
                  labelled.
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Seven days ---------------------------------------------------- */}
        <section className="bg-primary text-primary-foreground">
          <div className="mx-auto grid grid-cols-1 max-w-6xl gap-12 px-5 py-20 sm:px-8 md:grid-cols-[0.85fr_1.15fr] md:gap-20">
            <div>
              <Eyebrow className="text-primary-foreground/55">The 7-day target</Eyebrow>
              <h2 className="mt-3 text-[2rem] leading-tight text-primary-foreground sm:text-[2.75rem]">
                From shortlist approval to the first video.
              </h2>
              <p className="mt-6 text-[0.8125rem] leading-6 text-primary-foreground/65">
                Target: first campaign video live within 7 days of creator shortlist approval, subject to
                brand and creator dependencies.
              </p>
            </div>
            <ol className="grid grid-cols-1">
              {TIMELINE.map(([day, label]) => (
                <li
                  key={label}
                  className="grid grid-cols-[5rem_minmax(0,1fr)] items-baseline gap-4 border-b border-white/12 py-3.5 last:border-b-0"
                >
                  <span className="num text-xs text-primary-foreground/55">{day}</span>
                  <span className="text-sm">{label}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Modes --------------------------------------------------------- */}
        <section id="modes" className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <Eyebrow>Two ways to run it</Eyebrow>
          <h2 className="mt-3 text-[2rem] leading-tight sm:text-[2.5rem]">You drive, or we do.</h2>
          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
            <article className="rounded-xl border border-border bg-card p-6">
              <h3 className="text-xl">Self-serve</h3>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">
                You choose the creators, you handle the conversation, and you manage the posts. {APP_NAME}{" "}
                holds the strategy and the workflow.
              </p>
            </article>
            <article className="rounded-xl border border-border bg-card p-6">
              <h3 className="text-xl">Managed</h3>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">
                Need an expert to handle it? Ask an influencer marketing specialist. You send the brief. The
                team picks it up. There is no payment step in this version.
              </p>
            </article>
          </div>
        </section>

        {/* Credits ------------------------------------------------------- */}
        <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
          <div className="rounded-2xl border border-border bg-card p-8 md:p-10">
            <Eyebrow>Credits</Eyebrow>
            <h2 className="mt-3 text-[2rem] leading-tight sm:text-[2.5rem]">100 credits. Ten creators.</h2>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">
              Every account starts with 100 credits, resetting every 30 days. One activation is 10 credits.
              Search, profiles, and strategy do not spend them. Unused credits expire. Paid plans can change
              the allowance later. Billing is not switched on.
            </p>
          </div>
        </section>

        {/* FAQ ----------------------------------------------------------- */}
        <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
          <Eyebrow>Questions</Eyebrow>
          <h2 className="mt-3 text-[2rem] leading-tight sm:text-[2.5rem]">The honest answers.</h2>
          <div className="mt-10 grid grid-cols-1 gap-0">
            {FAQ.map(([question, answer]) => (
              <article key={question} className="border-t border-border py-6 last:border-b">
                <h3 className="text-lg leading-snug">{question}</h3>
                <p className="mt-2.5 max-w-3xl text-sm leading-7 text-muted-foreground">{answer}</p>
              </article>
            ))}
          </div>
        </section>

        {/* CTA ----------------------------------------------------------- */}
        <section className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
          <div className="rounded-2xl bg-primary px-8 py-14 text-primary-foreground md:px-12 md:py-16">
            <h2 className="max-w-xl text-[2rem] leading-tight sm:text-[2.75rem]">
              Bring the product. Leave with a plan and a shortlist.
            </h2>
            <Button nativeButton={false} variant="brand" size="lg" className="mt-8" render={<Link href="/signup" />}>
              Create a free account
              <ArrowRightIcon />
            </Button>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
