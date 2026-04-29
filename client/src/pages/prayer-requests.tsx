import { usePrayerRequests } from "@/hooks/use-church-data";
import { useAuth } from "@/hooks/use-auth";
import { DataTableSkeleton } from "@/components/data-table-skeleton";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { HandHelping } from "lucide-react";
import { format } from "date-fns";

export default function PrayerRequests() {
  const { data: requests, isLoading } = usePrayerRequests();

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-bold tracking-tight font-display">Prayer Requests</h2>
        <p className="text-muted-foreground">Manage and pray for community needs.</p>
      </div>

      {isLoading ? (
        <DataTableSkeleton />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {requests?.map((req: any) => (
            <Card key={req.id} className="hover:shadow-lg transition-all border-border/60">
              <CardHeader className="flex flex-row items-start justify-between pb-2">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-secondary rounded-full">
                    <HandHelping className="w-4 h-4 text-foreground" />
                  </div>
                  <CardTitle className="text-base font-medium">
                    Request #{req.id}
                  </CardTitle>
                </div>
                <Badge variant={req.status === 'OPEN' ? "default" : "secondary"}>
                  {req.status}
                </Badge>
              </CardHeader>
              <CardContent>
                <p className="text-lg font-medium leading-relaxed mb-4">
                  "{req.request}"
                </p>
                <div className="flex justify-between items-center text-sm text-muted-foreground">
                  <span>From Member #{req.memberId}</span>
                  {req.createdAt && (
                    <span>{format(new Date(req.createdAt), "MMM d, yyyy")}</span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
          {requests?.length === 0 && (
            <div className="col-span-full py-12 text-center text-muted-foreground">
              No prayer requests found.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
