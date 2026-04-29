import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { type LucideIcon } from "lucide-react";

interface StatsCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon: LucideIcon;
  trend?: "up" | "down" | "neutral";
  trendValue?: string;
  className?: string;
}

export function StatsCard({ 
  title, 
  value, 
  description, 
  icon: Icon, 
  trend, 
  trendValue,
  className 
}: StatsCardProps) {
  return (
    <Card className={cn("hover:shadow-md transition-all duration-300 border-border/40", className)}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-1.5">
        <CardTitle className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          {title}
        </CardTitle>
        <div className="p-1.5 bg-primary/10 rounded-md">
          <Icon className="h-3.5 w-3.5 text-primary" />
        </div>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        <div className="text-xl font-bold font-display leading-tight">{value}</div>
        {(description || trendValue) && (
          <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-1.5">
            {trendValue && (
              <span className={cn(
                "font-medium",
                trend === "up" && "text-green-600",
                trend === "down" && "text-red-600",
              )}>
                {trendValue}
              </span>
            )}
            {description}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
