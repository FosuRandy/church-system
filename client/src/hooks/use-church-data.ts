import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { queryClient } from "@/lib/queryClient";
import { type Member, type Department, type Event, type Donation, type Announcement, type Service, type Attendance, type Location, type Branch } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

export function useLocations() {
  const params = new URLSearchParams(window.location.search);
  const branchId = params.get('branchId');
  return useQuery<Location[]>({
    queryKey: branchId ? [api.locations.list.path, { branchId }] : [api.locations.list.path],
    queryFn: async () => {
      const url = branchId ? `${api.locations.list.path}?branchId=${branchId}` : api.locations.list.path;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch locations");
      return res.json();
    }
  });
}

export function useCreateLocation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (location: any) => {
      const res = await fetch(api.locations.create.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(location),
      });
      if (!res.ok) throw new Error("Failed to create location");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.locations.list.path] });
    },
  });
}

export function useBranches() {
  return useQuery<Branch[]>({
    queryKey: ["/api/branches"],
    queryFn: async () => {
      const res = await fetch("/api/branches");
      if (!res.ok) throw new Error("Failed to fetch branches");
      return res.json();
    }
  });
}

export function useCreateBranch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (branch: any) => {
      const res = await fetch("/api/branches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(branch),
      });
      if (!res.ok) throw new Error("Failed to create branch");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/branches"] });
    },
  });
}

export function useMembers() {
  const params = new URLSearchParams(window.location.search);
  const branchId = params.get('branchId');
  return useQuery<Member[]>({
    queryKey: branchId ? [api.members.list.path, { branchId }] : [api.members.list.path],
    queryFn: async () => {
      const url = branchId ? `${api.members.list.path}?branchId=${branchId}` : api.members.list.path;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch members");
      return res.json();
    }
  });
}

export function useCreateMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (member: any) => {
      const res = await fetch(api.members.create.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(member),
      });
      if (!res.ok) throw new Error("Failed to create member");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.members.list.path] });
    },
  });
}

export function useDeleteMember() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/members/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete member");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.members.list.path] });
      toast({ title: "Success", description: "Member deleted successfully" });
    },
  });
}

export function useUpdateMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await fetch(buildUrl(api.members.update.path, { id }), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update member");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.members.list.path] });
    },
  });
}

export function useDepartments() {
  return useQuery<Department[]>({
    queryKey: [api.departments.list.path],
  });
}

export function useEvents() {
  const params = new URLSearchParams(window.location.search);
  const branchId = params.get('branchId');
  return useQuery<Event[]>({
    queryKey: branchId ? [api.events.list.path, { branchId }] : [api.events.list.path],
    queryFn: async () => {
      const url = branchId ? `${api.events.list.path}?branchId=${branchId}` : api.events.list.path;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch events");
      return res.json();
    }
  });
}

export function useCreateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (event: any) => {
      const res = await fetch(api.events.create.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(event),
      });
      if (!res.ok) throw new Error("Failed to create event");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.events.list.path] });
    },
  });
}

export function useUpdateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await fetch(`/api/events/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update event");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.events.list.path] });
    },
  });
}

export function useDeleteEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/events/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete event");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.events.list.path] });
    },
  });
}

export function useDonations() {
  const params = new URLSearchParams(window.location.search);
  const branchId = params.get('branchId');
  return useQuery<Donation[]>({
    queryKey: branchId ? [api.donations.list.path, { branchId }] : [api.donations.list.path],
    queryFn: async () => {
      const url = branchId ? `${api.donations.list.path}?branchId=${branchId}` : api.donations.list.path;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch donations");
      return res.json();
    }
  });
}

export function useCreateDonation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (donation: any) => {
      const res = await fetch(api.donations.create.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(donation),
      });
      if (!res.ok) throw new Error("Failed to create donation");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.donations.list.path] });
    },
  });
}

export function usePrayerRequests() {
  return useQuery<any[]>({
    queryKey: ["/api/prayer-requests"],
  });
}

export function useServices() {
  const params = new URLSearchParams(window.location.search);
  const branchId = params.get('branchId');
  return useQuery<Service[]>({
    queryKey: branchId ? [api.services.list.path, { branchId }] : [api.services.list.path],
    queryFn: async () => {
      const url = branchId ? `${api.services.list.path}?branchId=${branchId}` : api.services.list.path;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch services");
      return res.json();
    }
  });
}

export function useAttendance() {
  const params = new URLSearchParams(window.location.search);
  const branchId = params.get('branchId');
  return useQuery<Attendance[]>({
    queryKey: branchId ? [api.attendance.list.path, { branchId }] : [api.attendance.list.path],
    queryFn: async () => {
      const url = branchId ? `${api.attendance.list.path}?branchId=${branchId}` : api.attendance.list.path;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch attendance");
      return res.json();
    }
  });
}

export function useAnnouncements() {
  return useQuery<Announcement[]>({
    queryKey: [api.announcements.list.path],
  });
}

export function useCreateAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (announcement: any) => {
      const res = await fetch(api.announcements.create.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(announcement),
      });
      if (!res.ok) throw new Error("Failed to create announcement");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.announcements.list.path] });
    },
  });
}

export function useCreateDepartment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (department: any) => {
      const res = await fetch(api.departments.create.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(department),
      });
      if (!res.ok) throw new Error("Failed to create department");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.departments.list.path] });
    },
  });
}

export function useDeleteDepartment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/departments/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete department");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.departments.list.path] });
      toast({ title: "Success", description: "Department deleted successfully" });
    },
  });
}
