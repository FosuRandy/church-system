import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Church, Loader2, ShieldCheck, Key } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useLocation, Link } from "wouter";
import { FaceRecognition } from "@/components/FaceRecognition";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { loginMutation, isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const [_, setLocation] = useLocation();

  if (isAuthenticated) {
    const isAdmin = (user as any)?.roleId === 1 || (user as any)?.roleId === 2 || (user as any)?.roleId === 3;
    setLocation(isAdmin ? "/admin/dashboard" : "/");
    return null;
  }

  const [forgotPasswordEmail, setForgotPasswordEmail] = useState("");
  const [showForgotDialog, setShowForgotDialog] = useState(false);

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch("/api/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotPasswordEmail }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to send reset link");
      }

      setShowForgotDialog(false);
      toast({
        title: "Reset link sent",
        description: `If an account exists for ${forgotPasswordEmail}, you will receive a password reset link shortly.`,
      });
      setForgotPasswordEmail("");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const user = await loginMutation.mutateAsync({ username, password });
      const isAdmin = (user as any)?.roleId === 1 || (user as any)?.roleId === 2 || (user as any)?.roleId === 3;
      setLocation(isAdmin ? "/admin/dashboard" : "/");
    } catch (error: any) {
      toast({
        title: "Login failed",
        description: error.message || "Invalid username or password",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-primary/20 via-background to-background p-4 relative overflow-hidden">
      {/* Abstract Background Shapes */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/10 rounded-full blur-[120px] pointer-events-none animate-pulse"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-500/10 rounded-full blur-[120px] pointer-events-none animate-pulse delay-700"></div>

      <Card className="w-full max-w-md border-none shadow-2xl bg-card/70 backdrop-blur-xl relative z-10 overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-primary via-blue-400 to-primary"></div>
        <CardHeader className="text-center pt-10 pb-6">
          <div className="flex justify-center mb-6">
            <div className="relative group">
              <div className="absolute inset-0 bg-primary/20 rounded-2xl blur-xl group-hover:bg-primary/30 transition-all duration-500"></div>
              <img 
                src="/src/assets/logo.jpg" 
                alt="Fountain Gate Chapel" 
                className="h-28 w-auto relative z-10 drop-shadow-2xl transition-transform duration-500 group-hover:scale-105" 
              />
            </div>
          </div>
          <CardTitle className="text-3xl font-black tracking-tight font-display bg-gradient-to-br from-foreground to-foreground/70 bg-clip-text text-transparent italic">
            Welcome Back
          </CardTitle>
          <CardDescription className="text-muted-foreground font-medium mt-2">
            Sign in to manage your church community
          </CardDescription>
        </CardHeader>
        <CardContent className="px-8 pb-10">
          <Tabs defaultValue="password" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-8 bg-background/50 p-1 rounded-xl">
              <TabsTrigger value="password" className="rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <Key className="w-4 h-4 mr-2" />
                Password
              </TabsTrigger>
              <TabsTrigger value="biometric" className="rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <ShieldCheck className="w-4 h-4 mr-2" />
                Biometric
              </TabsTrigger>
            </TabsList>

            <TabsContent value="password">
              <form onSubmit={handleLogin} className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="username" className="text-sm font-bold tracking-wide uppercase opacity-70">Email Address</Label>
                  <Input
                    id="username"
                    type="email"
                    placeholder="Enter your email"
                    className="h-12 bg-background/50 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all rounded-xl text-base"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password" className="text-sm font-bold tracking-wide uppercase opacity-70">Password</Label>
                    <Dialog open={showForgotDialog} onOpenChange={setShowForgotDialog}>
                      <DialogTrigger asChild>
                        <button type="button" className="text-xs font-bold text-primary hover:underline bg-transparent border-none p-0 cursor-pointer">
                          Forgot Password?
                        </button>
                      </DialogTrigger>
                      <DialogContent className="sm:max-w-md rounded-2xl border-none shadow-2xl bg-card/95 backdrop-blur-xl">
                        <DialogHeader>
                          <DialogTitle className="text-2xl font-bold tracking-tight">Reset Password</DialogTitle>
                          <DialogDescription className="text-muted-foreground">
                            Enter your email address and we'll send you a link to reset your password.
                          </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={handleForgotPassword} className="space-y-4 pt-4">
                          <div className="space-y-2">
                            <Label htmlFor="forgot-email" className="text-sm font-bold tracking-wide uppercase opacity-70">Email Address</Label>
                            <Input
                              id="forgot-email"
                              type="email"
                              placeholder="church.admin@example.com"
                              className="h-12 bg-background/50 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all rounded-xl"
                              value={forgotPasswordEmail}
                              onChange={(e) => setForgotPasswordEmail(e.target.value)}
                              required
                            />
                          </div>
                          <Button 
                            type="submit" 
                            className="w-full h-12 text-base font-bold shadow-xl shadow-primary/30 rounded-xl"
                            disabled={isLoading}
                          >
                            {isLoading ? (
                              <>
                                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                Processing...
                              </>
                            ) : (
                              "Send Reset Link"
                            )}
                          </Button>
                        </form>
                      </DialogContent>
                    </Dialog>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    className="h-12 bg-background/50 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all rounded-xl text-base"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <Button 
                  type="submit"
                  className="w-full h-12 text-base font-bold shadow-xl shadow-primary/30 rounded-xl bg-primary hover:bg-primary/90 transition-all hover:scale-[1.02] active:scale-[0.98]" 
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      Authenticating...
                    </>
                  ) : (
                    "Sign In"
                  )}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="biometric">
              <FaceRecognition 
                mode="verify" 
                onSuccess={(data) => {
                  toast({
                    title: "Verified",
                    description: `Welcome back, ${data.username}! Please enter your password to confirm.`,
                  });
                  setUsername(data.username);
                }} 
              />
            </TabsContent>
          </Tabs>
          
          <div className="mt-8 text-center">
            <p className="text-sm text-muted-foreground">
              Don't have access? <Link href="#" className="text-primary font-bold hover:underline">Contact Administrator</Link>
            </p>
          </div>
        </CardContent>
      </Card>
      
      <div className="absolute bottom-6 text-center w-full pointer-events-none">
        <p className="text-[10px] uppercase tracking-[0.2em] font-bold opacity-30">
          Fountain Gate Chapel • Open Heavens Pastures
        </p>
      </div>
    </div>
  );
}
