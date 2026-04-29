import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Users, Search, TrendingUp, Download } from "lucide-react";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import * as XLSX from "xlsx";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LabelList,
} from "recharts";

export default function FirstTimersList() {
  const [searchTerm, setSearchTerm] = useState("");
  const { data: firstTimers, isLoading } = useQuery<any[]>({
    queryKey: ["/api/first-timers"],
  });

  const ageData = useMemo(() => {
    if (!firstTimers) return [];
    const ageCategories = [
      { name: 'Children', min: 0, max: 12, count: 0 },
      { name: 'Youth', min: 13, max: 24, count: 0 },
      { name: 'Adult', min: 25, max: 59, count: 0 },
      { name: 'Old Age', min: 60, max: 150, count: 0 },
    ];

    firstTimers.forEach((ft) => {
      if (ft.age !== null && ft.age !== undefined) {
        const age = Number(ft.age);
        if (!isNaN(age)) {
          const cat = ageCategories.find(c => age >= c.min && age <= c.max);
          if (cat) cat.count++;
        }
      }
    });

    return ageCategories;
  }, [firstTimers]);

  const handleExport = () => {
    if (!firstTimers) return;

    // 1. Prepare Headcounts Sheet
    const headcountData = ageData.map(d => ({
      Category: d.name,
      Count: d.count
    }));
    headcountData.push({
      Category: "Total First Timers",
      Count: firstTimers.length
    });

    // 2. Prepare Detailed List Sheet
    const detailedData = firstTimers.map(ft => ({
      "First Name": ft.firstName,
      "Last Name": ft.lastName,
      Gender: ft.gender,
      Age: ft.age,
      Phone: ft.phone || "N/A",
      Email: ft.email || "N/A",
      Location: ft.location || "N/A",
      "Received Christ": ft.receivedChrist ? "Yes" : "No",
      "Baptized by Immersion": ft.baptizedByImmersion ? "Yes" : "No",
      "Regular Worship": ft.regularChurchWorship ? "Yes" : "No",
      "Wants to Join": ft.wantsToJoin ? "Yes" : "No",
      "Improvement Suggestions": ft.improvementSuggestions || "None",
      "Date Joined": ft.dateJoined ? format(new Date(ft.dateJoined), "yyyy-MM-dd") : "N/A"
    }));

    const wb = XLSX.utils.book_new();
    
    const wsHeadcounts = XLSX.utils.json_to_sheet(headcountData);
    XLSX.utils.book_append_sheet(wb, wsHeadcounts, "Headcounts Summary");

    const wsDetails = XLSX.utils.json_to_sheet(detailedData);
    XLSX.utils.book_append_sheet(wb, wsDetails, "Detailed List");

    XLSX.writeFile(wb, `First_Timers_Export_${format(new Date(), "yyyy-MM-dd")}.xlsx`);
  };

  if (isLoading) return <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin" /></div>;

  const filteredFirstTimers = firstTimers?.filter((ft) => {
    const searchStr = searchTerm.toLowerCase();
    const fullName = `${ft.firstName} ${ft.lastName}`.toLowerCase();
    const phone = (ft.phone || "").toLowerCase();
    const email = (ft.email || "").toLowerCase();
    const location = (ft.location || "").toLowerCase();

    return (
      fullName.includes(searchStr) ||
      phone.includes(searchStr) ||
      email.includes(searchStr) ||
      location.includes(searchStr)
    );
  });

  return (
    <div className="space-y-6">
      <Card className="rounded-3xl border-none shadow-xl shadow-black/5 bg-white/50 backdrop-blur-md overflow-hidden">
        <CardHeader className="border-b bg-muted/10">
          <CardTitle className="text-lg font-bold flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            First Timers Age Demographic
          </CardTitle>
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
              <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} barSize={60}>
                <LabelList dataKey="count" position="top" style={{ fontSize: '12px', fontWeight: 'bold', fill: 'hsl(var(--primary))' }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
      <CardHeader className="space-y-4">
        <div className="flex items-center justify-between">
          <CardTitle>First Timers Log</CardTitle>
          <div className="flex items-center gap-4">
            <Button 
              variant="outline" 
              onClick={handleExport}
              className="rounded-xl flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Export Excel
            </Button>
            <div className="relative w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Search by name, phone, email..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 h-10 rounded-xl"
              />
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="border rounded-md">
          <div className="bg-muted/50 p-3 border-b text-[10px] font-bold grid grid-cols-12 uppercase tracking-wider gap-2">
            <span className="col-span-2">Name</span>
            <span className="col-span-1">Contact</span>
            <span className="col-span-1">Location</span>
            <span className="col-span-1 text-center">Received Christ</span>
            <span className="col-span-1 text-center">Baptized</span>
            <span className="col-span-2 text-center">Regular Worship</span>
            <span className="col-span-1 text-center">Join Church</span>
            <span className="col-span-2">Suggestions</span>
            <span className="col-span-1 text-right">Date</span>
          </div>
          <div className="divide-y max-h-[600px] overflow-y-auto">
            {!filteredFirstTimers || filteredFirstTimers.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground flex flex-col items-center">
                <Users className="w-12 h-12 mb-2 opacity-20" />
                <p>{searchTerm ? "No results found for your search" : "No first timers recorded yet"}</p>
              </div>
            ) : (
              filteredFirstTimers.map((ft) => (
                <div key={ft.id} className="p-3 text-[10px] grid grid-cols-12 items-center hover:bg-muted/30 transition-colors gap-2">
                  <div className="flex flex-col col-span-2">
                    <span className="font-medium text-xs">{ft.firstName} {ft.lastName}</span>
                    <span className="text-[9px] text-muted-foreground">{ft.gender}, {ft.age} yrs</span>
                  </div>
                  <div className="flex flex-col col-span-1">
                    <span className="truncate">{ft.phone || "N/A"}</span>
                  </div>
                  <span className="text-muted-foreground truncate col-span-1">{ft.location || "N/A"}</span>
                  <div className="text-center col-span-1">
                    {ft.receivedChrist ? <Badge className="bg-green-100 text-green-700 text-[9px] h-4">YES</Badge> : <Badge variant="outline" className="text-[9px] h-4">NO</Badge>}
                  </div>
                  <div className="text-center col-span-1">
                    {ft.baptizedByImmersion ? <Badge className="bg-green-100 text-green-700 text-[9px] h-4">YES</Badge> : <Badge variant="outline" className="text-[9px] h-4">NO</Badge>}
                  </div>
                  <div className="text-center col-span-2">
                    {ft.regularChurchWorship ? <Badge className="bg-green-100 text-green-700 text-[9px] h-4">YES</Badge> : <Badge variant="outline" className="text-[9px] h-4">NO</Badge>}
                  </div>
                  <div className="text-center col-span-1">
                    {ft.wantsToJoin ? <Badge className="bg-blue-100 text-blue-700 text-[9px] h-4">YES</Badge> : <Badge variant="outline" className="text-[9px] h-4">NO</Badge>}
                  </div>
                  <span className="text-muted-foreground truncate col-span-2 italic" title={ft.improvementSuggestions}>
                    {ft.improvementSuggestions || "None"}
                  </span>
                  <span className="text-muted-foreground text-right col-span-1">
                    {ft.dateJoined ? format(new Date(ft.dateJoined), "MM/dd/yy") : "N/A"}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </CardContent>
      </Card>
    </div>
  );
}
