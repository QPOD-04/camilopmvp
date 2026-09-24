import Link from "next/link"
import { SiteFooter, SiteHeader } from "@/components/marketing/frame"
import { CreatorAvatar } from "@/components/camilot/avatar"
import { APP_NAME, APP_POSITIONING, APP_PROMISE } from "@/lib/domain/constants"

const STEPS = [
  ["01", "Tell us the product", "A site, a document, or a short description. You edit the brand profile before anything is used."],
  ["02", "Set the brief", "Goal, audience, country, budget, and whether you already know the creator count."],
  ["03", "Read the strategy", "A creator mix, content direction, posting plan, timeline, and the reason behind each choice."],
  ["04", "Shortlist and start", "Activate creators with credits, then run it yourself or ask a specialist to take over."],
]

const FAQ = [
  ["Is this a creator marketplace?", "No. Camilot starts from your product and objective, writes a strategy, then recommends creators who fit that plan. It is not a directory you browse at random, and it is not a recruitment product."],
  ["Does the first video really go live in 7 days?", "The target is seven days from shortlist approval to the first video, if creators reply and you approve content in time. It is a planning target, not a guarantee."],
  ["What do credits pay for?", "Browsing, search, profiles, and the strategy are free. Activating a creator costs 10 credits. New accounts start with 100, which resets every 30 days. Unused credits expire."],
  ["Can someone else run the campaign?", "Yes. After you activate creators you can stay self-serve, or request an influencer marketing specialist. That request is a lead for the team. It is not a checkout."],
  ["Are the creators on the demo real?", "No. The seeded profiles are fictional and labelled Demo. They exist so you can test matching, credits, and the workspace."],
  ["Do you guarantee sales or reach?", "No. The plan recommends what to measure. It does not promise ROI, virality, or a result."],
]

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <section className="mx-auto grid max-w-6xl items-end gap-10 px-5 pt-8 pb-16 md:grid-cols-[1.1fr_0.9fr] md:pt-16">
          <div>
            <p className="text-sm tracking-wide text-copper uppercase">{APP_POSITIONING}</p>
            <h1 className="mt-4 max-w-xl text-5xl leading-[0.95] md:text-7xl">
              {APP_PROMISE}
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-8 text-muted-foreground">
              {APP_NAME} writes the influencer strategy, recommends creators who fit it, and plans a first video within 7 days of shortlist approval.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className="rounded-full bg-primary px-5 py-3 text-sm text-primary-foreground">Start a campaign</Link>
              <Link href="/#strategy" className="rounded-full border border-border bg-card px-5 py-3 text-sm">See a sample plan</Link>
            </div>
          </div>
          <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <p className="text-xs tracking-wide text-muted-foreground uppercase">Strategy preview</p>
            <p className="mt-3 font-heading text-3xl">Serum launch, India</p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
              <div className="rounded-xl bg-muted p-3"><p className="text-xs text-muted-foreground">Budget</p><p>₹8L</p></div>
              <div className="rounded-xl bg-muted p-3"><p className="text-xs text-muted-foreground">Creators</p><p>9</p></div>
              <div className="rounded-xl bg-muted p-3"><p className="text-xs text-muted-foreground">First post</p><p>Day 7</p></div>
            </div>
            <div className="mt-4 flex h-3 overflow-hidden rounded-full">
              <div className="w-[55%] bg-pine" />
              <div className="w-[45%] bg-copper" />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">5 micro · 4 mid-tier. Illustrative, not a live recommendation.</p>
            <ol className="mt-4 grid gap-2 text-sm">
              {["Approve the shortlist", "Brief in two days", "First videos on day 7"].map((item, index) => (
                <li key={item} className="flex gap-3"><span className="text-muted-foreground">0{index + 1}</span>{item}</li>
              ))}
            </ol>
          </div>
        </section>

        <section id="how" className="border-y border-border bg-card">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:grid-cols-4">
            {STEPS.map(([index, title, body]) => (
              <article key={index}>
                <p className="text-sm text-copper">{index}</p>
                <h2 className="mt-2 text-3xl">{title}</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="strategy" className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-2">
          <div>
            <h2 className="text-4xl md:text-5xl">A strategist, not a search box.</h2>
            <p className="mt-4 text-sm leading-7 text-muted-foreground">
              The plan covers creator tiers, content, posting waves, a budget split, and the KPIs that match the objective. It also says why. If your creator count fights the budget, the plan says that too, instead of pretending the number works.
            </p>
          </div>
          <div className="grid gap-3">
            {["Creator mix sized from the brief", "Hooks and a single CTA", "Wave one, then wave two", "KPIs for the goal you picked"].map((item) => (
              <div key={item} className="rounded-2xl border border-border bg-card px-4 py-3 text-sm">{item}</div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-16">
          <h2 className="text-4xl">Creators come after the plan.</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
            Recommendations carry a fit score and a reason: audience, niche, content, geography. You can filter the database — country, niche, followers, engagement — without spending a credit.
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              ["Demo Creator", "Beauty · Mumbai", "86K", "4.2%"],
              ["Demo Creator", "Fitness · Delhi", "156K", "3.3%"],
              ["Demo Creator", "Food · Kolkata", "58K", "4.9%"],
            ].map(([name, meta, followers, er], index) => (
              <article key={meta} className="rounded-3xl border border-border bg-card p-4">
                <div className="flex items-center gap-3">
                  <CreatorAvatar name={`Sample ${index + 1}`} className="size-11 text-sm" />
                  <div>
                    <p className="font-medium">{name}</p>
                    <p className="text-sm text-muted-foreground">{meta}</p>
                  </div>
                </div>
                <p className="mt-4 text-sm">{followers} followers · {er} engagement</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">Example card. Real recommendations explain the match in a sentence, and demo profiles are labelled.</p>
              </article>
            ))}
          </div>
        </section>

        <section className="bg-primary text-primary-foreground">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-sm text-primary-foreground/70">The 7-day target</p>
              <h2 className="mt-2 text-4xl md:text-5xl">From shortlist approval to the first video.</h2>
            </div>
            <ol className="grid gap-3">
              {["Day 0 — shortlist approved", "Day 0–1 — outreach", "Day 1–2 — negotiation", "Day 2–3 — briefing", "Day 3–5 — filming", "Day 5–6 — your approval", "Day 6–7 — first post"].map((item) => (
                <li key={item} className="border-b border-primary-foreground/15 pb-2 text-sm">{item}</li>
              ))}
            </ol>
          </div>
          <p className="mx-auto max-w-6xl px-5 pb-12 text-sm text-primary-foreground/75">
            Target: first campaign video live within 7 days of creator shortlist approval, subject to brand and creator dependencies.
          </p>
        </section>

        <section id="modes" className="mx-auto grid max-w-6xl gap-4 px-5 py-16 md:grid-cols-2">
          <article className="rounded-3xl border border-border bg-card p-6">
            <h2 className="text-4xl">Self-serve</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">You choose the creators, you handle the conversation, and you manage the posts. {APP_NAME} holds the strategy and the workflow.</p>
          </article>
          <article className="rounded-3xl border border-border bg-card p-6">
            <h2 className="text-4xl">Managed</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">Need an expert to handle it? Ask an influencer marketing specialist. You send the brief. The team picks it up. There is no payment step in this version.</p>
          </article>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-16">
          <div className="rounded-3xl border border-border bg-card p-6 md:p-8">
            <h2 className="text-4xl">100 credits. Ten creators.</h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
              Every account starts with 100 credits, resetting every 30 days. One activation is 10 credits. Search, profiles, and strategy do not spend them. Unused credits expire. Paid plans can change the allowance later. Billing is not switched on.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-16">
          <h2 className="text-4xl">Questions</h2>
          <div className="mt-6 grid gap-4">
            {FAQ.map(([question, answer]) => (
              <article key={question} className="border-t border-border pt-4">
                <h3 className="text-xl">{question}</h3>
                <p className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground">{answer}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-20">
          <div className="rounded-3xl bg-foreground px-6 py-12 text-background md:px-10">
            <h2 className="max-w-xl text-4xl md:text-5xl">Bring the product. Leave with a plan and a shortlist.</h2>
            <Link href="/signup" className="mt-6 inline-block rounded-full bg-background px-5 py-3 text-sm text-foreground">Create a free account</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
