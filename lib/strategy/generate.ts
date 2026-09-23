import {
  ADJACENT_NICHES,
  PLANNING_INR_PER_USD,
  TIER_FOLLOWERS,
  TIER_LABEL,
  goalLabel,
} from "@/lib/domain/constants"
import type {
  Audience,
  CampaignStrategy,
  CreatorTier,
  StrategyInput,
  StrategyTier,
} from "@/lib/domain/types"
import { formatMoney } from "@/lib/format"

const DEMAND_GOALS = new Set([
  "traffic",
  "leads",
  "app_installs",
  "sales",
  "conversions",
  "affiliate",
])
const CONTENT_GOALS = new Set(["ugc", "reviews", "social_proof"])
const LAUNCH_GOALS = new Set(["product_launch", "event", "pr_buzz"])

function budgetUsd(amount: number, currency: StrategyInput["currency"]) {
  return currency === "INR" ? amount / PLANNING_INR_PER_USD : amount
}

function band(usd: number) {
  if (usd < 2_000) return "small"
  if (usd < 7_500) return "modest"
  if (usd < 20_000) return "solid"
  if (usd < 60_000) return "scaled"
  return "large"
}

function baseCount(size: string, goal: string) {
  const table: Record<string, number> = {
    small: 5,
    modest: 8,
    solid: 11,
    scaled: 15,
    large: 20,
  }
  let count = table[size] ?? 8
  if (CONTENT_GOALS.has(goal)) count += size === "small" ? 2 : 4
  if (LAUNCH_GOALS.has(goal) && size !== "small") count -= 1
  if (goal === "retention" || goal === "community") count = Math.max(4, count - 2)
  return count
}

function weightsFor(goal: string, size: string, secondary: string[]): Record<CreatorTier, number> {
  const contentHeavy = CONTENT_GOALS.has(goal) || secondary.includes("ugc") || secondary.includes("reviews")
  const demand = DEMAND_GOALS.has(goal) || secondary.includes("affiliate") || secondary.includes("sales")
  const awareness = goal === "brand_awareness" || goal === "reach" || goal === "pr_buzz"
  const launch = LAUNCH_GOALS.has(goal)

  let nano = 0
  let micro = 0.55
  let mid = 0.35
  let macro = 0.1
  let mega = 0

  if (size === "small") {
    micro = 0.85
    mid = 0.15
    macro = 0
    if (contentHeavy) {
      nano = 0.2
      micro = 0.8
      mid = 0
    }
  } else if (size === "modest") {
    if (demand) {
      micro = 0.7
      mid = 0.3
      macro = 0
    } else if (awareness || launch) {
      micro = 0.55
      mid = 0.45
      macro = 0
    } else if (contentHeavy) {
      nano = 0.15
      micro = 0.7
      mid = 0.15
      macro = 0
    }
  } else if (size === "solid") {
    if (demand) {
      micro = 0.5
      mid = 0.4
      macro = 0.1
    } else if (awareness) {
      micro = 0.35
      mid = 0.4
      macro = 0.25
    } else if (launch) {
      micro = 0.4
      mid = 0.45
      macro = 0.15
    } else if (contentHeavy) {
      micro = 0.65
      mid = 0.3
      macro = 0.05
    }
  } else {
    if (demand) {
      micro = 0.4
      mid = 0.4
      macro = 0.2
    } else if (awareness || launch) {
      micro = 0.3
      mid = 0.35
      macro = 0.25
      mega = size === "large" ? 0.1 : 0
    } else if (contentHeavy) {
      micro = 0.55
      mid = 0.35
      macro = 0.1
    } else {
      micro = 0.4
      mid = 0.4
      macro = 0.2
    }
  }

  if (goal === "community" || goal === "retention") {
    mega = 0
    macro = Math.min(macro, 0.1)
    micro = Math.max(micro, 0.6)
  }

  const total = nano + micro + mid + macro + mega
  return {
    nano: nano / total,
    micro: micro / total,
    mid: mid / total,
    macro: macro / total,
    mega: mega / total,
  }
}

function distribute(count: number, weights: Record<CreatorTier, number>): Record<CreatorTier, number> {
  const tiers: CreatorTier[] = ["nano", "micro", "mid", "macro", "mega"]
  const raw = tiers.map((tier) => ({ tier, exact: weights[tier] * count }))
  const counts = Object.fromEntries(tiers.map((tier) => [tier, 0])) as Record<CreatorTier, number>
  let used = 0
  for (const row of raw) {
    const whole = Math.floor(row.exact)
    counts[row.tier] = whole
    used += whole
  }
  const remainder = count - used
  const ranked = [...raw].sort((a, b) => b.exact - Math.floor(b.exact) - (a.exact - Math.floor(a.exact)))
  for (let i = 0; i < remainder; i++) {
    const tier = ranked[i % ranked.length]?.tier
    if (tier && weights[tier] > 0) counts[tier] += 1
    else {
      const fallback = tiers.find((item) => weights[item] > 0) ?? "micro"
      counts[fallback] += 1
    }
  }
  // Drop tiers that received a creator only because of rounding when weight is ~0
  for (const tier of tiers) {
    if (weights[tier] === 0) {
      const stray = counts[tier]
      counts[tier] = 0
      if (stray) counts.micro += stray
    }
  }
  const sum = tiers.reduce((total, tier) => total + counts[tier], 0)
  if (sum !== count) counts.micro += count - sum
  return counts
}

function audienceSentence(audience: Audience) {
  const bits = [
    audience.gender && audience.gender !== "No preference" ? audience.gender.toLowerCase() : null,
    audience.ageRanges.length ? `aged ${audience.ageRanges.join(", ")}` : null,
    audience.audienceType.length ? audience.audienceType.join(", ").toLowerCase() : null,
    audience.language ? `${audience.language}-speaking` : null,
    audience.city ? `in ${audience.city}` : null,
    audience.country ? audience.country : null,
  ].filter(Boolean)
  const who = bits.length ? bits.join(", ") : "the audience you described"
  const model = audience.businessModel ? ` ${audience.businessModel}` : ""
  const interests = audience.interests.length ? ` Interests to reflect: ${audience.interests.join(", ")}.` : ""
  const notes = audience.notes ? ` ${audience.notes}` : ""
  return `${who}${model}.${interests}${notes}`.replace(/\s+/g, " ").trim()
}

function platformMix(country: string, goal: string) {
  const demand = DEMAND_GOALS.has(goal)
  if (country === "India") {
    return [
      { platform: "Instagram", percent: demand ? 50 : 55, role: "Reels for reach, Stories for reminders and links" },
      { platform: "YouTube", percent: demand ? 30 : 35, role: "Shorts plus a few longer reviews where the product needs explanation" },
      { platform: "TikTok", percent: demand ? 20 : 10, role: "Only where the creator's audience is actually there" },
    ]
  }
  if (["United States", "United Kingdom", "Canada", "Australia"].includes(country)) {
    return [
      { platform: "TikTok", percent: demand ? 35 : 40, role: "Native short video, posted to the creator's own audience" },
      { platform: "Instagram", percent: 40, role: "Reels and Stories, including a saved proof point" },
      { platform: "YouTube", percent: demand ? 25 : 20, role: "Shorts, with one longer integration if the product is considered" },
    ]
  }
  if (country === "Indonesia" || country === "Singapore") {
    return [
      { platform: "TikTok", percent: 45, role: "Primary short-form surface" },
      { platform: "Instagram", percent: 40, role: "Reels for saves and profile visits" },
      { platform: "YouTube", percent: 15, role: "Shorts as a secondary cut" },
    ]
  }
  return [
    { platform: "Instagram", percent: 45, role: "Default short-form home for the brief" },
    { platform: "TikTok", percent: 30, role: "Test bed for hooks" },
    { platform: "YouTube", percent: 25, role: "Shorts and selective longer reviews" },
  ]
}

function contentFor(goal: string, product: string, category: string) {
  const name = product || "the product"
  const subject = category || "the category"
  if (CONTENT_GOALS.has(goal)) {
    return {
      contentType: "Usable creator footage, shot as if the creator already uses the product",
      duration: "15–25 seconds for the master cut. Ask for a clean 10-second alternate with no talking if you need paid reuse.",
      posts: "1 short video and 2 stories, or 3 raw clips if the asset matters more than the feed post",
      integration: "Product in hand by the third second. No cold open logo card.",
      organic: "Mostly organic. The content should survive without a media spend behind it.",
      direction: `Film ${name} in the creator's real setting. Avoid studio lighting that makes ${subject} look like an ad the audience will skip.`,
      cta: "Soft. 'This is the one I kept' outperforms 'link in bio' when the goal is assets and proof.",
    }
  }
  if (DEMAND_GOALS.has(goal)) {
    return {
      contentType: "Direct-response short video with one offer and one action",
      duration: "20–35 seconds. Long enough to show the product working, short enough to repeat the action.",
      posts: "1 primary video, 1 story sequence with the link sticker, and a pinned comment",
      integration: "Problem, product, proof, action. The offer appears before the final three seconds, not only at the end.",
      organic: "Organic posting first. Hold paid amplification until a hook shows a hold rate worth spending against.",
      direction: `Lead with the specific job ${name} does in ${subject}. Do not open with a brand manifesto.`,
      cta: goal === "app_installs" ? "Store link, with the first screen of the app shown on camera." : "One link, one code if you have one, and a reason to use it this week.",
    }
  }
  if (LAUNCH_GOALS.has(goal)) {
    return {
      contentType: "Launch film: a clear before/after or unboxing that can run as a set",
      duration: "20–40 seconds, with a 15-second cut for the second wave",
      posts: "1 launch video and 3 stories across the launch window",
      integration: "The product is the subject, not a prop at the end of a vlog.",
      organic: "Organic cluster around the date, then amplify only the edits people actually finish.",
      direction: `Everyone should show the same product truth in their own voice. Agree one line about ${name} and let the settings differ.`,
      cta: "Name the date and where to get it. Avoid three different offers in one launch.",
    }
  }
  return {
    contentType: "Familiar, repeatable short video that teaches the audience what you stand for",
    duration: "20–30 seconds on social. 45–60 seconds only if the creator's usual format is already that long.",
    posts: "1 short video and 2 stories",
    integration: "Show the product inside a routine the creator already posts. A bolted-on segment will read as an ad.",
    organic: "Organic. Awareness that needs media spend to be seen is the wrong creator, not a media problem.",
    direction: `Pick one memory about ${name}. A single repeated visual is more useful than a tour of every feature.`,
    cta: "Follow or save. Ask for a click only in the secondary goals, not in the hero video.",
  }
}

function hooksFor(input: StrategyInput, contentCta: string) {
  const product = input.brand.product || input.brand.brandName || "the product"
  const audience = input.audience.ageRanges[0] ? `people ${input.audience.ageRanges[0]}` : "the viewer"
  const category = input.brand.category || "this category"
  const hooks = [
    `Start on ${product} already in use. ${audience} should know what they are looking at before a word is spoken.`,
    `Name one frustration in ${category} that this audience already says out loud, then show the fix.`,
    `Use the creator's usual first line. If they normally start mid-action, do not give them a scripted intro.`,
  ]
  if (DEMAND_GOALS.has(input.primaryGoal)) {
    hooks.push(`Say the action once, early: ${contentCta}`)
  } else if (input.primaryGoal === "reviews" || input.secondaryGoals.includes("reviews")) {
    hooks.push(`Include one drawback or limit. A review with no friction does not sound like a review.`)
  } else {
    hooks.push(`End on the product in the creator's space, not on a title card.`)
  }
  return hooks.slice(0, 4)
}

function kpisFor(goal: string, secondary: string[]) {
  const groups: { name: string; why: string; group: string }[] = []
  const add = (name: string, why: string, group: string) => groups.push({ name, why, group })
  if (["brand_awareness", "reach", "pr_buzz", "product_launch", "event", "engagement", "community"].includes(goal)) {
    add("Reach", "How many unique people actually saw the creator, not the follower count you bought.", "Attention")
    add("Video views", "The only awareness number that confirms the video was delivered.", "Attention")
    add("View-through rate", "Separates a scroll-stop from a view that finished.", "Attention")
    add("Engagement rate", "Comments and saves tell you whether the audience recognised itself.", "Attention")
  }
  if (DEMAND_GOALS.has(goal) || secondary.some((item) => DEMAND_GOALS.has(item))) {
    add("Click-through rate", "Whether the content created a next step.", "Demand")
    add("Cost per click", "A planning check on whether the fee made the visit expensive.", "Demand")
    add("Conversions", "The action you named, tracked on your side.", "Demand")
    add("Cost per acquisition", "Fee divided by the conversions you can actually attribute.", "Demand")
    add("Revenue and ROAS", "Only if you can tie orders to a code or link. Do not infer revenue from views.", "Demand")
  }
  if (CONTENT_GOALS.has(goal) || secondary.some((item) => CONTENT_GOALS.has(item))) {
    add("Usable assets", "Cuts you would actually run again, not every file delivered.", "Content")
    add("Cost per usable asset", "Fee divided by assets that pass your quality bar.", "Content")
    add("Content quality", "A simple pass/fail against the brief: lighting, claim accuracy, brand safety.", "Content")
  }
  if (goal === "retention" || secondary.includes("retention")) {
    add("Repeat site visits", "Whether the content brought known customers back.", "Loyalty")
    add("Returning purchasers", "Only with your own commerce data.", "Loyalty")
  }
  if (!groups.length) {
    add("Video views", "A baseline for whether the posts were seen.", "Attention")
    add("Engagement rate", "A baseline for whether the audience responded.", "Attention")
  }
  return groups
}

function rateNote(input: StrategyInput, tiers: CreatorTier[]) {
  const rows = input.catalogRates.filter(
    (row) =>
      tiers.includes(row.tier) &&
      row.country === input.audience.country &&
      row.currency === input.currency &&
      row.min > 0 &&
      row.max >= row.min
  )
  if (rows.length < 3) {
    return "There are not enough recorded rate ranges in this market and tier to quote a number. The split below is a planning share of your budget, not a fee card."
  }
  const min = Math.min(...rows.map((row) => row.min))
  const max = Math.max(...rows.map((row) => row.max))
  return `Creator records in ${input.audience.country} for the recommended tiers list planning ranges from ${formatMoney(min, input.currency)} to ${formatMoney(max, input.currency)}. Those figures live on the creator records. They are not offers, and this plan does not turn them into a quote.`
}

function whyTier(tier: CreatorTier, goal: string) {
  if (tier === "nano" || tier === "micro") {
    if (CONTENT_GOALS.has(goal)) return "Lower follower counts usually mean more natural footage and a lower cost per usable asset."
    if (DEMAND_GOALS.has(goal)) return "Smaller, sharper audiences tend to convert more honestly than a broad celebrity mention."
    return "This tier carries the repetition. People need to see the product more than once."
  }
  if (tier === "mid") return "Mid-tier creators can demonstrate the product properly without spending the whole budget on one name."
  if (tier === "macro") return "A small number of macro creators give the launch or the reach goal a visible centre."
  return "One very large creator is a spike. Use them only when the budget can still fund the creators around them."
}

export function generateStrategy(input: StrategyInput, now = new Date()): CampaignStrategy {
  const usd = budgetUsd(input.budget, input.currency)
  const size = band(usd)
  const goal = input.primaryGoal || "brand_awareness"
  const goalName = goalLabel(goal)
  const recommended = baseCount(size, goal)
  let adopted = recommended
  let countDecision = `No creator count was set, so the plan uses ${recommended}. That number comes from the budget and the objective, not from a fixed package.`

  if (input.creatorCountMode === "specified" && input.requestedCreatorCount) {
    const requested = input.requestedCreatorCount
    const ratio = requested / recommended
    if (ratio > 1.75) {
      adopted = Math.max(3, Math.round(recommended * 1.15))
      countDecision = `You asked for ${requested} creators. Spread across this budget, that roster would leave too little time and money to brief each person properly. The plan uses ${adopted} instead. ${requested} stays on the brief as a preference, not as a target the budget can support.`
    } else if (ratio < 0.5) {
      adopted = requested
      countDecision = `You asked for ${requested} creators, which is tighter than the ${recommended} this budget could carry. The constraint is honoured: spend is concentrated on fewer creators rather than ignored.`
    } else {
      adopted = requested
      countDecision = `You asked for ${requested} creators. That sits close to the ${recommended} this budget and objective would have suggested, so your number is the constraint.`
    }
  }

  const weights = weightsFor(goal, size, input.secondaryGoals)
  const counts = distribute(adopted, weights)
  const tiers: StrategyTier[] = (Object.keys(counts) as CreatorTier[])
    .filter((tier) => counts[tier] > 0)
    .map((tier) => ({
      tier,
      label: TIER_LABEL[tier],
      count: counts[tier],
      followerRange: TIER_FOLLOWERS[tier],
      percent: Math.round((counts[tier] / adopted) * 100),
      why: whyTier(tier, goal),
    }))

  const category = input.brand.category || input.audience.interests[0] || "Lifestyle"
  const adjacent = ADJACENT_NICHES[category] ?? ["Lifestyle"]
  const nicheMix = [
    {
      niche: category,
      percent: 70,
      role: "Creators who already talk about this category, so the product does not need a lecture.",
    },
    {
      niche: adjacent[0] ?? "Lifestyle",
      percent: 30,
      role: "A smaller adjacent set so the content does not all look like the same shelf.",
    },
  ]

  const platforms = platformMix(input.audience.country || "the market", goal)
  const content = contentFor(goal, input.brand.product, category)
  const market = [input.audience.city, input.audience.country].filter(Boolean).join(", ") || "Market not specified"
  const secondary = input.secondaryGoals.map(goalLabel)
  const product = input.brand.product || input.brand.brandName || "the product"
  const audience = audienceSentence(input.audience)

  const creatorTypes = CONTENT_GOALS.has(goal)
    ? ["Reviewers who film in their own home", "Niche specialists, not general entertainers"]
    : DEMAND_GOALS.has(goal)
      ? ["Creators with a clear point of view in the category", "People whose audience asks them what to buy"]
      : ["Familiar faces inside the category", "A few adjacent storytellers for reach without losing context"]

  const geo = [
    input.audience.country
      ? `Cast creators based in ${input.audience.country} whose own audience is concentrated there.`
      : "Country was not set, so geographic fit cannot be judged tightly.",
    input.audience.city
      ? `Aim for at least a third of the roster in or visibly familiar with ${input.audience.city}.`
      : "No city was set, so do not over-fit to one metro.",
  ]

  const mustHaves = [
    `Audience overlap with ${audience}`,
    `Regular ${platforms[0]?.platform ?? "short-form"} video, not a dormant account`,
    `Content that already sits near ${category}`,
  ]
  if (input.audience.language) mustHaves.push(`Comfortable creating in ${input.audience.language}`)

  const avoid = [
    "Follower count with no evidence of views",
    "Creators who would need the entire budget for a single post",
    "Scripts that make every video sound like the same advertisement",
  ]
  if (input.audience.businessModel === "B2B") {
    avoid.push("Pure entertainment accounts with no professional audience")
  }

  const feeWeight: Record<CreatorTier, number> = { nano: 1, micro: 2, mid: 5, macro: 12, mega: 22 }
  const weighted = tiers.reduce((sum, tier) => sum + tier.count * feeWeight[tier.tier], 0)
  const feePool = DEMAND_GOALS.has(goal) ? 78 : 82
  const usage = DEMAND_GOALS.has(goal) ? 14 : 8
  const contingency = 100 - feePool - usage
  const allocations = tiers.map((tier) => ({
    label: `${tier.label} creator fees`,
    percent: Math.round((feePool * tier.count * feeWeight[tier.tier]) / weighted),
    detail: tier.why,
  }))
  const drift = feePool - allocations.reduce((sum, row) => sum + row.percent, 0)
  if (allocations[0]) allocations[0].percent += drift
  allocations.push({
    label: "Usage and whitelisting buffer",
    percent: usage,
    detail: "Held back so a post that works can be reused. Not a media-buy recommendation.",
  })
  allocations.push({
    label: "Contingency",
    percent: contingency,
    detail: "Covers a creator who drops out or a reshoot. It is not a management fee.",
  })

  const firstPost = input.timing.desiredFirstPost || input.timing.launchDate || input.timing.startDate
  let risk: string | null = null
  if (firstPost) {
    const target = new Date(firstPost)
    const days = Math.ceil((target.getTime() - now.getTime()) / 86_400_000)
    if (!Number.isNaN(target.getTime()) && days < 7) {
      risk = `The desired first post is ${days < 0 ? "already past" : `only ${days} day${days === 1 ? "" : "s"} away`}. A seven-day path starts when the shortlist is approved, and it still depends on creator replies and your approval speed. This date is tight.`
    }
  }

  const launch = input.timing.launchDate
  const duration = input.timing.durationWeeks || 4
  const waveShare = Math.max(2, Math.round(adopted * (LAUNCH_GOALS.has(goal) ? 0.6 : 0.45)))

  const rationale = [
    `${input.brand.brandName || "This brand"} is briefing ${product} for ${goalName.toLowerCase()} in ${market || "an unspecified market"}, with a budget of ${formatMoney(input.budget, input.currency)}. ${input.brand.valueProposition ? `The working proposition is: ${input.brand.valueProposition}` : "A value proposition was not provided, so the content direction stays with the product description you did give."}`,
    countDecision + " " + tiers.map((tier) => `${tier.count} ${tier.label.toLowerCase()}`).join(", ") + `. ${nicheMix[0]?.niche} carries most of the roster because the audience should already care about ${category.toLowerCase()}.`,
    input.successDefinition
      ? `You described success as: ${input.successDefinition} The KPIs below are the ones that can confirm that, and they require your own tracking where money is involved. This plan does not promise a return.`
      : `Success was not defined in a sentence, so the plan measures the primary objective directly and leaves revenue claims out until you have tracking. Nothing here is a guaranteed result.`,
  ]

  const secondaryLine = secondary.length ? secondary.join(", ") : "None selected"

  return {
    generatedAt: now.toISOString(),
    provider: "mock",
    fellBackToMock: false,
    campaignSummary: {
      primaryObjective: goalName,
      secondaryObjectives: secondary,
      targetAudience: audience,
      market,
      budgetLabel: formatMoney(input.budget, input.currency),
      recommendedCreatorCount: adopted,
      requestedCreatorCount: input.creatorCountMode === "specified" ? input.requestedCreatorCount : null,
      countDecision,
    },
    recommendedCreatorMix: {
      tiers,
      nicheMix,
      creatorTypes,
      audienceCharacteristics: [
        audience,
        input.audience.businessModel ? `Commercial context: ${input.audience.businessModel}.` : "Business model was not set.",
        input.audience.interests.length
          ? `On-camera topics should touch ${input.audience.interests.join(", ")}.`
          : "Specific interests were not set, so niche is taken from the brand category.",
      ],
      geographicCharacteristics: geo,
      platformMix: platforms,
      whyThisMix: `A ${size} budget pointed at ${goalName.toLowerCase()} should not be spent on a single large name, and it should not be diluted across dozens of creators who cannot be briefed. ${tiers.map((tier) => `${tier.label} creators (${tier.followerRange}) are in the plan because ${tier.why.charAt(0).toLowerCase()}${tier.why.slice(1)}`).join(" ")}`,
    },
    creatorProfile: {
      summary: `Look for ${creatorTypes[0]?.toLowerCase()} in ${category.toLowerCase()}, posting on ${platforms.map((item) => item.platform).join(" and ")}, with an audience that matches ${market}.`,
      mustHaves,
      avoid,
    },
    contentStrategy: {
      contentType: content.contentType,
      formats: platforms.map((item) => ({
        name: item.platform,
        detail: item.role,
      })),
      videoDuration: content.duration,
      postsPerCreator: content.posts,
      totalAssets: `About ${adopted} primary videos plus stories, across ${duration} weeks. Secondary objectives (${secondaryLine}) should be covered inside those posts, not as a second campaign.`,
      creativeDirection: content.direction,
      hooks: hooksFor(input, content.cta),
      cta: content.cta,
      integrationStyle: content.integration,
      organicVsDirect: content.organic,
    },
    postingStrategy: {
      launchTiming: launch
        ? `The product date on the brief is ${launch}. Put the first wave within two days of that date, not weeks earlier while the product is still unavailable.`
        : firstPost
          ? `Use ${firstPost} as the first-post target if creators are already confirmed. Otherwise the clock starts at shortlist approval.`
          : "No first-post date was set. Plan the first video for day 7 after the shortlist is approved.",
      cadence: LAUNCH_GOALS.has(goal)
        ? "Cluster posts across three days so the launch feels like a moment, then stop adding new voices until you have watched the first cuts."
        : `Stagger roughly two posts a day so ${duration} weeks of activity do not land as one noisy morning.`,
      staggering: "Do not give every creator the same publish minute. Overlap makes comments look coordinated and hides which hook worked.",
      firstWave: `${waveShare} creators publish first. They test the hook and the product claim.`,
      secondWave: LAUNCH_GOALS.has(goal)
        ? "The remaining creators post within 72 hours, using the cut that held attention."
        : "The remaining creators post five to seven days later, after you have seen which opening actually kept people.",
      optimizationPeriod: "Five days after the first wave is the optimisation window: keep, recut, or drop the hook. Do not add creators during it.",
      postFirst: `The clearest demonstration of ${product}. Save the most conceptual edit for later, if at all.`,
      testPlan: "Change one variable in wave one: the opening line. Keep the product, the offer, and the on-screen text the same so you know what moved.",
    },
    campaignTimeline: {
      targetStatement:
        "Target: first campaign video live within 7 days of creator shortlist approval, subject to brand and creator dependencies.",
      riskNote: risk,
      firstPostTarget: firstPost || "Seven days after shortlist approval",
      phases: [
        { day: "Day 0", title: "Shortlist approved", detail: "You confirm who you will work with. Credits are used at activation, before outreach." },
        { day: "Day 0–1", title: "Outreach", detail: "Creators receive the brief, dates, and usage terms. Silence is not a yes." },
        { day: "Day 1–2", title: "Negotiation and confirmation", detail: "Fee, usage, and posting date are agreed. Drop anyone who cannot hit the window." },
        { day: "Day 2–3", title: "Briefing", detail: "One page: product truth, claims they must not make, hook options, and the CTA." },
        { day: "Day 3–5", title: "Content creation", detail: "Creators film. This is the step most likely to slip if the product has not reached them." },
        { day: "Day 5–6", title: "Approval", detail: "One round of notes. A second round puts day 7 at risk." },
        { day: "Day 6–7", title: "First post", detail: "Wave one goes live. Wave two waits for what you learn." },
      ],
    },
    budgetStrategy: {
      summary: `${formatMoney(input.budget, input.currency)} is split by role. Creator fees take the majority. A buffer stays back for usage and for a creator who falls out. Exact fees are negotiated from each creator's recorded range, not from this chart.`,
      allocations,
      databaseRateNote: rateNote(input, tiers.map((tier) => tier.tier)),
      planningFxNote:
        input.currency === "INR"
          ? `Mix sizing used a planning rate of 1 USD ≈ ${PLANNING_INR_PER_USD} INR so budgets can be compared. It is not a live exchange rate and it is not used to price creators.`
          : null,
    },
    kpis: kpisFor(goal, input.secondaryGoals),
    rationale,
  }
}

export function strategyLooksValid(value: unknown): value is CampaignStrategy {
  if (!value || typeof value !== "object") return false
  const row = value as CampaignStrategy
  return Boolean(
    row.campaignSummary?.primaryObjective &&
      row.campaignSummary.recommendedCreatorCount > 0 &&
      Array.isArray(row.recommendedCreatorMix?.tiers) &&
      row.recommendedCreatorMix.tiers.length > 0 &&
      row.contentStrategy?.contentType &&
      row.postingStrategy?.firstWave &&
      Array.isArray(row.campaignTimeline?.phases) &&
      row.campaignTimeline.phases.length > 0 &&
      Array.isArray(row.budgetStrategy?.allocations) &&
      Array.isArray(row.kpis) &&
      Array.isArray(row.rationale)
  )
}
