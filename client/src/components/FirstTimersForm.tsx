import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertFirstTimerSchema } from "@shared/schema";
import { useMutation } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

export default function FirstTimersForm({ branchId, onComplete }: { branchId: number, onComplete?: () => void }) {
  const { toast } = useToast();
  const form = useForm({
    resolver: zodResolver(insertFirstTimerSchema),
    defaultValues: {
      branchId,
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      age: undefined,
      gender: "MALE",
      maritalStatus: "SINGLE",
      location: "",
      department: "",
      status: "ACTIVE",
      dateJoined: new Date().toISOString().split('T')[0],
      contactPerson: "",
      receivedChrist: false,
      baptizedByImmersion: false,
      regularChurchWorship: false,
      wantsToJoin: false,
      improvementSuggestions: "",
      prayerRequests: "",
    }
  });

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch("/api/first-timers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Form Submitted", description: "Thank you for joining us today!" });
      form.reset();
      if (onComplete) onComplete();
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  });

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader className="flex flex-col items-center">
        <img src="/src/assets/logo.jpg" alt="Logo" className="h-24 w-auto mb-4" />
        <CardTitle>First Timers Information Form</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>First Name</Label>
              <Input {...form.register("firstName")} required />
            </div>
            <div className="space-y-2">
              <Label>Last Name</Label>
              <Input {...form.register("lastName")} required />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Email</Label>
              <Input type="email" {...form.register("email")} />
            </div>
            <div className="space-y-2">
              <Label>Phone Number</Label>
              <Input {...form.register("phone")} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Age</Label>
              <Input type="number" {...form.register("age", { valueAsNumber: true })} />
            </div>
            <div className="space-y-2">
              <Label>Gender</Label>
              <Select onValueChange={(v) => form.setValue("gender", v as any)} defaultValue="MALE">
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MALE">Male</SelectItem>
                  <SelectItem value="FEMALE">Female</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Marital Status</Label>
              <Select onValueChange={(v) => form.setValue("maritalStatus", v as any)} defaultValue="SINGLE">
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SINGLE">Single</SelectItem>
                  <SelectItem value="MARRIED">Married</SelectItem>
                  <SelectItem value="DIVORCED">Divorced</SelectItem>
                  <SelectItem value="WIDOWED">Widowed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Location</Label>
            <Input {...form.register("location")} />
          </div>

          <div className="space-y-2">
            <Label>Department Interested In</Label>
            <Input {...form.register("department")} />
          </div>

          <div className="space-y-2">
            <Label>Contact Person in Church (Name/Phone)</Label>
            <Input {...form.register("contactPerson")} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="flex items-center space-x-2">
              <Checkbox id="receivedChrist" onCheckedChange={(checked) => form.setValue("receivedChrist", !!checked)} />
              <label htmlFor="receivedChrist" className="text-sm">Received Christ as Saviour?</label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox id="baptizedByImmersion" onCheckedChange={(checked) => form.setValue("baptizedByImmersion", !!checked)} />
              <label htmlFor="baptizedByImmersion" className="text-sm">Baptized by immersion?</label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox id="regularChurchWorship" onCheckedChange={(checked) => form.setValue("regularChurchWorship", !!checked)} />
              <label htmlFor="regularChurchWorship" className="text-sm">Regularly worship at a church?</label>
            </div>
            <div className="flex items-center space-x-2 p-2 bg-primary/5 rounded border border-primary/20">
              <Checkbox id="wantsToJoin" onCheckedChange={(checked) => form.setValue("wantsToJoin", !!checked)} />
              <label htmlFor="wantsToJoin" className="text-sm font-bold">Do you want to join this church?</label>
            </div>
          </div>

          <div className="space-y-2">
            <Label>How can we improve the service?</Label>
            <Textarea {...form.register("improvementSuggestions")} />
          </div>

          <div className="space-y-2">
            <Label>Prayer Requests</Label>
            <Textarea {...form.register("prayerRequests")} />
          </div>

          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Submit Form
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
