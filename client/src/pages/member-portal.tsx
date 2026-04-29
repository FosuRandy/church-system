import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Megaphone, Clock, MapPin, Lock } from "lucide-react";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function MemberPortal() {
  const { data: events, isLoading: loadingEvents } = useQuery<any[]>({
    queryKey: ["/api/events"],
  });

  const { data: announcements, isLoading: loadingAnnouncements } = useQuery<any[]>({
    queryKey: ["/api/announcements"],
  });

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <img src="/src/assets/logo.jpg" alt="Fountain Gate Chapel" className="h-12 w-auto" />
          <div className="flex items-center gap-4">
            <Link href="/login">
              <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-primary">
                <Lock className="w-4 h-4 mr-2" />
                Admin Login
              </Button>
            </Link>
            <Badge variant="outline">Guest Access</Badge>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid gap-8 lg:grid-cols-2">
          {/* Announcements Section */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 mb-4">
              <Megaphone className="w-6 h-6 text-primary" />
              <h2 className="text-xl font-semibold">Latest Announcements</h2>
            </div>
            
            {loadingAnnouncements ? (
              Array(3).fill(0).map((_, i) => (
                <Card key={i}><CardContent className="p-4"><Skeleton className="h-20 w-full" /></CardContent></Card>
              ))
            ) : announcements?.length === 0 ? (
              <p className="text-muted-foreground italic">No announcements at this time.</p>
            ) : (
              announcements?.map((announcement) => (
                <Card key={announcement.id} className="overflow-hidden hover:shadow-md transition-shadow">
                  <CardHeader className="bg-primary/5 pb-2">
                    <CardTitle className="text-lg">{announcement.title}</CardTitle>
                    <CardDescription>
                      Posted on {announcement.createdAt ? format(new Date(announcement.createdAt), "PPP") : "N/A"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-4">
                    <p className="whitespace-pre-wrap text-slate-700">{announcement.content}</p>
                  </CardContent>
                </Card>
              ))
            )}
          </section>

          {/* Events Section */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 mb-4">
              <Calendar className="w-6 h-6 text-primary" />
              <h2 className="text-xl font-semibold">Upcoming Events</h2>
            </div>

            {loadingEvents ? (
              Array(3).fill(0).map((_, i) => (
                <Card key={i}><CardContent className="p-4"><Skeleton className="h-20 w-full" /></CardContent></Card>
              ))
            ) : events?.length === 0 ? (
              <p className="text-muted-foreground italic">No upcoming events scheduled.</p>
            ) : (
              events?.map((event) => (
                <Card key={event.id} className="overflow-hidden hover:shadow-md transition-shadow border-l-4 border-l-primary">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-lg">{event.name}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <p className="text-slate-600 text-sm">{event.description}</p>
                    <div className="flex flex-wrap gap-4 text-xs text-muted-foreground mt-4">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {event.startTime ? format(new Date(event.startTime), "p") : "N/A"} - {event.endTime ? format(new Date(event.endTime), "p") : "N/A"}
                      </div>
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {event.location}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </section>
        </div>
      </main>
      
      <footer className="bg-white border-t mt-12 py-8">
        <div className="max-w-7xl mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} Fountain Gate Chapel. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
