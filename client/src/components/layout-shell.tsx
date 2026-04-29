import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { 
  LayoutDashboard, 
  Users, 
  Building2, 
  CreditCard, 
  CalendarDays, 
  Megaphone, 
  HandHelping, 
  UserCheck,
  LogOut,
  Menu,
  X,
  Settings
} from "lucide-react";
import { useState } from "react";
import { Button } from "./ui/button";
import { Sheet, SheetContent, SheetTrigger } from "./ui/sheet";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog";

export function LayoutShell({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const isSuperAdmin = (user as any)?.roleId === 1 || (user as any)?.roleId === 3;

  const navItems = [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { href: "/admin/branches", label: "Branches", icon: Building2, exact: true },
    { href: "/admin/members", label: "Members", icon: Users },
    { href: "/admin/first-timers", label: "First Timers", icon: UserCheck },
    { href: "/admin/departments", label: "Departments", icon: Building2, exact: true },
    { href: "/admin/events", label: "Events", icon: CalendarDays },
    { href: "/admin/announcements", label: "Announcements", icon: Megaphone },
    { href: "/admin/attendance", label: "Attendance", icon: UserCheck },
    { href: "/admin/settings", label: "Settings", icon: Settings },
  ];

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-card border-r shadow-2xl shadow-primary/5">
      <div className="p-6 border-b relative group overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
        <img src="/src/assets/logo.jpg" alt="Fountain Gate Chapel" className="h-20 w-auto relative z-10 drop-shadow-sm" />
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-primary via-blue-400 to-primary shadow-[0_0_10px_rgba(37,99,235,0.6)]"></div>
      </div>
      
      <div className="flex-1 py-6 px-4 space-y-1 overflow-y-auto custom-scrollbar">
        {navItems.map((item) => {
          const isActive = item.exact ? location === item.href : location.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href}>
              <div
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer transition-all duration-300 group",
                  isActive 
                    ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20 scale-[1.01] font-bold" 
                    : "text-muted-foreground hover:bg-accent/50 hover:text-foreground hover:translate-x-1"
                )}
                onClick={() => setOpen(false)}
              >
                <div className={cn(
                  "p-1.5 rounded-lg transition-colors",
                  isActive ? "bg-white/20" : "bg-transparent group-hover:bg-primary/10"
                )}>
                  <item.icon className={cn("w-4 h-4", isActive ? "text-primary-foreground" : "text-muted-foreground group-hover:text-primary")} />
                </div>
                <span className="text-sm tracking-tight">{item.label}</span>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="p-4 border-t bg-muted/30 backdrop-blur-sm rounded-t-2xl">
        <div className="flex items-center gap-3 mb-4 px-1">
          <div className="relative">
            <Avatar className="h-10 w-10 border-2 border-primary/20 shadow-sm">
              <AvatarImage src={user?.profileImageUrl || undefined} />
              <AvatarFallback className="bg-primary/10 text-primary font-extrabold text-base">
                {((user as any)?.fullName || (user as any)?.username || '?')[0].toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 border-2 border-background rounded-full"></div>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-foreground truncate leading-tight">{(user as any)?.fullName || 'User'}</p>
            <p className="text-[10px] text-muted-foreground font-medium truncate opacity-70">{(user as any)?.username}</p>
          </div>
        </div>
        <Button 
          variant="ghost" 
          className="w-full justify-start text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg h-10 text-sm font-semibold transition-all"
          onClick={() => setShowLogoutConfirm(true)}
        >
          <LogOut className="w-4 h-4 mr-2" />
          Logout
        </Button>
      </div>

      <AlertDialog open={showLogoutConfirm} onOpenChange={setShowLogoutConfirm}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure you want to logout?</AlertDialogTitle>
            <AlertDialogDescription>
              You will be signed out of your session and redirected to the login page.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction 
              className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => logout()}
            >
              Logout
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );

  return (
    <div className="min-h-screen bg-background flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 fixed h-full z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Navigation */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 bg-background/80 backdrop-blur-md border-b px-4 py-3 flex items-center justify-between">
        <div className="relative">
          <img src="/src/assets/logo.jpg" alt="Fountain Gate Chapel" className="h-16 w-auto" />
          <div className="absolute -bottom-3 left-0 right-0 h-[2px] bg-blue-600"></div>
        </div>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon">
              <Menu className="w-6 h-6" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-64">
            <SidebarContent />
          </SheetContent>
        </Sheet>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 lg:ml-64 pt-16 lg:pt-0 p-4 md:p-6 overflow-x-hidden w-full">
        <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="flex justify-end lg:hidden mb-4">
            <Link href="/">
              <Button variant="outline" size="sm">Member Portal</Button>
            </Link>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
