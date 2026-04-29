import { Search, Plus, QrCode, Mail, Phone, MapPin, UserCheck, MoreVertical, FileUp, FileDown, Trash2, Camera, UserSquare } from "lucide-react";
import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import { useMembers, useCreateMember, useLocations, useCreateLocation, useDepartments, useDeleteMember, useBranches } from "@/hooks/use-church-data";
import { useAuth } from "@/hooks/use-auth";
import { DataTableSkeleton } from "@/components/data-table-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertMemberSchema } from "@shared/schema";
import { z } from "zod";
import * as XLSX from "xlsx";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { QRCodeSVG } from "qrcode.react";

import ImportMembers from "@/components/ImportMembers";
import { FaceRecognition } from "@/components/FaceRecognition";

export default function Members() {
  const [search, setSearch] = useState("");
  const { data: members, isLoading } = useMembers();
  const { data: locations } = useLocations();
  const { data: departments } = useDepartments();
  const { data: branches } = useBranches();
  const createMember = useCreateMember();
  const deleteMember = useDeleteMember();
  const createLocation = useCreateLocation();
  const [open, setOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [newLocationOpen, setNewLocationOpen] = useState(false);
  const [newLocationName, setNewLocationName] = useState("");
  const [selectedMemberForFace, setSelectedMemberForFace] = useState<any>(null);

  const form = useForm<z.infer<typeof insertMemberSchema>>({
    resolver: zodResolver(insertMemberSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      age: undefined,
      gender: "MALE",
      maritalStatus: "SINGLE",
      membershipStatus: "ACTIVE",
      address: "",
      locationId: undefined,
      departmentId: undefined,
      branchId: 1,
      joinDate: new Date().toISOString().split('T')[0],
    },
  });

  const onSubmit = (data: z.infer<typeof insertMemberSchema>) => {
    createMember.mutate(data, {
      onSuccess: () => {
        setOpen(false);
        form.reset();
      },
    });
  };

  const handleExport = () => {
    if (!members) return;
    const worksheet = XLSX.utils.json_to_sheet(members.map(m => ({
      'First Name': m.firstName,
      'Last Name': m.lastName,
      'Email': m.email === "N/A" ? "" : m.email,
      'Phone': m.phone,
      'Age': m.age,
      'Gender': m.gender,
      'Marital Status': m.maritalStatus,
      'Join Date': m.joinDate,
      'Status': m.membershipStatus,
      'Address': m.address,
      'Location': m.location || 'N/A',
      'Department': departments?.find(d => d.id === m.departmentId)?.departmentName || 'N/A'
    })));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Members");
    XLSX.writeFile(workbook, "Church_Members.xlsx");
  };

  const handleCreateLocation = () => {
    if (!newLocationName) return;
    createLocation.mutate({ locationName: newLocationName }, {
      onSuccess: () => {
        setNewLocationOpen(false);
        setNewLocationName("");
      }
    });
  };

  const filteredMembers = useMemo(() => {
    if (!members) return [];
    const s = search.toLowerCase();
    return members.filter(m => 
      m.firstName.toLowerCase().includes(s) || 
      m.lastName.toLowerCase().includes(s) || 
      m.email?.toLowerCase().includes(s) ||
      m.phone?.includes(s)
    );
  }, [members, search]);

  const registrationUrl = `${window.location.origin}/public-attendance`;

  const { toast } = useToast();
  const [importing, setImporting] = useState(false);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setImporting(true);
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json(worksheet);

        const res = await apiRequest("POST", "/api/members/bulk-import", { data: json });
        const result = await res.json();
        
        toast({
          title: "Import Successful",
          description: `Successfully imported ${result.count} members.`,
        });
        queryClient.invalidateQueries({ queryKey: ["/api/members"] });
      } catch (error) {
        toast({
          title: "Import Failed",
          description: "There was an error processing the Excel file.",
          variant: "destructive"
        });
      } finally {
        setImporting(false);
        event.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const [selectedMember, setSelectedMember] = useState<any>(null);
  const [viewDetailsOpen, setViewDetailsOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<any>(null);

  const editForm = useForm<z.infer<typeof insertMemberSchema>>({
    resolver: zodResolver(insertMemberSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      age: undefined,
      gender: "MALE",
      maritalStatus: "SINGLE",
      membershipStatus: "ACTIVE",
      address: "",
      locationId: undefined,
      departmentId: undefined,
      branchId: 1,
      joinDate: new Date().toISOString().split('T')[0],
    },
  });

  const onEditSubmit = (data: z.infer<typeof insertMemberSchema>) => {
    if (!editingMember) return;
    apiRequest("PUT", `/api/members/${editingMember.id}`, data)
      .then(() => {
        setEditOpen(false);
        queryClient.invalidateQueries({ queryKey: ["/api/members"] });
        toast({ title: "Success", description: "Member updated successfully" });
      })
      .catch(() => {
        toast({ title: "Error", description: "Failed to update member", variant: "destructive" });
      });
  };

  const handleEdit = (member: any) => {
    setEditingMember(member);
    editForm.reset({
      firstName: member.firstName,
      lastName: member.lastName,
      email: member.email === "N/A" ? "" : (member.email || ""),
      phone: member.phone === "N/A" ? "" : (member.phone || ""),
      age: member.age || undefined,
      gender: member.gender,
      maritalStatus: member.maritalStatus,
      membershipStatus: member.membershipStatus,
      address: member.address || "",
      location: member.location || "",
      locationId: member.locationId || undefined,
      departmentId: member.departmentId || undefined,
      branchId: member.branchId || 1,
      joinDate: member.joinDate || new Date().toISOString().split('T')[0],
    });
    setEditOpen(true);
  };

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight font-display bg-gradient-to-r from-primary to-blue-600 bg-clip-text text-transparent italic">Members</h2>
          <p className="text-muted-foreground text-sm mt-1">Nurturing and managing your church family.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="rounded-full px-4" onClick={handleExport}>
            <FileDown className="w-3.5 h-3.5 mr-1.5" />
            Export Data
          </Button>
          <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="rounded-full px-4">
                <FileUp className="w-3.5 h-3.5 mr-1.5" />
                Import
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] rounded-2xl">
              <ImportMembers />
            </DialogContent>
          </Dialog>
          <Dialog open={qrOpen} onOpenChange={setQrOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="rounded-full px-4">
                <QrCode className="w-3.5 h-3.5 mr-1.5" />
                Reg QR
              </Button>
            </DialogTrigger>
            <DialogContent className="rounded-2xl">
              <DialogHeader>
                <DialogTitle className="text-xl">Registration QR Code</DialogTitle>
              </DialogHeader>
              <div className="flex flex-col items-center p-6 space-y-4 text-center">
                <div className="p-4 bg-white rounded-2xl shadow-xl border-4 border-primary/5">
                  <QRCodeSVG value={registrationUrl} size={180} />
                </div>
                <div className="space-y-1">
                  <p className="font-bold text-base">Self-Registration</p>
                  <p className="text-xs text-muted-foreground">New members can scan this to instantly join our database.</p>
                </div>
                <Button size="sm" className="w-full rounded-full font-bold shadow-lg shadow-primary/20" onClick={() => window.print()}>Print Code</Button>
              </div>
            </DialogContent>
          </Dialog>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="rounded-full px-5 font-bold shadow-lg shadow-primary/20 hover:scale-105 transition-all">
                <Plus className="w-4 h-4 mr-1.5" />
                Add Member
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl p-6">
              <DialogHeader className="flex flex-col items-center">
                <img src="/src/assets/logo.jpg" alt="Logo" className="h-20 w-auto mb-4" />
                <DialogTitle className="text-2xl font-display mb-2 italic">Add New Member</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="firstName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-semibold">First Name</FormLabel>
                          <FormControl><Input {...field} className="h-10 text-sm rounded-lg" placeholder="John" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="lastName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-semibold">Last Name</FormLabel>
                          <FormControl><Input {...field} className="h-10 text-sm rounded-lg" placeholder="Doe" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-semibold">Email</FormLabel>
                          <FormControl><Input {...field} type="email" value={field.value ?? ""} className="h-10 text-sm rounded-lg" placeholder="john.doe@example.com" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="phone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-semibold">Phone Number</FormLabel>
                          <FormControl><Input {...field} value={field.value ?? ""} maxLength={10} className="h-10 text-sm rounded-lg" placeholder="0241234567" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <FormField
                      control={form.control}
                      name="age"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-semibold">Age</FormLabel>
                          <FormControl><Input {...field} type="number" value={field.value ?? ""} className="h-10 text-sm rounded-lg" onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : undefined)} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="gender"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-semibold">Gender</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl><SelectTrigger className="h-10 rounded-lg"><SelectValue /></SelectTrigger></FormControl>
                            <SelectContent className="rounded-lg">
                              <SelectItem value="MALE">Male</SelectItem>
                              <SelectItem value="FEMALE">Female</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="maritalStatus"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-semibold">Status</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value ?? "SINGLE"}>
                            <FormControl><SelectTrigger className="h-10 rounded-lg"><SelectValue /></SelectTrigger></FormControl>
                            <SelectContent className="rounded-lg">
                              <SelectItem value="SINGLE">Single</SelectItem>
                              <SelectItem value="MARRIED">Married</SelectItem>
                              <SelectItem value="DIVORCED">Divorced</SelectItem>
                              <SelectItem value="WIDOWED">Widowed</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="location"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-semibold">Location</FormLabel>
                          <FormControl><Input {...field} value={field.value ?? ""} className="h-10 text-sm rounded-lg" placeholder="Accra" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="joinDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-semibold">Join Date</FormLabel>
                          <FormControl><Input {...field} type="date" value={field.value ?? ""} className="h-10 text-sm rounded-lg" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="departmentId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-semibold">Department</FormLabel>
                          <Select onValueChange={(val) => field.onChange(parseInt(val))} value={field.value?.toString()}>
                            <FormControl><SelectTrigger className="h-10 rounded-lg"><SelectValue placeholder="Select department" /></SelectTrigger></FormControl>
                            <SelectContent className="rounded-lg">
                              {departments?.map(d => (
                                <SelectItem key={d.id} value={d.id.toString()}>{d.departmentName}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-4">
                    <FormField
                      control={form.control}
                      name="branchId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-semibold">Branch</FormLabel>
                          <Select onValueChange={(val) => field.onChange(parseInt(val))} value={field.value?.toString()}>
                            <FormControl><SelectTrigger className="h-10 rounded-lg"><SelectValue placeholder="Select branch" /></SelectTrigger></FormControl>
                            <SelectContent className="rounded-lg">
                              {branches?.map((b: any) => (
                                <SelectItem key={b.id} value={b.id.toString()}>{b.branchName}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <Button type="submit" className="w-full h-11 rounded-full text-base font-bold shadow-xl shadow-primary/30" disabled={createMember.isPending}>
                    {createMember.isPending ? "Saving..." : "Register Member"}
                  </Button>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Dialog open={!!selectedMemberForFace} onOpenChange={(open) => !open && setSelectedMemberForFace(null)}>
        <DialogContent className="max-w-md rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-display italic">Face Enrollment</DialogTitle>
            <DialogDescription>
              Capture the member's face for biometric identification.
            </DialogDescription>
          </DialogHeader>
          {selectedMemberForFace && (
            <FaceRecognition 
              mode="enroll" 
              memberId={selectedMemberForFace.id} 
              onSuccess={() => {
                queryClient.invalidateQueries({ queryKey: ["/api/members"] });
                setSelectedMemberForFace(null);
              }} 
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={viewDetailsOpen} onOpenChange={setViewDetailsOpen}>
        <DialogContent className="max-w-md rounded-3xl p-8">
          <DialogHeader>
            <DialogTitle className="text-3xl font-display italic">Member Details</DialogTitle>
          </DialogHeader>
          {selectedMember && (
            <div className="space-y-6 py-4">
              <div className="flex items-center gap-6">
                <Avatar className="h-20 w-20 border-4 border-primary/10 shadow-xl">
                  <AvatarFallback className="text-2xl font-black bg-gradient-to-br from-primary to-blue-700 text-white">
                    {selectedMember.firstName[0]}{selectedMember.lastName[0]}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="text-2xl font-bold">{selectedMember.firstName} {selectedMember.lastName}</h3>
                  <Badge className="mt-1">{selectedMember.membershipStatus}</Badge>
                </div>
              </div>
              <div className="grid gap-4 bg-muted/30 p-6 rounded-2xl">
                <div className="flex justify-between border-b border-muted py-2">
                  <span className="text-muted-foreground font-medium">Gender</span>
                  <span className="font-bold">{selectedMember.gender}</span>
                </div>
                <div className="flex justify-between border-b border-muted py-2">
                  <span className="text-muted-foreground font-medium">Phone</span>
                  <span className="font-bold">{selectedMember.phone || "N/A"}</span>
                </div>
                <div className="flex justify-between border-b border-muted py-2">
                  <span className="text-muted-foreground font-medium">Email</span>
                  <span className="font-bold text-xs">{selectedMember.email || "N/A"}</span>
                </div>
                <div className="flex justify-between border-b border-muted py-2">
                  <span className="text-muted-foreground font-medium">Location</span>
                  <span className="font-bold">{selectedMember.location || 'N/A'}</span>
                </div>
                <div className="flex justify-between border-b border-muted py-2">
                  <span className="text-muted-foreground font-medium">Join Date</span>
                  <span className="font-bold">{selectedMember.joinDate}</span>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl p-8">
          <DialogHeader>
            <DialogTitle className="text-3xl font-display mb-4 italic">Edit Member</DialogTitle>
          </DialogHeader>
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-6">
              <div className="grid grid-cols-2 gap-6">
                <FormField
                  control={editForm.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">First Name</FormLabel>
                      <FormControl><Input {...field} className="h-12 text-base rounded-xl" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="lastName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Last Name</FormLabel>
                      <FormControl><Input {...field} className="h-12 text-base rounded-xl" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-6">
                <FormField
                  control={editForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Email</FormLabel>
                      <FormControl><Input {...field} type="email" value={field.value ?? ""} className="h-12 text-base rounded-xl" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Phone Number</FormLabel>
                      <FormControl><Input {...field} value={field.value ?? ""} maxLength={10} className="h-12 text-base rounded-xl" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-3 gap-6">
                <FormField
                  control={editForm.control}
                  name="age"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Age</FormLabel>
                      <FormControl><Input {...field} type="number" value={field.value ?? ""} className="h-12 text-base rounded-xl" onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : undefined)} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="gender"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Gender</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger className="h-12 rounded-xl"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="MALE">Male</SelectItem>
                          <SelectItem value="FEMALE">Female</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="maritalStatus"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Status</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value ?? "SINGLE"}>
                        <FormControl><SelectTrigger className="h-12 rounded-xl"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="SINGLE">Single</SelectItem>
                          <SelectItem value="MARRIED">Married</SelectItem>
                          <SelectItem value="DIVORCED">Divorced</SelectItem>
                          <SelectItem value="WIDOWED">Widowed</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-6">
                <FormField
                  control={editForm.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Location</FormLabel>
                      <FormControl><Input {...field} value={field.value ?? ""} className="h-12 text-base rounded-xl" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="joinDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Join Date</FormLabel>
                      <FormControl><Input {...field} type="date" value={field.value ?? ""} className="h-12 text-base rounded-xl" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-6">
                <FormField
                  control={editForm.control}
                  name="departmentId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Department</FormLabel>
                      <Select onValueChange={(val) => field.onChange(parseInt(val))} value={field.value?.toString()}>
                        <FormControl><SelectTrigger className="h-12 rounded-xl"><SelectValue placeholder="Select department" /></SelectTrigger></FormControl>
                        <SelectContent className="rounded-xl">
                          {departments?.map(d => (
                            <SelectItem key={d.id} value={d.id.toString()}>{d.departmentName}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <Button type="submit" className="w-full h-14 rounded-full text-xl font-extrabold shadow-2xl shadow-primary/30">
                Update Member
              </Button>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Card className="rounded-3xl border-none shadow-2xl shadow-black/5 overflow-hidden bg-white/50 backdrop-blur-md">
        <div className="p-6 bg-gradient-to-r from-muted/30 to-background flex flex-col md:flex-row gap-4 items-center border-b">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input 
              placeholder="Search by name, email or phone..." 
              className="pl-12 h-14 rounded-2xl bg-background border-none shadow-inner text-lg"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center px-6 h-14 bg-primary text-primary-foreground rounded-2xl text-lg font-bold shadow-lg shadow-primary/20">
            {filteredMembers.length} <span className="ml-2 font-normal opacity-90 text-sm uppercase tracking-wider">Active Members</span>
          </div>
        </div>
        <CardContent className="p-0">
          {isLoading ? (
            <DataTableSkeleton />
          ) : (
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow className="hover:bg-transparent border-none">
                  <TableHead className="font-bold text-base h-16 pl-8">MEMBER PROFILE</TableHead>
                  <TableHead className="font-bold text-base h-16">CONTACT INFO</TableHead>
                  <TableHead className="font-bold text-base h-16">LOCATION & STATUS</TableHead>
                  <TableHead className="w-[80px] h-16"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMembers.map((member) => (
                  <TableRow key={member.id} className="group hover:bg-muted/20 transition-all duration-300 border-b border-muted/30 last:border-none">
                    <TableCell className="py-6 pl-8">
                      <div className="flex items-center gap-5">
                        <Avatar className="h-14 w-14 border-4 border-background shadow-lg transition-transform group-hover:scale-110">
                          <AvatarFallback className="text-lg font-extrabold bg-gradient-to-br from-primary to-blue-700 text-white">
                            {member.firstName[0]}{member.lastName[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div className="space-y-1">
                          <div className="text-lg font-bold group-hover:text-primary transition-colors">{member.firstName} {member.lastName}</div>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="bg-muted/50 border-none px-3 font-semibold uppercase text-[10px] tracking-widest">{member.gender}</Badge>
                            <span className="text-xs text-muted-foreground">{member.age} years old</span>
                            {member.faceId && <Badge variant="secondary" className="bg-green-100 text-green-700 border-none text-[10px] font-bold">Biometric</Badge>}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-6">
                      <div className="space-y-2">
                        <div className="flex items-center gap-3 text-sm font-medium">
                          <div className="p-1.5 bg-green-50 text-green-600 rounded-lg"><Phone className="w-3.5 h-3.5" /></div>
                          {member.phone}
                        </div>
                        <div className="flex items-center gap-3 text-sm text-muted-foreground italic">
                          <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg"><Mail className="w-3.5 h-3.5" /></div>
                          {member.email}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-6">
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 text-sm font-semibold">
                          <MapPin className="w-4 h-4 text-primary" />
                          {member.location || 'N/A'}
                        </div>
                        <Badge 
                          className={cn(
                            "rounded-full px-4 py-1 text-[10px] font-bold tracking-tighter uppercase",
                            member.membershipStatus === 'ACTIVE' 
                              ? "bg-green-100 text-green-700 border-green-200" 
                              : "bg-red-100 text-red-700 border-red-200"
                          )}
                          variant="outline"
                        >
                          {member.membershipStatus}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="py-6 pr-8">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-10 w-10 rounded-full hover:bg-muted"><MoreVertical className="w-5 h-5" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="rounded-2xl p-2 shadow-2xl border-none min-w-[160px]">
                          <DropdownMenuItem onClick={() => handleEdit(member)} className="font-bold p-3 rounded-xl focus:bg-primary/10">
                            <Plus className="w-4 h-4 mr-3 text-primary rotate-45" />
                            Edit Member
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { setSelectedMember(member); setViewDetailsOpen(true); }} className="font-bold p-3 rounded-xl focus:bg-primary/10">
                            <UserCheck className="w-4 h-4 mr-3 text-primary" />
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setSelectedMemberForFace(member)} className="font-bold p-3 rounded-xl focus:bg-primary/10">
                            {member.faceId ? <UserSquare className="w-4 h-4 mr-3 text-green-600" /> : <Camera className="w-4 h-4 mr-3 text-primary" />}
                            {member.faceId ? "Update Face" : "Enroll Face"}
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => deleteMember.mutate(member.id)} className="text-destructive font-bold p-3 rounded-xl focus:bg-destructive/10">
                            <Trash2 className="w-4 h-4 mr-3" />
                            Remove Member
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
