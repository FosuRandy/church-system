import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LayoutShell } from "@/components/layout-shell";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";

import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import Members from "@/pages/members";
import Departments from "@/pages/departments";
import Events from "@/pages/events";
import FirstTimersPage from "@/pages/first-timers";
import Announcements from "@/pages/announcements";
import AttendancePage from "@/pages/attendance";
import PublicAttendance from "@/pages/public-attendance";
import LoginPage from "@/pages/login";
import ResetPasswordPage from "@/pages/reset-password";
import ProfilePage from "@/pages/profile";
import MemberPortal from "@/pages/member-portal";

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const [_, setLocation] = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <Redirect to="/login" />;
  }

  return <>{children}</>;
}

import BranchesPage from "@/pages/branches";
import BranchDetails from "@/pages/branch-details";

function Router() {
  const { user } = useAuth();
  const isSuperAdmin = (user as any)?.roleId === 1 || (user as any)?.roleId === 3;

  return (
    <LayoutShell>
      <Switch>
        <Route path="/admin">
          <Dashboard />
        </Route>
        <Route path="/admin/dashboard">
          <Dashboard />
        </Route>
        <Route path="/admin/analytics/:id">
          {(params) => <BranchDetails id={params.id} />}
        </Route>
        <Route path="/admin/branches">
          <BranchesPage />
        </Route>
        <Route path="/admin/members">
          <Members />
        </Route>
        <Route path="/admin/first-timers">
          <FirstTimersPage />
        </Route>
        <Route path="/admin/departments">
          <Departments />
        </Route>
        <Route path="/admin/events">
          <Events />
        </Route>
        <Route path="/admin/announcements">
          <Announcements />
        </Route>
        <Route path="/admin/attendance">
          <AttendancePage />
        </Route>
        <Route path="/admin/settings">
          <ProfilePage />
        </Route>
        <Route>
          <NotFound />
        </Route>
      </Switch>
    </LayoutShell>
  );
}

function AppContent() {
  const { user } = useAuth();
  const isAdmin = (user as any)?.roleId === 1 || (user as any)?.roleId === 2 || (user as any)?.roleId === 3;

  return (
    <TooltipProvider>
      <Switch>
        <Route path="/">
          {isAdmin ? <Redirect to="/admin/dashboard" /> : <MemberPortal />}
        </Route>
        <Route path="/login" component={LoginPage} />
        <Route path="/reset-password" component={ResetPasswordPage} />
        <Route path="/portal" component={MemberPortal} />
        <Route path="/public-attendance" component={PublicAttendance} />
        <Route path="/admin/:rest*">
          <AuthGuard>
            <Router />
          </AuthGuard>
        </Route>
        <Route path="/admin">
          <Redirect to="/admin/dashboard" />
        </Route>
        <Route component={NotFound} />
      </Switch>
      <Toaster />
    </TooltipProvider>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppContent />
    </QueryClientProvider>
  );
}

export default App;
