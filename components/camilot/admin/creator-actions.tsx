"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  BanIcon,
  ChartLineIcon,
  CheckIcon,
  MoreHorizontalIcon,
  PencilIcon,
  ShieldCheckIcon,
  UserIcon,
} from "lucide-react"
import {
  archiveCreatorAction,
  restoreCreatorAction,
  saveInternalNotesAction,
  setBlacklistAction,
  setVerificationStatusAction,
} from "@/lib/actions/admin-creators"
import { Notice, Spinner } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/**
 * Creator actions, shared by the database table and the profile header.
 *
 * Archiving and blacklisting change how a creator is treated across the product, so both ask
 * for confirmation and both say what will and will not happen. Nothing here deletes: archiving
 * keeps the record, its performance history and its campaign links intact.
 */

const VERIFICATION_OPTIONS = [
  { value: "unverified", label: "Unverified" },
  { value: "pending", label: "Pending" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Rejected" },
] as const

type VerificationValue = (typeof VERIFICATION_OPTIONS)[number]["value"]

export type CreatorActionTarget = {
  id: string
  name: string
  creatorCode: string
  status: string
  verificationStatus: string
  blacklisted: boolean
  blacklistReason?: string | null
  internalNotes?: string
}

type Dialogs = "archive" | "restore" | "blacklist" | "unblacklist" | "notes" | null

function useAction(onDone: () => void) {
  const [pending, start] = useTransition()
  const [error, setError] = useState("")
  const run = (work: () => Promise<{ ok: boolean; error?: string }>) => {
    setError("")
    start(async () => {
      const result = await work()
      if (!result.ok) setError(result.error ?? "That did not work. Try again.")
      else onDone()
    })
  }
  return { pending, error, setError, run }
}

export function CreatorActions({
  creator,
  variant = "menu",
  profileHref,
}: {
  creator: CreatorActionTarget
  /** "menu" for a table row, "header" for the profile page. */
  variant?: "menu" | "header"
  profileHref: string
}) {
  const router = useRouter()
  const [dialog, setDialog] = useState<Dialogs>(null)
  const [reason, setReason] = useState("")
  const [notes, setNotes] = useState(creator.internalNotes ?? "")
  const { pending, error, setError, run } = useAction(() => {
    setDialog(null)
    setReason("")
    router.refresh()
  })

  const archived = creator.status === "archived"

  const close = () => {
    setDialog(null)
    setError("")
  }

  const verification = (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <ShieldCheckIcon />
        Verification
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        {VERIFICATION_OPTIONS.map((option) => (
          <DropdownMenuItem
            key={option.value}
            disabled={pending}
            onClick={() => run(() => setVerificationStatusAction(creator.id, option.value as VerificationValue))}
          >
            {creator.verificationStatus === option.value ? <CheckIcon /> : <span className="size-4" />}
            {option.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant={variant === "header" ? "outline" : "ghost"} size={variant === "header" ? "default" : "icon-sm"} />
        }
      >
        {variant === "header" ? (
          <>
            More actions
            <MoreHorizontalIcon />
          </>
        ) : (
          <>
            <MoreHorizontalIcon />
            <span className="sr-only">Actions for {creator.name}</span>
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>{creator.creatorCode || creator.name}</DropdownMenuLabel>
        {variant === "menu" ? (
          <>
            <DropdownMenuItem render={<a href={profileHref} />}>
              <UserIcon />
              View profile
            </DropdownMenuItem>
            <DropdownMenuItem render={<a href={`${profileHref}/edit`} />}>
              <PencilIcon />
              Edit creator
            </DropdownMenuItem>
          </>
        ) : null}
        <DropdownMenuItem render={<a href={`${profileHref}/performance`} />}>
          <ChartLineIcon />
          Performance history
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {verification}
        <DropdownMenuItem onClick={() => setDialog("notes")}>
          <PencilIcon />
          Internal notes
        </DropdownMenuItem>
        <DropdownMenuItem
          variant={creator.blacklisted ? "default" : "destructive"}
          onClick={() => setDialog(creator.blacklisted ? "unblacklist" : "blacklist")}
        >
          <BanIcon />
          {creator.blacklisted ? "Remove blacklist mark" : "Mark as blacklisted"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {archived ? (
          <DropdownMenuItem onClick={() => setDialog("restore")}>
            <ArchiveRestoreIcon />
            Restore to active
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem variant="destructive" onClick={() => setDialog("archive")}>
            <ArchiveIcon />
            Archive creator
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    <>
      {variant === "header" ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button nativeButton={false} variant="outline" render={<a href={`${profileHref}/edit`} />} data-icon="inline-start">
            <PencilIcon />
            Edit creator
          </Button>
          {menu}
        </div>
      ) : (
        menu
      )}

      <Dialog open={dialog === "archive"} onOpenChange={(open) => (open ? null : close())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Archive {creator.name}?</DialogTitle>
            <DialogDescription>
              The creator leaves brand discovery and stops appearing in new recommendations. Nothing is deleted:
              performance history, deliverables and past campaign links stay exactly as they are, and the creator can
              be restored at any time.
            </DialogDescription>
          </DialogHeader>
          <label className="grid gap-2">
            <span className="text-[0.8125rem] font-medium">Reason</span>
            <Input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Optional. Recorded in the admin log."
            />
          </label>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Keep active</DialogClose>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => run(() => archiveCreatorAction(creator.id, reason))}
              data-icon="inline-start"
            >
              {pending ? <Spinner /> : <ArchiveIcon />}
              Archive creator
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "restore"} onOpenChange={(open) => (open ? null : close())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restore {creator.name}?</DialogTitle>
            <DialogDescription>
              The creator becomes active again and can be recommended to brands. Their existing performance history is
              already intact and will simply be visible alongside them again.
            </DialogDescription>
          </DialogHeader>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <Button disabled={pending} onClick={() => run(() => restoreCreatorAction(creator.id))} data-icon="inline-start">
              {pending ? <Spinner /> : <ArchiveRestoreIcon />}
              Restore to active
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "blacklist"} onOpenChange={(open) => (open ? null : close())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark {creator.name} as blacklisted?</DialogTitle>
            <DialogDescription>
              A blacklist mark is internal. It is never returned to brand accounts; it exists so your team knows not to
              put this creator into a campaign.
            </DialogDescription>
          </DialogHeader>
          <label className="grid gap-2">
            <span className="text-[0.8125rem] font-medium">Reason</span>
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Why should this creator be avoided?"
              rows={3}
            />
          </label>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => run(() => setBlacklistAction(creator.id, true, reason))}
              data-icon="inline-start"
            >
              {pending ? <Spinner /> : <BanIcon />}
              Mark as blacklisted
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "unblacklist"} onOpenChange={(open) => (open ? null : close())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove the blacklist mark?</DialogTitle>
            <DialogDescription>
              {creator.name} becomes available for campaigns again.
              {creator.blacklistReason ? ` The recorded reason was: ${creator.blacklistReason}` : ""}
            </DialogDescription>
          </DialogHeader>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <Button disabled={pending} onClick={() => run(() => setBlacklistAction(creator.id, false, null))}>
              Remove mark
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "notes"} onOpenChange={(open) => (open ? null : close())}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Internal notes</DialogTitle>
            <DialogDescription>
              Visible to your team only. Notes are stored in an admin-only table and are never returned to brand
              accounts.
            </DialogDescription>
          </DialogHeader>
          <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={7} />
          {error ? <Notice tone="error">{error}</Notice> : null}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <Button disabled={pending} onClick={() => run(() => saveInternalNotesAction(creator.id, notes))}>
              Save notes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
