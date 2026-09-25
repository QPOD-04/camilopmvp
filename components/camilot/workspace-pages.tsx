import { BellIcon } from "lucide-react"
import { EmptyState, Section } from "@/components/camilot/bits"

export function NotificationsFoundation() {
  return (
    <Section eyebrow="Notifications" title="Inbox">
      <EmptyState icon={BellIcon} title="You're all caught up." body="Campaign invitations, approvals, and payment notes will land here." />
    </Section>
  )
}

export function ComingSoonPage({
  eyebrow,
  title,
  body,
}: {
  eyebrow: string
  title: string
  body: string
}) {
  return (
    <EmptyState title={title} body={body} />
  )
}

export { ComingSoonPage as PlaceholderSection }
