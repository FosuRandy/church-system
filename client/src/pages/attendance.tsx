import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { useAuth } from "@/hooks/use-auth";
import { queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { QrCode, UserCheck, Loader2, Calendar as CalendarIcon, Download, FileSpreadsheet, Camera } from "lucide-react";
import QRCode from "qrcode";
import * as XLSX from "xlsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { FaceRecognition } from "@/components/FaceRecognition";

export default function AttendancePage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [qrData, setQrData] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'FIRST_TIMERS' | 'ADULTS' | 'CHILDREN'>('ALL');
  const [isScanning, setIsScanning] = useState(false);

  const { data: members } = useQuery<any[]>({
    queryKey: [api.members.list.path],
  });

  const { data: attendanceData, isLoading: loadingAttendance } = useQuery<any[]>({
    queryKey: [api.attendance.list.path, format(selectedDate, "yyyy-MM-dd")],
    queryFn: async () => {
      const res = await fetch(`${api.attendance.list.path}?date=${format(selectedDate, "yyyy-MM-dd")}`);
      if (!res.ok) throw new Error("Failed to fetch attendance");
      return res.json();
    },
  });

  const filteredAttendance = attendanceData?.filter(att => {
    const member = members?.find(m => m.id === att.memberId);
    const age = att.age || member?.age;

    if (filter === 'FIRST_TIMERS') return att.firstTimer;
    if (filter === 'ADULTS') return age !== undefined && age !== null && age >= 18;
    if (filter === 'CHILDREN') return age !== undefined && age !== null && age < 18;
    return true;
  });

  const generatePermanentQR = async () => {
    const domain = window.location.origin;
    // @ts-ignore - branchId exists in app_users but types might be outdated
    const branchId = user?.branchId || 1;
    const url = `${domain}/public-attendance?branchId=${branchId}`;
    const qrDataUrl = await QRCode.toDataURL(url);
    setQrData(qrDataUrl);
  };

  const exportToExcel = () => {
    if (!filteredAttendance || filteredAttendance.length === 0) {
      toast({
        title: "No data to export",
        description: "There are no attendance records for the selected date and filters.",
        variant: "destructive",
      });
      return;
    }

    const exportData = filteredAttendance.map((att) => {
      const member = members?.find((m) => m.id === att.memberId);
      return {
        "Full Name": att.fullName || (member ? `${member.firstName} ${member.lastName}` : "Unknown"),
        "Phone": att.phone || member?.phone || "N/A",
        "Location": att.location || member?.location || "N/A",
        "Age": att.age || member?.age || "N/A",
        "First Timer": att.firstTimer ? "YES" : "NO",
        "Check-in Method": att.checkInMethod,
        "Check-in Time": format(new Date(att.createdAt), "HH:mm:ss"),
        "Date": format(selectedDate, "yyyy-MM-dd"),
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Attendance");
    
    // Auto-size columns
    const maxWidths = Object.keys(exportData[0]).map(key => ({
      wch: Math.max(key.length, ...exportData.map(row => String(row[key as keyof typeof row]).length)) + 2
    }));
    worksheet["!cols"] = maxWidths;

    XLSX.writeFile(workbook, `Attendance_${format(selectedDate, "yyyy-MM-dd")}${filter !== 'ALL' ? `_${filter}` : ''}.xlsx`);
    
    toast({
      title: "Export Successful",
      description: "Attendance list has been exported to Excel.",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Attendance Register</h1>
        <div className="flex items-center gap-4">
          <Dialog open={isScanning} onOpenChange={setIsScanning}>
            <DialogTrigger asChild>
              <Button variant="secondary">
                <Camera className="w-4 h-4 mr-2" />
                Facial Scan
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Facial Attendance Scan</DialogTitle>
              </DialogHeader>
              <FaceRecognition 
                mode="scan-attendance" 
                branchId={(user as any)?.branchId}
                onSuccess={() => {
                  queryClient.invalidateQueries({ queryKey: [api.attendance.list.path] });
                  // Optionally keep scanning or close
                }}
              />
            </DialogContent>
          </Dialog>
          <Button variant="outline" onClick={exportToExcel} disabled={!filteredAttendance?.length}>
            <FileSpreadsheet className="w-4 h-4 mr-2" />
            Export to Excel
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className={cn("w-[240px] justify-start text-left font-normal", !selectedDate && "text-muted-foreground")}>
                <CalendarIcon className="mr-2 h-4 w-4" />
                {selectedDate ? format(selectedDate, "PPP") : <span>Pick a date</span>}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar mode="single" selected={selectedDate} onSelect={(date) => date && setSelectedDate(date)} initialFocus />
            </PopoverContent>
          </Popover>
          <Dialog>
            <DialogTrigger asChild>
              <Button onClick={generatePermanentQR}>
                <QrCode className="w-4 h-4 mr-2" />
                Permanent QR Code
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Permanent Church QR Code</DialogTitle>
              </DialogHeader>
              <div className="flex flex-col items-center p-6 space-y-4">
                {qrData ? (
                  <>
                    <div className="bg-white p-6 border rounded-xl shadow-lg flex flex-col items-center">
                      <img src={qrData} alt="QR Code" className="w-64 h-64" />
                      <p className="mt-4 font-bold text-primary">Scan to Register Attendance</p>
                    </div>
                    <Button className="w-full" onClick={() => {
                      const link = document.createElement('a');
                      link.download = `church-permanent-qr.png`;
                      link.href = qrData;
                      link.click();
                    }}>
                      <Download className="w-4 h-4 mr-2" />
                      Download QR Code
                    </Button>
                  </>
                ) : <Loader2 className="animate-spin" />}
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Attendance Data for {format(selectedDate, "MMMM dd, yyyy")}</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingAttendance ? (
            <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin" /></div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-4 items-center justify-between">
                <div className="flex gap-2 p-1 bg-muted rounded-lg">
                  <Button 
                    variant={filter === 'ALL' ? 'secondary' : 'ghost'} 
                    size="sm" 
                    onClick={() => setFilter('ALL')}
                    className="h-8 text-[10px] font-bold uppercase tracking-wider"
                  >
                    All
                  </Button>
                  <Button 
                    variant={filter === 'FIRST_TIMERS' ? 'secondary' : 'ghost'} 
                    size="sm" 
                    onClick={() => setFilter('FIRST_TIMERS')}
                    className="h-8 text-[10px] font-bold uppercase tracking-wider"
                  >
                    First Timers
                  </Button>
                  <Button 
                    variant={filter === 'ADULTS' ? 'secondary' : 'ghost'} 
                    size="sm" 
                    onClick={() => setFilter('ADULTS')}
                    className="h-8 text-[10px] font-bold uppercase tracking-wider"
                  >
                    Adults
                  </Button>
                  <Button 
                    variant={filter === 'CHILDREN' ? 'secondary' : 'ghost'} 
                    size="sm" 
                    onClick={() => setFilter('CHILDREN')}
                    className="h-8 text-[10px] font-bold uppercase tracking-wider"
                  >
                    Children
                  </Button>
                </div>
                <div className="p-4 bg-primary/5 rounded-lg text-center border">
                  <p className="text-2xl font-bold">{filteredAttendance?.length || 0}</p>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Total {filter === 'ALL' ? '' : filter.replace('_', ' ')} Present</p>
                </div>
              </div>
              
              <div className="border rounded-md">
                <div className="bg-muted/50 p-3 border-b text-xs font-bold grid grid-cols-6 uppercase tracking-wider">
                  <span>Member Name</span>
                  <span>Method</span>
                  <span>Location</span>
                  <span>Age</span>
                  <span>First Timer</span>
                  <span className="text-right">Check-in Time</span>
                </div>
                <div className="divide-y max-h-[500px] overflow-y-auto">
                  {filteredAttendance?.length === 0 ? (
                    <div className="p-12 text-center text-muted-foreground flex flex-col items-center">
                      <UserCheck className="w-12 h-12 mb-2 opacity-20" />
                      <p>No attendance recorded for this criteria</p>
                    </div>
                  ) : (
                    filteredAttendance?.map((att) => {
                      const member = members?.find(m => m.id === att.memberId);
                      return (
                        <div key={att.id} className="p-3 text-sm grid grid-cols-6 items-center hover:bg-muted/30 transition-colors">
                          <div className="flex flex-col">
                            <span className="font-medium">{att.fullName || (member ? `${member.firstName} ${member.lastName}` : "Unknown")}</span>
                            {att.phone && <span className="text-[10px] text-muted-foreground">{att.phone}</span>}
                          </div>
                          <span><span className="bg-primary/10 text-primary px-2 py-0.5 rounded text-[10px] font-bold">{att.checkInMethod}</span></span>
                          <span className="text-muted-foreground">{att.location || "N/A"}</span>
                          <span className="text-muted-foreground">{att.age || member?.age || "N/A"}</span>
                          <span>{att.firstTimer ? <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded text-[10px] font-bold">YES</span> : <span className="text-muted-foreground text-[10px]">NO</span>}</span>
                          <span className="text-muted-foreground text-right">{format(new Date(att.createdAt), "HH:mm:ss")}</span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
