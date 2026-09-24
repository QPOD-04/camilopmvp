"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { BookmarkIcon } from "lucide-react"
import { activateAction, shortlistAction, toggleSaveAction } from "@/lib/actions/campaigns"
import { CREDITS_PER_CREATOR } from "@/lib/domain/constants"
import { Notice } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export function CreatorActions({
  creatorId,
  saved,
  campaignId,
  relationship,
  balance,
}: {
  creatorId: string
  saved: boolean
  campaignId?: string
  relationship: "recommended" | "shortlisted" | "activated" | null
  balance: number
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState("")
  const [pending, start] = useTransition()

  return (
    <div className="grid grid-cols-1 gap-3">
      {error ? <Notice tone="error">{error}</Notice> : null}
      <div className="flex flex-wrap items-center gap-2">
        {campaignId ? (
          <>
            <Button disabled={pending || relationship === "activated"} onClick={() => setOpen(true)}>
              Activate · {CREDITS_PER_CREATOR} credits
            </Button>
            <Button variant="outline" disabled={pending || relationship === "activated"} onClick={() => start(async () => {
              const result = await shortlistAction(campaignId, creatorId, relationship !== "shortlisted" && relationship !== "activated")
              if (!result.ok) setError(result.error)
              router.refresh()
            })}>
              {relationship === "shortlisted" ? "Remove from shortlist" : relationship === "activated" ? "Activated" : "Add to shortlist"}
            </Button>
          </>
        ) : null}
        <Button variant="ghost" disabled={pending} onClick={() => start(async () => { await toggleSaveAction(creatorId, !saved); router.refresh() })}>
          <BookmarkIcon className={saved ? "fill-current text-coral" : undefined} />
          {saved ? "Saved" : "Save"}
        </Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Work with this creator</DialogTitle>
            <DialogDescription>
              Activating uses {CREDITS_PER_CREATOR} credits. You have {balance}. Nothing is charged until you confirm.
            </DialogDescription>
          </DialogHeader>
          {balance < CREDITS_PER_CREATOR ? <Notice tone="error">You do not have enough credits. The balance resets at the end of the cycle, and unused credits are not rolled over.</Notice> : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={pending || balance < CREDITS_PER_CREATOR || !campaignId} onClick={() => start(async () => {
              if (!campaignId) return
              const result = await activateAction(campaignId, [creatorId])
              if (!result.ok) setError(result.error)
              else setOpen(false)
              router.refresh()
            })}>Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
