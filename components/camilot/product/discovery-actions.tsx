"use client"

import { inviteCreatorAction, shortlistCreatorAction } from "@/lib/actions/product"
import { ActionForm } from "@/components/camilot/product/forms"
import { Field } from "@/components/camilot/bits"
import { Input } from "@/components/ui/input"

export function DiscoveryActions({ campaignId, creatorId }: { campaignId: string; creatorId: string }) {
  return (
    <div className="grid gap-2">
      <ActionForm label="Shortlist" action={() => shortlistCreatorAction(campaignId, creatorId)} />
      <ActionForm label="Invite" action={(form) => inviteCreatorAction(campaignId, creatorId, form)}>
        <Field label="Note">
          <Input name="message" />
        </Field>
      </ActionForm>
    </div>
  )
}
