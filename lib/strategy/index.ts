import type { CampaignStrategy, StrategyInput } from "@/lib/domain/types"
import { generateStrategy, strategyLooksValid } from "@/lib/strategy/generate"

const SYSTEM = `You are a senior influencer marketing strategist. Return only JSON matching the campaign strategy schema you are given. Be specific to the brand, market, budget, and objective. Do not promise ROI, virality, or guaranteed performance. Do not invent creator fees. If a creator count conflicts with the budget, say so and recommend a workable number. Explain decisions the way a specialist would in a client meeting.`

async function complete(url: string, headers: Record<string, string>, body: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  })
  if (!response.ok) {
    throw new Error(`Strategy provider returned ${response.status}`)
  }
  return response.json() as Promise<unknown>
}

function textFromOpenAI(payload: unknown) {
  const row = payload as { choices?: { message?: { content?: string } }[] }
  return row.choices?.[0]?.message?.content ?? ""
}

function textFromAnthropic(payload: unknown) {
  const row = payload as { content?: { text?: string }[] }
  return row.content?.map((part) => part.text ?? "").join("\n") ?? ""
}

function textFromGemini(payload: unknown) {
  const row = payload as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
  return row.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("\n") ?? ""
}

async function providerStrategy(input: StrategyInput): Promise<CampaignStrategy | null> {
  const provider = (process.env.AI_PROVIDER ?? "mock").toLowerCase()
  const example = generateStrategy(input)
  const user = JSON.stringify({
    instruction: "Rewrite this strategy for the inputs. Keep the same JSON keys. You may change the recommendations. Do not add keys the example does not have.",
    inputs: input,
    exampleShape: example,
  })

  let raw = ""
  if (provider === "openai" && process.env.OPENAI_API_KEY) {
    const payload = await complete(
      "https://api.openai.com/v1/chat/completions",
      {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      {
        model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: user },
        ],
      }
    )
    raw = textFromOpenAI(payload)
  } else if (provider === "anthropic" && process.env.ANTHROPIC_API_KEY) {
    const payload = await complete(
      "https://api.anthropic.com/v1/messages",
      {
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      {
        model: process.env.ANTHROPIC_MODEL ?? "claude-3-5-sonnet-latest",
        max_tokens: 4000,
        system: SYSTEM,
        messages: [{ role: "user", content: user }],
      }
    )
    raw = textFromAnthropic(payload)
  } else if (provider === "gemini" && process.env.GEMINI_API_KEY) {
    const model = process.env.GEMINI_MODEL ?? "gemini-2.0-flash"
    const payload = await complete(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
      { "Content-Type": "application/json" },
      {
        contents: [{ role: "user", parts: [{ text: `${SYSTEM}\n\n${user}` }] }],
        generationConfig: { responseMimeType: "application/json" },
      }
    )
    raw = textFromGemini(payload)
  } else {
    return null
  }

  const parsed = JSON.parse(raw) as unknown
  if (!strategyLooksValid(parsed)) return null
  const named = provider === "openai" || provider === "anthropic" || provider === "gemini" ? provider : "mock"
  return {
    ...parsed,
    generatedAt: new Date().toISOString(),
    provider: named,
    fellBackToMock: false,
  }
}

export async function createStrategy(input: StrategyInput) {
  try {
    const generated = await providerStrategy(input)
    if (generated) return generated
  } catch (error) {
    console.error("Strategy provider failed, using deterministic planner.", error)
    const fallback = generateStrategy(input)
    fallback.fellBackToMock = true
    fallback.provider = "mock"
    return fallback
  }
  return generateStrategy(input)
}
