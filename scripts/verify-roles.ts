import { destinationFor, homePath, parseSignupRole, parseStoredRole } from "../lib/auth/roles"
import { brandCompleteness } from "../lib/brand/completeness"
import { creatorCompleteness } from "../lib/creators/completeness"
import { parseBrandDraft, parseCreatorDraft } from "../lib/onboarding/drafts"

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
}

assert(parseSignupRole("admin") === "brand", "signup role cannot be admin")
assert(parseSignupRole("creator") === "creator", "signup creator")
assert(parseStoredRole("creator") === "creator", "stored creator")
assert(parseStoredRole("admin") === "admin", "stored admin")

assert(homePath({ role: "admin", onboardingComplete: true }) === "/admin", "admin home")
assert(homePath({ role: "brand", onboardingComplete: false }) === "/brand/onboarding", "brand onboarding")
assert(homePath({ role: "brand", onboardingComplete: true }) === "/brand/dashboard", "brand dashboard")
assert(homePath({ role: "creator", onboardingComplete: false }) === "/creator/onboarding", "creator onboarding")
assert(homePath({ role: "creator", onboardingComplete: true }) === "/creator/dashboard", "creator dashboard")

assert(destinationFor({ role: "brand", onboardingComplete: true }, "/creator/dashboard") === "/brand/dashboard", "brand blocked from creator")
assert(destinationFor({ role: "creator", onboardingComplete: true }, "/brand/dashboard") === "/creator/dashboard", "creator blocked from brand")
assert(destinationFor({ role: "brand", onboardingComplete: true }, "/admin") === "/brand/dashboard", "brand blocked from admin")
assert(destinationFor({ role: "creator", onboardingComplete: true }, "/admin") === "/creator/dashboard", "creator blocked from admin")
assert(destinationFor({ role: "brand", onboardingComplete: false }, "/brand/dashboard") === "/brand/onboarding", "incomplete brand cannot dashboard")
assert(destinationFor({ role: "admin", onboardingComplete: true }, "/brand/dashboard") === "/admin", "admin stays on admin")

const emptyBrand = brandCompleteness({
  companyName: "",
  website: "",
  industry: "",
  companySize: "",
  country: "",
  city: "",
  description: "",
  contactName: "",
  contactRole: "",
  phone: "",
  primaryObjective: "",
  productsServices: "",
  targetAudience: "",
  campaignTypes: [],
})
assert(emptyBrand.percent === 0, "empty brand is 0")

const fullBrand = brandCompleteness({
  companyName: "Northglass",
  website: "https://northglass.test",
  industry: "Beauty",
  companySize: "11–50",
  country: "India",
  city: "Mumbai",
  description: "SPF serum",
  contactName: "Asha",
  contactRole: "CMO",
  phone: "000",
  primaryObjective: "Awareness",
  productsServices: "Serum",
  targetAudience: "Women 25-34",
  campaignTypes: ["Influencer Marketing"],
})
assert(fullBrand.percent === 100, "full brand is 100")

const creator = creatorCompleteness(
  {
    creator: {
      name: "Asha",
      bio: "Makeup",
      gender: null,
      country: "India",
      state: "MH",
      city: "Mumbai",
      languages: ["English"],
      primaryCategory: "Beauty",
      secondaryCategories: [],
      contentTypes: ["Reels"],
      niche: "SPF",
      creatorType: "UGC creator",
    },
    contact: { email: "a@test.com", phone: null, dateOfBirth: null },
    platforms: [{ followers: null, subscribers: null, engagementRate: null, averageViews: null }],
    audience: null,
    rates: null,
    availability: null,
    internal: { source: "import", relationship_owner: "ops" },
  },
  { includeInternal: false }
)
assert(!creator.sections.some((section) => section.id === "internal"), "creator facing omits internal")
assert(creator.percent > 0 && creator.percent < 100, "partial creator percent is real")

const brandDraft = parseBrandDraft({ companyName: "Acme", campaignTypes: ["Clipping"] })
assert(brandDraft.companyName === "Acme", "brand draft")
const creatorDraft = parseCreatorDraft({ fullName: "Ria", platforms: [{ platform: "tiktok", handle: "ria" }] })
assert(creatorDraft.platforms[0]?.platform === "tiktok", "creator draft platforms")

console.log("verify-roles: ok")
