"use client"

import { markNotificationReadAction } from "@/lib/actions/product"
import { EmptyState, Section } from "@/components/camilot/bits"
import { BellIcon } from "lucide-react"
import { ActionButton } from "@/components/camilot/product/forms"

export function NotificationsInbox({ rows }: { rows: Record<string, unknown>[] }) {
  return (
    <Section eyebrow="Notifications" title="Inbox">
      {rows.length === 0 ? (
        <EmptyState icon={BellIcon} title="No notifications yet." body="Campaign invitations, approvals, and payment notes will land here." />
      ) : (
        <ul className="grid gap-3">
          {rows.map((row) => (
            <li key={String(row.id)} className="flex flex-wrap items-start justify-between gap-3 border-b border-border py-3">
              <div>
                <p className="text-sm font-medium">{String(row.title)}</p>
                <p className="text-sm text-muted-foreground">{String(row.body)}</p>
                {row.href ? (
                  <a href={String(row.href)} className="mt-1 inline-block text-xs underline">
                    Open
                  </a>
                ) : null}
              </div>
              {row.read_at ? (
                <span className="text-xs text-subtle">Read</span>
              ) : (
                <ActionButton label="Mark read" action={() => markNotificationReadAction(String(row.id))} />
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
