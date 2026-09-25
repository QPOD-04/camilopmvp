export type BrandCompletenessInput = {
  companyName: string
  website: string
  industry: string
  companySize: string
  country: string
  city: string
  description: string
  contactName: string
  contactRole: string
  phone: string
  primaryObjective: string
  productsServices: string
  targetAudience: string
  campaignTypes: string[]
}

export type BrandCompletenessSection = {
  id: string
  label: string
  filled: number
  total: number
  missing: string[]
}

export type BrandCompleteness = {
  percent: number
  filled: number
  total: number
  sections: BrandCompletenessSection[]
}

function has(value: unknown) {
  if (value === null || value === undefined) return false
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === "string") return value.trim() !== ""
  return true
}

export function brandCompleteness(input: BrandCompletenessInput): BrandCompleteness {
  const definition: { id: string; label: string; fields: [string, unknown][] }[] = [
    {
      id: "company",
      label: "Company",
      fields: [
        ["Company name", input.companyName],
        ["Website", input.website],
        ["Industry", input.industry],
        ["Company size", input.companySize],
        ["Country", input.country],
        ["City", input.city],
        ["Description", input.description],
      ],
    },
    {
      id: "contact",
      label: "Contact",
      fields: [
        ["Contact name", input.contactName],
        ["Contact role", input.contactRole],
        ["Phone", input.phone],
      ],
    },
    {
      id: "marketing",
      label: "Marketing",
      fields: [
        ["Primary objective", input.primaryObjective],
        ["Products / services", input.productsServices],
        ["Campaign types", input.campaignTypes],
      ],
    },
    {
      id: "audience",
      label: "Audience",
      fields: [["Target audience", input.targetAudience]],
    },
  ]

  const sections = definition.map((section) => {
    const missing = section.fields.filter(([, value]) => !has(value)).map(([label]) => label)
    return {
      id: section.id,
      label: section.label,
      filled: section.fields.length - missing.length,
      total: section.fields.length,
      missing,
    }
  })
  const filled = sections.reduce((sum, section) => sum + section.filled, 0)
  const total = sections.reduce((sum, section) => sum + section.total, 0)
  return { percent: total ? Math.round((filled / total) * 100) : 0, filled, total, sections }
}
