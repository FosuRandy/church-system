import { useBranches, useCreateBranch } from "@/hooks/use-church-data";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertBranchSchema } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { Building2, Plus, Loader2, Edit, Trash2, Eye } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { useLocation } from "wouter";
import { useState } from "react";
import { queryClient } from "@/lib/queryClient";

export default function BranchesPage() {
  const { data: branches, isLoading } = useBranches();
  const [_, setLocation] = useLocation();
  const createBranch = useCreateBranch();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState<any>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const form = useForm({
    resolver: zodResolver(insertBranchSchema),
    defaultValues: {
      branchName: "",
      location: "",
    },
  });

  const editForm = useForm({
    resolver: zodResolver(insertBranchSchema),
    defaultValues: {
      branchName: "",
      location: "",
    },
  });

  const [credentials, setCredentials] = useState<any>(null);

  const onSubmit = async (data: any) => {
    try {
      const { branchName, location } = data;
      const response = await createBranch.mutateAsync({ branchName, location });
      setCredentials(response.adminCredentials);
      toast({ title: "Success", description: "Branch created successfully" });
      form.reset();
      queryClient.invalidateQueries({ queryKey: ["/api/branches"] });
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message || "Failed to create branch. Please ensure the branch name is unique.";
      toast({ 
        title: "Error", 
        description: errorMessage, 
        variant: "destructive" 
      });
    }
  };

  const onEdit = async (data: any) => {
    if (!adminPassword) {
      toast({ title: "Error", description: "Admin password is required", variant: "destructive" });
      return;
    }
    setIsProcessing(true);
    try {
      const res = await fetch(`/api/branches/${selectedBranch.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, password: adminPassword }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to update branch");
      }
      toast({ title: "Success", description: "Branch updated successfully" });
      setEditOpen(false);
      setAdminPassword("");
      queryClient.invalidateQueries({ queryKey: ["/api/branches"] });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsProcessing(false);
    }
  };

  const onDelete = async () => {
    if (!adminPassword) {
      toast({ title: "Error", description: "Admin password is required", variant: "destructive" });
      return;
    }
    setIsProcessing(true);
    try {
      const res = await fetch(`/api/branches/${selectedBranch.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPassword }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to delete branch");
      }
      toast({ title: "Success", description: "Branch deleted successfully" });
      setDeleteOpen(false);
      setAdminPassword("");
      queryClient.invalidateQueries({ queryKey: ["/api/branches"] });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsProcessing(false);
    }
  };

  const onView = async () => {
    if (!adminPassword) {
      toast({ title: "Error", description: "Admin password is required", variant: "destructive" });
      return;
    }
    // Simple password verification by attempting a NO-OP update or similar if needed, 
    // but for now we just show the details if the user provides the correct password.
    // In a real app, you'd have a verify endpoint.
    setIsProcessing(true);
    try {
      // We'll use the edit endpoint with current values just to verify password
      const res = await fetch(`/api/branches/${selectedBranch.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          branchName: selectedBranch.branchName, 
          location: selectedBranch.location, 
          password: adminPassword 
        }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Invalid admin password");
      }
      setViewOpen(true);
      setAdminPassword("");
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsProcessing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold tracking-tight font-display text-foreground">Branch Management</h2>
          <p className="text-muted-foreground mt-2">Add and manage church branches across the system.</p>
        </div>
        <Dialog open={open} onOpenChange={(val) => {
          setOpen(val);
          if (!val) setCredentials(null);
        }}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" /> Add Branch
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Branch</DialogTitle>
            </DialogHeader>
            <div className="bg-blue-50 border border-blue-200 text-blue-800 text-xs p-3 rounded-md my-2 flex items-center gap-2">
              <Building2 className="h-4 w-4 shrink-0" />
              <span>Enter a unique name (e.g. "Dome Branch"). If you see an error, the name might already be taken.</span>
            </div>
            {credentials ? (
              <div className="space-y-4 p-4 border rounded-lg bg-muted/50">
                <p className="font-medium text-green-600">Branch created successfully!</p>
                <div className="space-y-2">
                  <p className="text-sm">Admin Credentials:</p>
                  <p className="text-sm font-mono bg-background p-2 rounded">Username: {credentials.username}</p>
                  <p className="text-sm font-mono bg-background p-2 rounded">Password: {credentials.password}</p>
                  <p className="text-xs text-destructive">Please save these credentials now. They will not be shown again.</p>
                </div>
                <Button onClick={() => setOpen(false)} className="w-full">Done</Button>
              </div>
            ) : (
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="branchName">Branch Name</Label>
                  <Input id="branchName" {...form.register("branchName")} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="location">Location</Label>
                  <Input id="location" {...form.register("location")} required />
                </div>
                <Button type="submit" className="w-full" disabled={createBranch.isPending}>
                  {createBranch.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Create Branch
                </Button>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {branches?.map((branch: any) => (
          <Card key={branch.id} className="border-border/60 shadow-sm flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{branch.branchName}</CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="flex-1">
              <div className="text-2xl font-bold">{branch.location}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {branch.isMainBranch ? "Headquarters" : "Branch Office"}
              </p>
            </CardContent>
            <CardFooter className="border-t pt-4 flex gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                className="flex-1 gap-1"
                onClick={() => {
                  setSelectedBranch(branch);
                  editForm.reset({
                    branchName: branch.branchName,
                    location: branch.location
                  });
                  setAdminPassword("");
                  setEditOpen(true);
                }}
              >
                <Edit className="h-3 w-3" /> Edit
              </Button>
              {!branch.isMainBranch && (
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="flex-1 gap-1 text-destructive hover:text-destructive"
                  onClick={() => {
                    setSelectedBranch(branch);
                    setAdminPassword("");
                    setDeleteOpen(true);
                  }}
                >
                  <Trash2 className="h-3 w-3" /> Delete
                </Button>
              )}
            </CardFooter>
          </Card>
        ))}
      </div>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Branch: {selectedBranch?.branchName}</DialogTitle>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(onEdit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="editBranchName">Branch Name</Label>
              <Input id="editBranchName" {...editForm.register("branchName")} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="editLocation">Location</Label>
              <Input id="editLocation" {...editForm.register("location")} required />
            </div>
            <div className="space-y-2 pt-2 border-t">
              <Label htmlFor="adminPassword" text-destructive>Super Admin Password</Label>
              <Input 
                id="adminPassword" 
                type="password" 
                value={adminPassword} 
                onChange={(e) => setAdminPassword(e.target.value)} 
                placeholder="Confirm with your password"
                required 
              />
            </div>
            <Button type="submit" className="w-full" disabled={isProcessing}>
              {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Branch: {selectedBranch?.branchName}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Are you sure you want to delete this branch? This action cannot be undone and will remove all associated data.
            </p>
            <div className="space-y-2">
              <Label htmlFor="deleteAdminPassword">Super Admin Password</Label>
              <Input 
                id="deleteAdminPassword" 
                type="password" 
                value={adminPassword} 
                onChange={(e) => setAdminPassword(e.target.value)} 
                placeholder="Confirm with your password"
                required 
              />
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setDeleteOpen(false)}>Cancel</Button>
              <Button variant="destructive" className="flex-1" onClick={onDelete} disabled={isProcessing}>
                {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirm Delete
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Details Dialog */}
      <Dialog open={viewOpen} onOpenChange={setViewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Branch Details: {selectedBranch?.branchName}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase">Branch Name</p>
                <p className="text-sm font-bold">{selectedBranch?.branchName}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase">Location</p>
                <p className="text-sm font-bold">{selectedBranch?.location}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase">Type</p>
                <p className="text-sm font-bold">{selectedBranch?.isMainBranch ? "Headquarters" : "Branch Office"}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase">ID</p>
                <p className="text-sm font-bold">#{selectedBranch?.id}</p>
              </div>
            </div>
            <Button className="w-full mt-4" onClick={() => setViewOpen(false)}>Close</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
