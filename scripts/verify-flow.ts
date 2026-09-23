import { planActivation } from "../lib/credits/logic"
import {
  activateCreators,
  createAccount,
  createCampaign,
  createManagedRequest,
  forceCreditCycle,
  generateCampaign,
  saveBrand,
  setShortlist,
  updateCampaign,
} from "../lib/db/mutations"
import { adminRequests, creditSummary, creatorDirectory } from "../lib/db/queries"
import { emptyProfile } from "../lib/brand/extract"

async function main() {
const stamp = Date.now()
const email = `brand.${stamp}@example.com`
const account = await createAccount({
  name: "Asha Menon",
  email,
  password: "correct-horse",
  companyName: "Northglass",
})
if (account.user.onboardingComplete) throw new Error("new users should onboard")

const profile = emptyProfile()
profile.brandName = "Northglass"
profile.product = "Mineral SPF serum"
profile.category = "Beauty"
profile.valueProposition = "A light SPF that sits under makeup."
profile.confidence.brandName = "provided"
profile.confidence.product = "provided"
profile.confidence.category = "provided"

await saveBrand(account.user.id, {
  websiteUrl: "",
  documentName: "",
  documentText: "",
  manualDescription: "Mineral SPF serum for women in India.",
  profile,
})

const campaign = await createCampaign(account.user.id)
await updateCampaign(account.user.id, campaign.id, {
  name: "Northglass launch",
  primaryGoal: "product_launch",
  secondaryGoals: ["ugc"],
  successDefinition: "Usable launch videos.",
  audience: {
    country: "India",
    city: "Mumbai",
    ageRanges: ["25-34"],
    gender: "Women",
    language: "English",
    interests: ["Beauty"],
    audienceType: ["Millennials"],
    businessModel: "B2C",
    notes: "",
  },
  currency: "INR",
  budget: 800000,
  creatorCountMode: "recommend",
  requestedCreatorCount: null,
  timing: {
    startDate: "2026-10-01",
    launchDate: "2026-10-10",
    durationWeeks: 4,
    importantDates: "",
    desiredFirstPost: "2026-10-08",
  },
})

const generated = await generateCampaign(account.user.id, campaign.id)
if (!generated.strategy) throw new Error("missing strategy")
if (generated.status !== "recommendations_ready" && generated.status !== "creator_sourcing") {
  throw new Error(`unexpected status ${generated.status}`)
}

const directory = await creatorDirectory(account.user.id)
const indiaBeauty = directory.creators.filter((creator) => creator.country === "India" && creator.niche === "Beauty").slice(0, 2)
if (indiaBeauty.length < 2) throw new Error("expected india beauty creators")
for (const creator of indiaBeauty) {
  await setShortlist(account.user.id, campaign.id, creator.id, true)
}
const activated = await activateCreators(account.user.id, campaign.id, indiaBeauty.map((creator) => creator.id))
if (activated.cost !== 20 || activated.balance !== 80) {
  throw new Error(`credit math ${activated.cost} ${activated.balance}`)
}

const blocked = await activateCreators(account.user.id, campaign.id, indiaBeauty.map((creator) => creator.id)).catch((error: Error) => error)
if (!(blocked instanceof Error)) throw new Error("second activation should fail")

const poor = planActivation(5, 1)
if (poor.ok) throw new Error("should block low balance")

await createManagedRequest(account.user.id, {
  campaignId: campaign.id,
  name: "Asha Menon",
  email,
  budget: 800000,
  currency: "INR",
  creatorCount: 2,
  deadline: "2026-10-20",
  requirements: "Handle outreach.",
  notes: "Need a specialist for negotiation.",
})

const requests = await adminRequests()
if (!requests.some((row) => row.request.email === email)) throw new Error("admin cannot see request")

const before = await creditSummary(account.user.id)
const spent = before.account?.balance
await forceCreditCycle(account.user.id)
const after = await creditSummary(account.user.id)
if (after.account?.balance !== 100) throw new Error(`reset balance ${after.account?.balance} from ${spent}`)
if (!after.transactions.some((row) => row.reason === "cycle_reset_expire")) throw new Error("missing expire transaction")
if (after.transactions.some((row) => row.reason === "cycle_grant" && row.amount !== 100)) throw new Error("grant mismatch")

console.log("flow checks passed", generated.status)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
