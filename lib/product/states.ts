export const LIFECYCLES = [
  "draft",
  "strategy_generated",
  "strategy_approved",
  "creator_selection",
  "negotiation",
  "finalized",
  "brief_sent",
  "script_review",
  "raw_video_review",
  "final_video_review",
  "scheduled",
  "published",
  "completed",
  "paused",
  "cancelled",
  "archived",
] as const

export type Lifecycle = (typeof LIFECYCLES)[number]

const FORWARD: Record<string, Lifecycle[]> = {
  draft: ["strategy_generated", "cancelled", "archived"],
  strategy_generated: ["strategy_approved", "draft", "cancelled"],
  strategy_approved: ["creator_selection", "cancelled"],
  creator_selection: ["negotiation", "finalized", "cancelled", "paused"],
  negotiation: ["finalized", "creator_selection", "cancelled", "paused"],
  finalized: ["brief_sent", "cancelled", "paused"],
  brief_sent: ["script_review", "cancelled", "paused"],
  script_review: ["raw_video_review", "cancelled", "paused"],
  raw_video_review: ["final_video_review", "cancelled", "paused"],
  final_video_review: ["scheduled", "published", "cancelled", "paused"],
  scheduled: ["published", "cancelled", "paused"],
  published: ["completed", "paused"],
  completed: ["archived"],
  paused: ["creator_selection", "negotiation", "finalized", "brief_sent", "script_review", "raw_video_review", "final_video_review", "scheduled", "cancelled"],
  cancelled: ["archived"],
  archived: [],
}

export function canTransition(from: Lifecycle, to: Lifecycle) {
  return (FORWARD[from] ?? []).includes(to)
}

export function assertTransition(from: Lifecycle, to: Lifecycle) {
  if (!canTransition(from, to)) {
    throw new Error(`Cannot move a campaign from ${from.replaceAll("_", " ")} to ${to.replaceAll("_", " ")}.`)
  }
}

export function lifecycleLabel(value: string) {
  return value.replaceAll("_", " ")
}

export const NEXT_ACTION: Record<Lifecycle, string> = {
  draft: "Generate a strategy",
  strategy_generated: "Review and approve the strategy",
  strategy_approved: "Discover and shortlist creators",
  creator_selection: "Invite or accept creators",
  negotiation: "Agree terms and finalize",
  finalized: "Send the campaign brief",
  brief_sent: "Wait for scripts",
  script_review: "Approve scripts",
  raw_video_review: "Approve raw cuts",
  final_video_review: "Approve final films",
  scheduled: "Confirm publication",
  published: "Add performance or complete",
  completed: "Archive when you are done",
  paused: "Resume or cancel",
  cancelled: "Archive",
  archived: "No further action",
}
