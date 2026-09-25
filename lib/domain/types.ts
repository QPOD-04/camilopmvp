export type UserRole = "brand" | "admin" | "creator"

export type OnboardingStatus = "not_started" | "in_progress" | "completed"

export type CreatorLinkStatus = "linked" | "created" | "ambiguous" | "pending"

export type Currency = "INR" | "USD"

export type Platform = "instagram" | "youtube" | "tiktok"

export type CreatorTier = "nano" | "micro" | "mid" | "macro" | "mega"

export type CreatorStatus = "active" | "archived"

export type FieldConfidence = "provided" | "inferred" | "unavailable"

export type CampaignStatus =
  | "draft"
  | "strategy_ready"
  | "creator_sourcing"
  | "recommendations_ready"
  | "active"

export type CampaignMode = "unset" | "self_serve" | "managed"

export type CreatorRelationship = "recommended" | "shortlisted" | "activated"

export type RecommendationVisibility = "published" | "held"

export type WorkflowStatus =
  | "shortlisted"
  | "ready_to_contact"
  | "contacted"
  | "negotiating"
  | "confirmed"
  | "content_pending"
  | "content_submitted"
  | "approved"
  | "published"

export type CreditReason =
  | "signup_grant"
  | "cycle_reset_expire"
  | "cycle_grant"
  | "creator_activation"
  | "admin_adjustment"

export type ManagedStatus = "new" | "reviewing" | "contacted" | "closed"

export type BusinessModel = "B2C" | "B2B" | "Both" | ""

export interface User {
  id: string
  name: string
  email: string
  passwordHash: string
  companyName: string
  role: UserRole
  createdAt: string
  onboardingComplete: boolean
  onboardingStatus: OnboardingStatus
  onboardingStep: number
  onboardingCompletedAt: string | null
  creatorLinkStatus: CreatorLinkStatus | null
}

export interface Session {
  id: string
  userId: string
  tokenHash: string
  createdAt: string
  expiresAt: string
}

export interface PasswordReset {
  id: string
  userId: string
  tokenHash: string
  expiresAt: string
  usedAt: string | null
}

export interface BrandProfile {
  brandName: string
  product: string
  category: string
  valueProposition: string
  positioning: string
  targetCustomer: string
  geographicAvailability: string
  priceAov: string
  tone: string
  differentiators: string
  benefits: string
  competitors: string
  confidence: Record<string, FieldConfidence>
}

export interface Brand {
  id: string
  userId: string
  websiteUrl: string
  documentName: string
  documentText: string
  manualDescription: string
  profile: BrandProfile
  createdAt: string
  updatedAt: string
}

export interface Audience {
  country: string
  city: string
  ageRanges: string[]
  gender: string
  language: string
  interests: string[]
  audienceType: string[]
  businessModel: BusinessModel
  notes: string
}

export interface CampaignTiming {
  startDate: string
  launchDate: string
  durationWeeks: number
  importantDates: string
  desiredFirstPost: string
}

export interface StrategyTier {
  tier: CreatorTier
  label: string
  count: number
  followerRange: string
  percent: number
  why: string
}

export interface StrategyShare {
  label: string
  percent: number
  detail: string
}

export interface CampaignStrategy {
  generatedAt: string
  provider: "mock" | "openai" | "anthropic" | "gemini"
  fellBackToMock: boolean
  campaignSummary: {
    primaryObjective: string
    secondaryObjectives: string[]
    targetAudience: string
    market: string
    budgetLabel: string
    recommendedCreatorCount: number
    requestedCreatorCount: number | null
    countDecision: string
  }
  recommendedCreatorMix: {
    tiers: StrategyTier[]
    nicheMix: { niche: string; percent: number; role: string }[]
    creatorTypes: string[]
    audienceCharacteristics: string[]
    geographicCharacteristics: string[]
    platformMix: { platform: string; percent: number; role: string }[]
    whyThisMix: string
  }
  creatorProfile: {
    summary: string
    mustHaves: string[]
    avoid: string[]
  }
  contentStrategy: {
    contentType: string
    formats: { name: string; detail: string }[]
    videoDuration: string
    postsPerCreator: string
    totalAssets: string
    creativeDirection: string
    hooks: string[]
    cta: string
    integrationStyle: string
    organicVsDirect: string
  }
  postingStrategy: {
    launchTiming: string
    cadence: string
    staggering: string
    firstWave: string
    secondWave: string
    optimizationPeriod: string
    postFirst: string
    testPlan: string
  }
  campaignTimeline: {
    targetStatement: string
    riskNote: string | null
    phases: { day: string; title: string; detail: string }[]
    firstPostTarget: string
  }
  budgetStrategy: {
    summary: string
    allocations: StrategyShare[]
    databaseRateNote: string
    planningFxNote: string | null
  }
  kpis: { name: string; why: string; group: string }[]
  rationale: string[]
}

export interface Campaign {
  id: string
  userId: string
  brandId: string
  name: string
  status: CampaignStatus
  mode: CampaignMode
  primaryGoal: string
  secondaryGoals: string[]
  successDefinition: string
  audience: Audience
  currency: Currency
  budget: number
  creatorCountMode: "specified" | "recommend"
  requestedCreatorCount: number | null
  timing: CampaignTiming
  strategy: CampaignStrategy | null
  sourcingRequestedAt: string | null
  sourcingCompletedAt: string | null
  shortlistApprovedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface Creator {
  id: string
  name: string
  handle: string
  platform: Platform
  country: string
  city: string
  niche: string
  subNiches: string[]
  tier: CreatorTier
  languages: string[]
  contentFormats: string[]
  creatorType: string
  previousCategories: string[]
  tags: string[]
  status: CreatorStatus
  isDemo: boolean
  createdAt: string
  updatedAt: string
}

export interface CreatorMetric {
  creatorId: string
  followers: number
  averageViews: number
  engagementRate: number
  audienceAge: string
  audienceAgeMix: Record<string, number>
  audienceGender: { female: number; male: number; other: number }
  audienceGeography: { country: string; percent: number }[]
  averageVideoDurationSec: number
  estimatedRateMin: number | null
  estimatedRateMax: number | null
  rateCurrency: Currency | null
  lastVerifiedAt: string
}

export interface CreatorTag {
  creatorId: string
  tag: string
}

export interface FitScore {
  overall: number
  audienceFit: number
  nicheFit: number
  contentFit: number
  geographicFit: number
  performanceFit: number
  budgetFit: number
  tierFit: number
  reason: string
}

export interface CampaignCreator {
  id: string
  campaignId: string
  creatorId: string
  relationship: CreatorRelationship
  visibility: RecommendationVisibility
  source: "match" | "admin" | "brand"
  workflowStatus: WorkflowStatus
  fit: FitScore
  activatedAt: string | null
  creditsCharged: number
  createdAt: string
  updatedAt: string
}

export interface SavedCreator {
  id: string
  userId: string
  creatorId: string
  createdAt: string
}

export interface Plan {
  id: string
  name: string
  monthlyCredits: number
  priceMonthly: number | null
  currency: Currency | null
  billingProvider: string | null
  active: boolean
  description: string
}

export interface CreditAccount {
  id: string
  userId: string
  planId: string
  balance: number
  allowance: number
  usedThisCycle: number
  cycleStart: string
  cycleEnd: string
  updatedAt: string
}

export interface CreditTransaction {
  id: string
  userId: string
  accountId: string
  campaignId: string | null
  creatorId: string | null
  amount: number
  balanceAfter: number
  reason: CreditReason
  note: string
  createdAt: string
}

export interface ManagedRequest {
  id: string
  userId: string
  campaignId: string
  name: string
  email: string
  budget: number
  currency: Currency
  creatorCount: number
  deadline: string
  requirements: string
  notes: string
  status: ManagedStatus
  createdAt: string
  updatedAt: string
}

export interface AdminNote {
  id: string
  authorId: string
  targetType: "campaign" | "request" | "user" | "creator"
  targetId: string
  body: string
  createdAt: string
}

export interface Database {
  users: User[]
  sessions: Session[]
  passwordResets: PasswordReset[]
  brands: Brand[]
  campaigns: Campaign[]
  creators: Creator[]
  creatorMetrics: CreatorMetric[]
  creatorTags: CreatorTag[]
  campaignCreators: CampaignCreator[]
  savedCreators: SavedCreator[]
  plans: Plan[]
  creditAccounts: CreditAccount[]
  creditTransactions: CreditTransaction[]
  managedRequests: ManagedRequest[]
  adminNotes: AdminNote[]
}

export interface CreatorView extends Creator {
  metrics: CreatorMetric
}

export interface CreatorInput {
  name: string
  handle: string
  platform: Platform
  country: string
  city: string
  niche: string
  subNiches: string[]
  languages: string[]
  contentFormats: string[]
  creatorType: string
  previousCategories: string[]
  tags: string[]
  followers: number
  averageViews: number
  engagementRate: number
  audienceAge: string
  audienceFemale: number
  audienceMale: number
  rateMin: number | null
  rateMax: number | null
  rateCurrency: Currency | null
  averageVideoDurationSec: number
  isDemo: boolean
}

export interface StrategyInput {
  brand: BrandProfile
  primaryGoal: string
  secondaryGoals: string[]
  successDefinition: string
  audience: Audience
  currency: Currency
  budget: number
  creatorCountMode: "specified" | "recommend"
  requestedCreatorCount: number | null
  timing: CampaignTiming
  catalogRates: {
    tier: CreatorTier
    currency: Currency
    min: number
    max: number
    country: string
  }[]
}
