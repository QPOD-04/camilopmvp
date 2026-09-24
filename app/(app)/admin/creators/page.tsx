import { adminCreators } from "@/lib/db/queries"
import { TIER_LABEL } from "@/lib/domain/constants"
import { formatFollowers } from "@/lib/format"
import { PageHeader } from "@/components/camilot/bits"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Admin creators" }

export default async function AdminCreatorsPage() {
  const creators = await adminCreators()
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Operations"
        title="Creator records"
        description={`${creators.length} record${creators.length === 1 ? "" : "s"} in the catalogue.`}
        actions={
          <>
            <Button nativeButton={false} variant="outline" render={<a href="/admin/creators/import" />}>
              Import CSV
            </Button>
            <Button nativeButton={false} render={<a href="/admin/creators/new" />}>
              Add creator
            </Button>
          </>
        }
      />
      <Table className="min-w-[720px]">
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Niche</TableHead>
            <TableHead>Country</TableHead>
            <TableHead>Tier</TableHead>
            <TableHead>Followers</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {creators.map((creator) => (
            <TableRow key={creator.id}>
              <TableCell>
                <a className="font-medium hover:underline" href={`/admin/creators/${creator.id}`}>
                  {creator.name}
                </a>
                {creator.isDemo ? (
                  <Badge variant="outline" className="ml-2">
                    Demo
                  </Badge>
                ) : null}
                <span className="block text-xs text-muted-foreground">@{creator.handle}</span>
              </TableCell>
              <TableCell>{creator.niche}</TableCell>
              <TableCell>{creator.country}</TableCell>
              <TableCell>{TIER_LABEL[creator.tier]}</TableCell>
              <TableCell className="num">{formatFollowers(creator.metrics.followers)}</TableCell>
              <TableCell>
                <Badge variant={creator.status === "active" ? "success" : "secondary"}>{creator.status}</Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
