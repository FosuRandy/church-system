import { useDepartments, useCreateDepartment, useMembers, useDeleteDepartment, useUpdateMember } from "@/hooks/use-church-data";
import { useAuth } from "@/hooks/use-auth";
import { DataTableSkeleton } from "@/components/data-table-skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Building2, Plus, Users, Trash2, UserMinus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertDepartmentSchema } from "@shared/schema";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";

export default function Departments() {
  const { data: departments, isLoading } = useDepartments();
  const { data: members } = useMembers();
  const createDepartment = useCreateDepartment();
  const deleteDepartment = useDeleteDepartment();
  const updateMember = useUpdateMember();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const form = useForm<z.infer<typeof insertDepartmentSchema>>({
    resolver: zodResolver(insertDepartmentSchema),
    defaultValues: {
      departmentName: "",
      description: "",
      leaderMemberId: undefined,
    },
  });

  const [selectedDeptId, setSelectedDeptId] = useState<number | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);

  const onSubmit = (data: z.infer<typeof insertDepartmentSchema>) => {
    createDepartment.mutate({ ...data, leaderMemberId: data.leaderMemberId ? Number(data.leaderMemberId) : null }, {
      onSuccess: () => {
        setOpen(false);
        form.reset();
      },
    });
  };

  const handleRemoveMember = (memberId: number) => {
    updateMember.mutate({ id: memberId, data: { departmentId: null } }, {
      onSuccess: () => {
        toast({ title: "Success", description: "Member removed from department" });
      }
    });
  };

  const deptMembers = members?.filter(m => m.departmentId === selectedDeptId) || [];

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-4xl font-extrabold tracking-tight font-display bg-gradient-to-r from-primary to-blue-600 bg-clip-text text-transparent">Departments</h2>
          <p className="text-muted-foreground mt-1 text-lg">Manage church ministries and specialized groups.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="shadow-xl shadow-primary/20 hover:scale-105 transition-transform px-6 py-6 h-auto text-base">
              <Plus className="w-5 h-5 mr-2" />
              Add Department
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle className="text-2xl">Create Department</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 pt-4">
                <FormField
                  control={form.control}
                  name="departmentName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Department Name</FormLabel>
                      <FormControl><Input {...field} className="h-12 text-base" placeholder="e.g. Choir, Media, Protocol" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Description</FormLabel>
                      <FormControl><Textarea {...field} value={field.value ?? ""} className="min-h-[120px] text-base" placeholder="Describe the purpose of this department..." /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="leaderMemberId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-semibold">Department Leader</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value?.toString()}>
                        <FormControl>
                          <SelectTrigger className="h-12 text-base">
                            <SelectValue placeholder="Select a leader" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {members?.map((member) => (
                            <SelectItem key={member.id} value={member.id.toString()}>
                              {member.firstName} {member.lastName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full h-12 text-lg font-bold" disabled={createDepartment.isPending}>
                  {createDepartment.isPending ? "Creating..." : "Create Department"}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl">
              {departments?.find(d => d.id === selectedDeptId)?.departmentName} Members
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            {deptMembers.length > 0 ? (
              <div className="divide-y border rounded-lg overflow-hidden">
                {deptMembers.map(member => (
                  <div key={member.id} className="p-4 flex items-center justify-between hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold">
                        {member.firstName[0]}{member.lastName[0]}
                      </div>
                      <div>
                        <div className="font-semibold">{member.firstName} {member.lastName}</div>
                        <div className="text-sm text-muted-foreground">{member.phone}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{member.membershipStatus}</Badge>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive hover:bg-destructive/10">
                            <UserMinus className="w-4 h-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Remove from Department?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to remove {member.firstName} {member.lastName} from this department?
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleRemoveMember(member.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                              Remove
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground border-2 border-dashed rounded-lg">
                No members found in this department.
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {isLoading ? (
        <DataTableSkeleton />
      ) : (
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {departments?.map((dept) => {
            const leader = members?.find(m => m.id === dept.leaderMemberId);
            const memberCount = members?.filter(m => m.departmentId === dept.id).length || 0;
            return (
              <Card key={dept.id} className="group relative overflow-hidden border-border/60 hover:border-primary/50 hover:shadow-2xl hover:shadow-primary/5 transition-all duration-500 rounded-2xl bg-card/50 backdrop-blur-sm">
                <div className="absolute top-0 left-0 w-1 h-full bg-primary transform scale-y-0 group-hover:scale-y-100 transition-transform duration-500" />
                <CardHeader className="flex flex-row items-start justify-between pb-2">
                  <div className="space-y-1">
                    <CardTitle className="text-2xl font-bold font-display group-hover:text-primary transition-colors">{dept.departmentName}</CardTitle>
                    <Badge variant="secondary" className="font-semibold">{memberCount} {memberCount === 1 ? 'Member' : 'Members'}</Badge>
                  </div>
                  <div className="flex gap-2">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" className="text-destructive opacity-0 group-hover:opacity-100 transition-opacity">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Department?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Are you sure you want to delete the {dept.departmentName} department? This action cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => deleteDepartment.mutate(dept.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                    <div className="p-3 bg-primary/10 rounded-xl group-hover:bg-primary group-hover:text-primary-foreground transition-all duration-500 shadow-inner">
                      <Building2 className="w-6 h-6" />
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-4">
                  <p className="text-muted-foreground mb-6 line-clamp-2 text-base leading-relaxed h-[3rem]">
                    {dept.description || "Building and nurturing the body of Christ through dedicated ministry."}
                  </p>
                  <div className="flex items-center justify-between pt-4 border-t border-border/40">
                    <div className="flex items-center gap-2">
                      {leader ? (
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-bold ring-2 ring-background">
                            {leader.firstName[0]}{leader.lastName[0]}
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Leader</p>
                            <p className="text-sm font-semibold truncate max-w-[120px]">{leader.firstName} {leader.lastName}</p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-muted/50 flex items-center justify-center">
                            <Users className="w-4 h-4 text-muted-foreground/50" />
                          </div>
                          <p className="text-sm text-muted-foreground italic">No leader assigned</p>
                        </div>
                      )}
                    </div>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="text-primary font-bold hover:bg-primary/10 group/btn rounded-full px-4"
                      onClick={() => {
                        setSelectedDeptId(dept.id);
                        setViewDialogOpen(true);
                      }}
                    >
                      View All
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
