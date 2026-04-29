import { useMemo } from "react";
import { useParams } from "wouter";
import { useMembers, useDonations, useAttendance, useServices, useEvents, useBranches } from "@/hooks/use-church-data";
import { StatsCard } from "@/components/stats-card";
import { Users, Calendar, TrendingUp, MapPin, Building2, Loader2, ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { format, subMonths } from "date-fns";
import { Member, Service, Attendance, Event } from "@shared/schema";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

export default function BranchDetails({ id: propId }: { id?: string }) {
  const params = useParams();
  const id = propId || params.id;
  const branchId = parseInt(id || "");

  const { data: branches } = useBranches();
  const { data: members, isLoading: loadingMembers } = useMembers();
  const { data: events, isLoading: loadingEvents } = useEvents();
  const { data: attendance, isLoading: loadingAttendance } = useAttendance();
  const { data: services } = useServices();

  const currentBranch = useMemo(() => 
    branches?.find(b => b.id === branchId),
    [branches, branchId]
  );

  const filteredMembers = useMemo(() => {
    if (!members) return [];
    return members.filter(m => m.branchId === branchId);
  }, [members, branchId]);

  const upcomingEventsCount = useMemo(() => {
    if (!events) return 0;
    const branchEvents = (events as Event[]).filter(e => e.branchId === branchId);
    return branchEvents.filter(e => e.eventDate && new Date(e.eventDate) >= new Date()).length;
  }, [events, branchId]);

  const last6Months = useMemo(() => {
    return Array.from({ length: 6 }).map((_, i) => {
      const monthDate = subMonths(new Date(), i);
      const monthName = format(monthDate, "MMM");
      const count = filteredMembers.filter(m => {
        const joinDate = new Date(m.createdAt || new Date());
        return joinDate.getMonth() === monthDate.getMonth() && 
               joinDate.getFullYear() === monthDate.getFullYear();
      }).length || 0;
      return { name: monthName, members: count };
    }).reverse();
  }, [filteredMembers]);

  const ageData = useMemo(() => {
    const ageRanges = [
      { name: '0-12', min: 0, max: 12, count: 0 },
      { name: '13-19', min: 13, max: 19, count: 0 },
      { name: '20-35', min: 20, max: 35, count: 0 },
      { name: '36-50', min: 36, max: 50, count: 0 },
      { name: '51+', min: 51, max: 150, count: 0 },
    ];

    filteredMembers.forEach((m: Member) => {
      if (m.age !== null && m.age !== undefined) {
        const age = Number(m.age);
        if (!isNaN(age)) {
          const range = ageRanges.find(r => age >= r.min && age <= r.max);
          if (range) range.count++;
        }
      }
    });

    return ageRanges.filter(r => r.count > 0);
  }, [filteredMembers]);

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

  if (loadingMembers || loadingEvents || loadingAttendance) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!currentBranch) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-2xl font-bold">Branch not found</h2>
        <Link href="/admin/dashboard">
          <Button className="mt-4">Back to Dashboard</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-20">
      <div className="flex items-center gap-4">
        <Link href="/admin/dashboard">
          <Button variant="ghost" size="icon" className="rounded-full">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight font-display bg-gradient-to-r from-primary to-blue-600 bg-clip-text text-transparent italic">
            {currentBranch.branchName}
          </h2>
          <p className="text-muted-foreground font-medium opacity-80">
            Branch Performance & Insights
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <StatsCard
          title="Branch Members"
          value={filteredMembers.length}
          description="Total congregation size"
          icon={Users}
          className="rounded-3xl border-none shadow-lg shadow-black/5"
        />
        <StatsCard
          title="Active Events"
          value={upcomingEventsCount}
          description="Scheduled for this month"
          icon={Calendar}
          className="rounded-3xl border-none shadow-lg shadow-black/5"
        />
        <StatsCard
          title="Recent Growth"
          value={last6Months[5]?.members || 0}
          description="New souls this month"
          icon={TrendingUp}
          trend="up"
          className="rounded-3xl border-none shadow-lg shadow-black/5"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-7">
        <Card className="lg:col-span-4 rounded-3xl border-none shadow-xl shadow-black/5 bg-white/50 backdrop-blur-md overflow-hidden">
          <CardHeader className="border-b bg-muted/10 flex flex-row items-center justify-between">
            <CardTitle className="text-lg font-bold">Recent Members</CardTitle>
            <Badge variant="outline" className="rounded-full px-4 border-primary/20 text-primary font-bold text-[10px]">LATEST</Badge>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow className="hover:bg-transparent border-none">
                  <TableHead className="font-bold text-[10px] uppercase tracking-widest pl-6">Member</TableHead>
                  <TableHead className="font-bold text-[10px] uppercase tracking-widest">Status</TableHead>
                  <TableHead className="font-bold text-[10px] uppercase tracking-widest pr-6 text-right">Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMembers.slice(0, 5).map((member) => (
                  <TableRow key={member.id} className="group hover:bg-muted/20 border-b border-muted/20 last:border-none transition-colors">
                    <TableCell className="py-3 pl-6">
                      <div className="font-bold text-sm">{member.firstName} {member.lastName}</div>
                      <div className="text-[10px] text-muted-foreground font-medium italic opacity-70">{member.phone || 'No phone'}</div>
                    </TableCell>
                    <TableCell className="py-3">
                      <Badge className="rounded-full px-2 text-[8px] font-extrabold uppercase tracking-tighter" variant={member.membershipStatus === 'ACTIVE' ? 'default' : 'secondary'}>
                        {member.membershipStatus}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-3 pr-6 text-right text-xs text-muted-foreground font-bold">
                      {member.joinDate ? format(new Date(member.joinDate), "MMM dd") : 'N/A'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3 rounded-3xl border-none shadow-xl shadow-black/5 bg-white/50 backdrop-blur-md overflow-hidden">
          <CardHeader className="border-b bg-muted/10">
            <CardTitle className="text-lg font-bold">Age Demographic</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={ageData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={8}
                  dataKey="count"
                >
                  {ageData.map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} strokeWidth={0} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 30px -10px rgba(0,0,0,0.1)' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
