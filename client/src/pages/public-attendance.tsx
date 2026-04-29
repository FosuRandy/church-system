import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { insertMemberSchema } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Loader2, CheckCircle2, Church, AlertCircle } from "lucide-react";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLocations, useBranches } from "@/hooks/use-church-data";
import FirstTimersForm from "@/components/FirstTimersForm";
import { Textarea } from "@/components/ui/textarea";

export default function PublicAttendance() {
  const { toast } = useToast();
  const [submitted, setSubmitted] = useState(false);
  const [mode, setMode] = useState<'MEMBER' | 'ATTENDANCE' | 'FIRST_TIMER'>('MEMBER');
  const [sessionExpired, setSessionExpired] = useState(false);
  
  const searchParams = new URLSearchParams(window.location.search);
  const branchId = searchParams.get("branchId");

  useEffect(() => {
    if (branchId) {
      setMode('ATTENDANCE');
    }
  }, [branchId]);

  const { data: locations } = useLocations();
  const { data: branches } = useBranches();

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
      branchId: branchId ? parseInt(branchId) : 1,
    },
  });

  const attendanceForm = useForm({
    defaultValues: {
      fullName: "",
      phone: "",
      location: "",
      age: "",
      firstTimer: false,
    }
  });

  const checkInMutation = useMutation({
    mutationFn: async (values: any) => {
      console.log("Submitting attendance with values:", values);
      const res = await fetch("/api/attendance/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          age: (values.age !== undefined && values.age !== "") ? parseInt(values.age) : null,
          branchId: branchId ? parseInt(branchId) : 1,
          method: "QR"
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to record attendance");
      }
      return res.json();
    },
    onSuccess: () => {
      setSubmitted(true);
      toast({ title: "Success", description: "Attendance recorded! Welcome to our service." });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const registrationMutation = useMutation({
    mutationFn: async (values: z.infer<typeof insertMemberSchema>) => {
      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to register");
      }
      return res.json();
    },
    onSuccess: () => {
      setSubmitted(true);
      toast({ title: "Success", description: "Registration successful! Welcome to our church family." });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  if (sessionExpired) {
    return (
      <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4 text-center">
        <Card className="w-full max-w-md py-12 shadow-xl border-t-4 border-t-destructive">
          <CardContent className="space-y-6">
            <div className="flex justify-center">
              <div className="h-24 w-24 bg-red-100 rounded-full flex items-center justify-center">
                <AlertCircle className="h-12 w-12 text-red-600" />
              </div>
            </div>
            <div className="space-y-2">
              <h2 className="text-3xl font-bold">Session Expired</h2>
              <p className="text-muted-foreground">The attendance registration period for this service has ended. Please contact the usher for manual registration.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4 text-center">
        <Card className="w-full max-w-md py-12 shadow-xl border-t-4 border-t-primary">
          <CardContent className="space-y-6">
            <div className="flex justify-center">
              <div className="h-24 w-24 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle2 className="h-12 w-12 text-green-600" />
              </div>
            </div>
            <div className="space-y-2">
              <h2 className="text-3xl font-bold">{mode === 'ATTENDANCE' ? 'Check-in Successful!' : 'Registration Successful!'}</h2>
              <p className="text-muted-foreground">{mode === 'ATTENDANCE' ? 'Thank you for joining our service. God bless you!' : 'Thank you for joining our church family. We are happy to have you with us!'}</p>
            </div>
            <Button onClick={() => setSubmitted(false)} variant="outline" className="mt-4">
              {mode === 'ATTENDANCE' ? 'Submit Another Check-in' : 'Register Another Member'}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl shadow-2xl border-t-4 border-t-primary overflow-hidden">
        <CardHeader className="text-center bg-primary/5 pb-8 border-b">
          <div className="flex justify-center mb-4">
            <div className="p-3 bg-primary rounded-xl">
              <Church className="w-8 h-8 text-primary-foreground" />
            </div>
          </div>
          <CardTitle className="text-3xl font-bold text-primary">
            {mode === 'ATTENDANCE' ? 'Service Attendance' : 'Member Registration'}
          </CardTitle>
          <CardDescription className="text-lg">
            {mode === 'ATTENDANCE' 
              ? 'Please provide your details to record your attendance.' 
              : 'Join our church family by providing your details below.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-8">
            {mode === 'ATTENDANCE' ? (
              <Form {...attendanceForm}>
                <form onSubmit={attendanceForm.handleSubmit((data) => checkInMutation.mutate(data))} className="space-y-6">
                  <div className="flex justify-center mb-4">
                    <Button 
                      type="button" 
                      variant="outline" 
                      className="w-full h-12 text-primary font-bold border-primary hover:bg-primary/5"
                      onClick={() => setMode('FIRST_TIMER')}
                    >
                      First Timers Form
                    </Button>
                  </div>
                <FormField
                  control={attendanceForm.control}
                  name="fullName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl><Input placeholder="Your full name" className="h-12" {...field} required /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={attendanceForm.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number</FormLabel>
                      <FormControl><Input placeholder="Phone number" className="h-12" {...field} required /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={attendanceForm.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Location / Residence</FormLabel>
                      <FormControl><Textarea placeholder="E.g. Madina, Accra" className="min-h-[100px]" {...field} required /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <FormLabel className="text-sm font-bold">Age</FormLabel>
                      <Input 
                        placeholder="Your age" 
                        type="number" 
                        className="h-12"
                        value={attendanceForm.watch("age") || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          attendanceForm.setValue("age", val, { shouldValidate: true, shouldDirty: true });
                        }}
                      />
                    </div>
                    <div className="flex flex-row items-center justify-between rounded-xl border p-4 h-12 mt-8 bg-white dark:bg-slate-900 cursor-pointer" onClick={() => attendanceForm.setValue("firstTimer", !attendanceForm.watch("firstTimer"))}>
                      <FormLabel className="text-base font-bold cursor-pointer">First Timer?</FormLabel>
                      <input
                        type="checkbox"
                        className="h-6 w-6 rounded border-slate-300 text-primary focus:ring-primary cursor-pointer accent-primary"
                        checked={attendanceForm.watch("firstTimer") === true}
                        onChange={(e) => {
                          e.stopPropagation();
                          attendanceForm.setValue("firstTimer", e.target.checked);
                        }}
                      />
                    </div>
                  </div>
                <Button 
                  type="submit" 
                  className="w-full h-14 text-xl font-bold rounded-xl shadow-lg hover:shadow-xl transition-all mt-4" 
                  disabled={checkInMutation.isPending}
                >
                  {checkInMutation.isPending ? <Loader2 className="mr-2 h-6 w-6 animate-spin" /> : "Submit Attendance"}
                </Button>
              </form>
            </Form>
          ) : mode === 'FIRST_TIMER' ? (
            <FirstTimersForm branchId={branchId ? parseInt(branchId) : 1} onComplete={() => setSubmitted(true)} />
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit((data) => registrationMutation.mutate(data))} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>First Name</FormLabel>
                      <FormControl><Input placeholder="First name" className="h-12" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="lastName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Last Name</FormLabel>
                      <FormControl><Input placeholder="Last name" className="h-12" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email (Optional)</FormLabel>
                      <FormControl><Input placeholder="email@example.com" className="h-12" {...field} type="email" value={field.value ?? ""} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number</FormLabel>
                      <FormControl><Input placeholder="Phone number" className="h-12" {...field} value={field.value ?? ""} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <FormField
                  control={form.control}
                  name="age"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Age</FormLabel>
                      <FormControl><Input placeholder="Age" className="h-12" {...field} type="number" value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : undefined)} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="gender"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Gender</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger className="h-12"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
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
                      <FormLabel>Marital Status</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value ?? "SINGLE"}>
                        <FormControl><SelectTrigger className="h-12"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="branchId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Branch</FormLabel>
                      <Select onValueChange={(val) => field.onChange(val ? parseInt(val) : undefined)} value={field.value?.toString()}>
                        <FormControl><SelectTrigger className="h-12"><SelectValue placeholder="Select branch" /></SelectTrigger></FormControl>
                        <SelectContent>
                          {branches?.map((b: any) => (
                            <SelectItem key={b.id} value={b.id.toString()}>{b.branchName}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="joinDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Join Date</FormLabel>
                      <FormControl><Input {...field} type="date" className="h-12" value={field.value ?? ""} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Address / Landmark</FormLabel>
                      <FormControl><Input placeholder="E.g. Near the main road" className="h-12" {...field} value={field.value ?? ""} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <div className="grid grid-cols-1 gap-6">
                <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Location / Residence</FormLabel>
                      <FormControl><Textarea placeholder="E.g. Madina, Accra" className="min-h-[100px]" {...field} value={field.value ?? ""} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <Button 
                type="submit" 
                className="w-full h-14 text-xl font-bold rounded-xl shadow-lg hover:shadow-xl transition-all mt-4" 
                disabled={registrationMutation.isPending}
              >
                {registrationMutation.isPending ? <Loader2 className="mr-2 h-6 w-6 animate-spin" /> : "Complete Registration"}
              </Button>
            </form>
          </Form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
