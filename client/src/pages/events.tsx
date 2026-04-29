import { useEvents, useCreateEvent, useUpdateEvent, useDeleteEvent } from "@/hooks/use-church-data";
import { useAuth } from "@/hooks/use-auth";
import { DataTableSkeleton } from "@/components/data-table-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, MapPin, Calendar as CalendarIcon, Clock, Edit2, Eye, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertEventSchema, type Event } from "@shared/schema";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { format } from "date-fns";

export default function Events() {
  const { data: events, isLoading } = useEvents();
  const createEvent = useCreateEvent();
  const updateEvent = useUpdateEvent();
  const deleteEvent = useDeleteEvent();
  const [open, setOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [viewingEvent, setViewingEvent] = useState<Event | null>(null);

  const form = useForm<z.infer<typeof insertEventSchema>>({
    resolver: zodResolver(insertEventSchema),
    defaultValues: {
      eventName: "",
      location: "",
      description: "",
      eventDate: new Date().toISOString().split('T')[0],
    },
  });

  const onSubmit = (data: z.infer<typeof insertEventSchema>) => {
    if (editingEvent) {
      updateEvent.mutate({ id: editingEvent.id, data }, {
        onSuccess: () => {
          setOpen(false);
          setEditingEvent(null);
          form.reset();
        },
      });
    } else {
      createEvent.mutate(data, {
        onSuccess: () => {
          setOpen(false);
          form.reset();
        },
      });
    }
  };

  const handleEdit = (event: Event) => {
    setEditingEvent(event);
    form.reset({
      eventName: event.eventName,
      location: event.location || "",
      description: event.description || "",
      eventDate: event.eventDate,
    });
    setOpen(true);
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold tracking-tight font-display">Events</h2>
          <p className="text-muted-foreground">Manage upcoming church activities.</p>
        </div>
        <Dialog open={open} onOpenChange={(val) => {
          setOpen(val);
          if (!val) {
            setEditingEvent(null);
            form.reset();
          }
        }}>
          <DialogTrigger asChild>
            <Button className="shadow-lg shadow-primary/25">
              <Plus className="w-4 h-4 mr-2" />
              Schedule Event
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader className="flex flex-col items-center">
              <img src="/src/assets/logo.jpg" alt="Logo" className="h-20 w-auto mb-4" />
              <DialogTitle>{editingEvent ? "Edit Event" : "Schedule New Event"}</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="eventName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Event Name</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="eventDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Date</FormLabel>
                        <FormControl><Input type="date" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Location</FormLabel>
                        <FormControl><Input value={field.value || ""} onChange={field.onChange} onBlur={field.onBlur} name={field.name} ref={field.ref} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl><Textarea value={field.value || ""} onChange={field.onChange} onBlur={field.onBlur} name={field.name} ref={field.ref} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button type="submit" className="w-full" disabled={createEvent.isPending || updateEvent.isPending}>
                  {editingEvent ? "Updating..." : (createEvent.isPending ? "Scheduling..." : "Schedule Event")}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <Dialog open={!!viewingEvent} onOpenChange={() => setViewingEvent(null)}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{viewingEvent?.eventName}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CalendarIcon className="w-4 h-4" />
              <span>{viewingEvent && format(new Date(viewingEvent.eventDate), "PPP")}</span>
            </div>
            {viewingEvent?.location && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <MapPin className="w-4 h-4" />
                <span>{viewingEvent.location}</span>
              </div>
            )}
            <div className="text-sm">
              <p className="font-semibold mb-1">Description:</p>
              <p className="text-muted-foreground whitespace-pre-wrap">{viewingEvent?.description || "No description provided."}</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {isLoading ? (
        <DataTableSkeleton />
      ) : (
        <div className="space-y-4">
          {events?.map((event) => (
            <Card key={event.id} className="overflow-hidden hover:shadow-md transition-all group border-border/60">
              <div className="flex flex-col md:flex-row">
                <div className="bg-primary/5 p-6 md:w-48 flex flex-col items-center justify-center text-center border-b md:border-b-0 md:border-r border-border/50">
                  <span className="text-sm font-semibold text-primary uppercase tracking-wider">
                    {format(new Date(event.eventDate), "MMM")}
                  </span>
                  <span className="text-3xl font-bold font-display my-1">
                    {format(new Date(event.eventDate), "d")}
                  </span>
                  <span className="text-muted-foreground text-sm">
                    {format(new Date(event.eventDate), "EEEE")}
                  </span>
                </div>
                <div className="p-6 flex-1 flex flex-col justify-center">
                  <h3 className="text-xl font-bold mb-2 group-hover:text-primary transition-colors">
                    {event.eventName}
                  </h3>
                  <div className="flex flex-col sm:flex-row gap-4 text-sm text-muted-foreground mb-4">
                    <div className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      <span>10:00 AM (Placeholder)</span>
                    </div>
                    {event.location && (
                      <div className="flex items-center gap-1">
                        <MapPin className="w-4 h-4" />
                        <span>{event.location}</span>
                      </div>
                    )}
                  </div>
                  <p className="text-muted-foreground line-clamp-2">
                    {event.description || "No description provided for this event."}
                  </p>
                </div>
                <div className="p-6 flex flex-col gap-2 items-center justify-center border-t md:border-t-0 md:border-l border-border/50 bg-muted/5">
                  <Button variant="outline" size="sm" className="w-full" onClick={() => setViewingEvent(event)}>
                    <Eye className="w-4 h-4 mr-2" />
                    View
                  </Button>
                  <Button variant="outline" size="sm" className="w-full" onClick={() => handleEdit(event)}>
                    <Edit2 className="w-4 h-4 mr-2" />
                    Edit
                  </Button>
                  <Button variant="outline" size="sm" className="w-full text-destructive hover:text-destructive" onClick={() => {
                    if (confirm("Are you sure you want to delete this event?")) {
                      deleteEvent.mutate(event.id);
                    }
                  }}>
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
