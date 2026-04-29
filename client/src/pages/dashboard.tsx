import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Users, UserCheck, Calendar, Megaphone, TrendingUp, 
  PieChart as PieChartIcon, Loader2 
} from "lucide-react";
import FirstTimersForm from "@/components/FirstTimersForm";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import FirstTimersList from "@/components/FirstTimersList";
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
  LineChart,
  Line,
  LabelList,
  Legend
} from "recharts";
import { format, subMonths } from "date-fns";

export default function Dashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'FIRST_TIMERS'>('OVERVIEW');

  const { data: members, isLoading: membersLoading } = useQuery<any[]>({ queryKey: ["/api/members"] });
  const { data: attendance, isLoading: attendanceLoading } = useQuery<any[]>({ queryKey: ["/api/attendance"] });
  const { data: events, isLoading: eventsLoading } = useQuery<any[]>({ queryKey: ["/api/events"] });
  const { data: announcements, isLoading: announcementsLoading } = useQuery<any[]>({ queryKey: ["/api/announcements"] });
  const { data: branches, isLoading: branchesLoading } = useQuery<any[]>({ queryKey: ["/api/branches"] });
  const { data: locations, isLoading: locationsLoading } = useQuery<any[]>({ queryKey: ["/api/locations"] });

  const attendanceData = useMemo(() => {
    if (!attendance) return [];
    // Group attendance by date and sum headcounts
    const counts: Record<string, number> = {};
    attendance.forEach(a => {
      if (!a.serviceDate) return;
      const date = format(new Date(a.serviceDate), "MMM dd");
      counts[date] = (counts[date] || 0) + (a.headcount || 1);
    });
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => {
        const months: Record<string, number> = { 'Jan': 0, 'Feb': 1, 'Mar': 2, 'Apr': 3, 'May': 4, 'Jun': 5, 'Jul': 6, 'Aug': 7, 'Sep': 8, 'Oct': 9, 'Nov': 10, 'Dec': 11 };
        const [aMon, aDay] = a.name.split(' ');
        const [bMon, bDay] = b.name.split(' ');
        const aDate = new Date(new Date().getFullYear(), months[aMon], parseInt(aDay));
        const bDate = new Date(new Date().getFullYear(), months[bMon], parseInt(bDay));
        return aDate.getTime() - bDate.getTime();
      })
      .slice(-7); // Last 7 service dates
  }, [attendance]);

  const stats = [
    { label: "Total Church Members", value: members?.length || 0, icon: Users, color: "text-blue-600", bg: "bg-blue-100" },
    { label: "Today's Attendance", value: attendance?.filter(a => a.serviceDate === new Date().toISOString().split('T')[0]).length || 0, icon: UserCheck, color: "text-green-600", bg: "bg-green-100" },
    { label: "Upcoming Events", value: events?.length || 0, icon: Calendar, color: "text-purple-600", bg: "bg-purple-100" },
    { label: "Announcements", value: announcements?.length || 0, icon: Megaphone, color: "text-amber-600", bg: "bg-amber-100" },
  ];

  const growthData = useMemo(() => {
    if (!members) return [];
    return Array.from({ length: 6 }).map((_, i) => {
      const monthDate = subMonths(new Date(), i);
      const monthName = format(monthDate, "MMM");
      const count = members.filter(m => {
        const joinDate = new Date(m.createdAt || new Date());
        return joinDate.getMonth() === monthDate.getMonth() && 
               joinDate.getFullYear() === monthDate.getFullYear();
      }).length || 0;
      return { name: monthName, members: count };
    }).reverse();
  }, [members]);

  const ageData = useMemo(() => {
    if (!members) return [];
    const ageCategories = [
      { name: 'Children', min: 0, max: 12, count: 0 },
      { name: 'Youth', min: 13, max: 24, count: 0 },
      { name: 'Adult', min: 25, max: 59, count: 0 },
      { name: 'Old Age', min: 60, max: 150, count: 0 },
    ];

    members.forEach((m) => {
      if (m.age !== null && m.age !== undefined) {
        const age = Number(m.age);
        if (!isNaN(age)) {
          const cat = ageCategories.find(c => age >= c.min && age <= c.max);
          if (cat) cat.count++;
        }
      }
    });

    return ageCategories;
  }, [members]);

  const branchData = useMemo(() => {
    if (!branches || !members) return [];
    return branches.map(b => ({
      name: b.branchName,
      count: members.filter(m => m.branchId === b.id).length
    })).filter(b => b.count > 0);
  }, [branches, members]);

  const locationData = useMemo(() => {
    if (!members) return [];
    const locationStats: Record<string, number> = {};
    members.forEach(m => {
      if (m.location) {
        locationStats[m.location] = (locationStats[m.location] || 0) + 1;
      }
    });
    return Object.entries(locationStats)
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [members]);

  const genderData = useMemo(() => {
    if (!members) return [];
    const maleCount = members.filter(m => m.gender?.toLowerCase() === 'male').length;
    const femaleCount = members.filter(m => m.gender?.toLowerCase() === 'female').length;
    return [
      { name: 'Male', value: maleCount, color: '#0088FE' },
      { name: 'Female', value: femaleCount, color: '#FF8042' },
    ].filter(g => g.value > 0);
  }, [members]);

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight text-primary">Dashboard</h1>
        <div className="flex gap-2">
          <Button 
            variant={activeTab === 'OVERVIEW' ? 'default' : 'outline'}
            onClick={() => setActiveTab('OVERVIEW')}
            className="rounded-xl"
          >
            Overview
          </Button>
          <Button 
            variant={activeTab === 'FIRST_TIMERS' ? 'default' : 'outline'}
            onClick={() => setActiveTab('FIRST_TIMERS')}
            className="rounded-xl"
          >
            First Timers
          </Button>
        </div>
      </div>

      {activeTab === 'OVERVIEW' ? (
        <div className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {stats.map((stat) => (
              <Card key={stat.label} className="border-none shadow-md hover:shadow-lg transition-shadow overflow-hidden">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-bold text-muted-foreground uppercase tracking-wider">{stat.label}</CardTitle>
                  <div className={`${stat.bg} p-2 rounded-lg`}>
                    <stat.icon className={`h-4 w-4 ${stat.color}`} />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">
                    {membersLoading || attendanceLoading || eventsLoading || announcementsLoading ? (
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    ) : (
                      stat.value
                    )}
                  </div>
                </CardContent>
                <div className={`h-1.5 w-full ${stat.bg.replace('bg-', 'bg-opacity-50 bg-')}`} />
              </Card>
            ))}
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {branches?.map((branch) => {
              const branchMemberCount = members?.filter(m => m.branchId === branch.id).length || 0;
              return (
                <Card key={branch.id} className="border-none shadow-md hover:shadow-lg transition-all overflow-hidden bg-white/50 backdrop-blur-md">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-bold text-muted-foreground uppercase tracking-wider">{branch.branchName}</CardTitle>
                    <div className="bg-primary/10 p-2 rounded-lg">
                      <Users className="h-4 w-4 text-primary" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold">{branchMemberCount}</div>
                    <p className="text-[10px] text-muted-foreground mt-1 uppercase font-bold tracking-tighter opacity-60">Total Members</p>
                  </CardContent>
                  <div className="h-1.5 w-full bg-primary/20" />
                </Card>
              );
            })}
          </div>

          <div className="grid gap-6 lg:grid-cols-7">
            <Card className="lg:col-span-3 rounded-3xl border-none shadow-xl shadow-black/5 bg-white/50 backdrop-blur-md overflow-hidden">
              <CardHeader className="border-b bg-muted/10">
                <CardTitle className="text-lg font-bold flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-primary" />
                  Membership Growth
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={growthData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 30px -10px rgba(0,0,0,0.1)' }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="members" 
                      stroke="hsl(var(--primary))" 
                      strokeWidth={3} 
                      dot={{ r: 4, fill: "hsl(var(--primary))", strokeWidth: 2, stroke: "#fff" }}
                      activeDot={{ r: 6, strokeWidth: 0 }}
                    >
                      <LabelList dataKey="members" position="top" offset={10} style={{ fontSize: '10px', fontWeight: 'bold', fill: 'hsl(var(--primary))' }} />
                    </Line>
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-4 rounded-3xl border-none shadow-xl shadow-black/5 bg-white/50 backdrop-blur-md overflow-hidden">
              <CardHeader className="border-b bg-muted/10">
                <CardTitle className="text-lg font-bold flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-primary" />
                  Recent Attendance Trends
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={attendanceData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                    <Tooltip 
                      cursor={{ fill: 'rgba(0,0,0,0.05)' }}
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 30px -10px rgba(0,0,0,0.1)' }}
                    />
                    <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} barSize={40}>
                      <LabelList dataKey="count" position="top" style={{ fontSize: '10px', fontWeight: 'bold', fill: '#059669' }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="rounded-3xl border-none shadow-xl shadow-black/5 bg-white/50 backdrop-blur-md overflow-hidden">
              <CardHeader className="border-b bg-muted/10">
                <CardTitle className="text-lg font-bold flex items-center gap-2">
                  <PieChartIcon className="w-5 h-5 text-primary" />
                  Gender Distribution
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="h-[300px] w-full flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={genderData}
                        cx="50%"
                        cy="50%"
                        innerRadius={80}
                        outerRadius={100}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {genderData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 30px -10px rgba(0,0,0,0.1)' }}
                      />
                      <Legend verticalAlign="bottom" height={36}/>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-3xl border-none shadow-xl shadow-black/5 bg-white/50 backdrop-blur-md overflow-hidden">
              <CardHeader className="border-b bg-muted/10">
                <CardTitle className="text-lg font-bold">Total Members per Location</CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={locationData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                    <Tooltip 
                      cursor={{ fill: 'rgba(0,0,0,0.05)' }}
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 30px -10px rgba(0,0,0,0.1)' }}
                    />
                    <Bar dataKey="total" name="Total Members" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]}>
                      <LabelList dataKey="total" position="top" style={{ fontSize: '10px', fontWeight: 'bold', fill: 'hsl(var(--primary))' }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6">
            <Card className="rounded-3xl border-none shadow-xl shadow-black/5 bg-white/50 backdrop-blur-md overflow-hidden">
              <CardHeader className="border-b bg-muted/10">
                <CardTitle className="text-lg font-bold">Age Demographic</CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={ageData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                    <Tooltip 
                      cursor={{ fill: 'rgba(0,0,0,0.05)' }}
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 30px -10px rgba(0,0,0,0.1)' }}
                    />
                    <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} barSize={40}>
                      <LabelList dataKey="count" position="top" style={{ fontSize: '10px', fontWeight: 'bold', fill: 'hsl(var(--primary))' }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <FirstTimersList />
      )}
    </div>
  );
}
