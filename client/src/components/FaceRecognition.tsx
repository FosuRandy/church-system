import React, { useRef, useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Camera, RefreshCw, CheckCircle2, AlertCircle, UserPlus, ShieldCheck, UserCheck, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface FaceRecognitionProps {
  mode: 'enroll' | 'verify' | 'scan-attendance';
  onSuccess?: (data: any) => void;
  userId?: number;
  memberId?: number;
  branchId?: number;
  serviceId?: number;
}

interface FirstTimerForm {
  firstName: string;
  lastName: string;
  phone: string;
  gender: 'MALE' | 'FEMALE';
  age: string;
  location: string;
}

type ScanState = 'camera' | 'first-timer-form' | 'success' | 'already-recorded';

export function FaceRecognition({ mode, onSuccess, userId, memberId, branchId, serviceId }: FaceRecognitionProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [scanState, setScanState] = useState<ScanState>('camera');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [capturedBranchId, setCapturedBranchId] = useState<number | undefined>(branchId);
  const [capturedServiceId, setCapturedServiceId] = useState<number | undefined>(serviceId);
  const [successData, setSuccessData] = useState<any>(null);

  const [firstTimerForm, setFirstTimerForm] = useState<FirstTimerForm>({
    firstName: '', lastName: '', phone: '', gender: 'MALE', age: '', location: ''
  });
  const [isManualMode, setIsManualMode] = useState(false);

  const { toast } = useToast();

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'user', width: 640, height: 480 } 
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setError(null);
    } catch (err) {
      setError("Could not access camera. Please ensure you have granted camera permission.");
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  };

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, []);

  const captureImage = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const video = videoRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const context = canvas.getContext('2d');
    if (!context) return;
    
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageData = canvas.toDataURL('image/jpeg', 0.8);
    const base64Image = imageData.split(',')[1];
    
    await processFace(base64Image);
  };

  const processFace = async (base64Image: string) => {
    setIsLoading(true);
    setError(null);
    
    try {
      let endpoint = '';
      let body: any = { image: base64Image };

      if (mode === 'enroll') {
        if (memberId) {
          endpoint = `/api/members/${memberId}/enroll-face`;
        } else {
          endpoint = '/api/enroll-face';
          body.userId = userId;
        }
      } else if (mode === 'verify') {
        endpoint = '/api/verify-face';
      } else if (mode === 'scan-attendance') {
        endpoint = '/api/attendance/scan';
        body.branchId = branchId;
        body.serviceId = serviceId;
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Face recognition failed');
      }

      // Handle attendance scan specific outcomes
      if (mode === 'scan-attendance') {
        if (result.isFirstTimer) {
          // Unknown face or manual mode — show form
          setCapturedImage(base64Image);
          setCapturedBranchId(result.branchId);
          setCapturedServiceId(result.serviceId);
          setIsManualMode(result.manualMode === true);
          stopCamera();
          setScanState('first-timer-form');
          return;
        }
        if (result.alreadyRecorded) {
          setSuccessData(result);
          stopCamera();
          setScanState('already-recorded');
          toast({
            title: "Already Checked In",
            description: `${result.member.firstName} ${result.member.lastName} already recorded today.`,
          });
          if (onSuccess) onSuccess(result);
          return;
        }
        // Successful attendance for known member
        setSuccessData(result);
        stopCamera();
        setScanState('success');
        toast({
          title: "Attendance Recorded",
          description: `Welcome, ${result.member.firstName} ${result.member.lastName}!`,
        });
        if (onSuccess) onSuccess(result);
        return;
      }

      // Enroll / verify success
      toast({
        title: mode === 'enroll' ? "Face Enrolled Successfully" : "Identity Verified",
        description: result.message,
      });
      if (onSuccess) onSuccess(result);

    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFirstTimerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstTimerForm.firstName || !firstTimerForm.lastName) {
      setError("First name and last name are required.");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/attendance/register-first-timer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...firstTimerForm,
          age: firstTimerForm.age ? parseInt(firstTimerForm.age) : undefined,
          branchId: capturedBranchId,
          serviceId: capturedServiceId,
          // Only send image when not in manual mode (AWS may use it for enrollment)
          capturedImage: isManualMode ? undefined : capturedImage,
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Failed to register first timer');
      }

      setSuccessData({ ...result, isNewFirstTimer: true });
      setScanState('success');
      toast({
        title: "First Timer Registered!",
        description: result.message,
      });
      if (onSuccess) onSuccess(result);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const resetToCamera = () => {
    setScanState('camera');
    setError(null);
    setCapturedImage(null);
    setSuccessData(null);
    setIsManualMode(false);
    setFirstTimerForm({ firstName: '', lastName: '', phone: '', gender: 'MALE', age: '', location: '' });
    startCamera();
  };

  // === SUCCESS STATE ===
  if (scanState === 'success' || scanState === 'already-recorded') {
    const isAlready = scanState === 'already-recorded';
    const isFirstTimer = successData?.isNewFirstTimer;
    const name = isFirstTimer
      ? `${successData?.firstTimer?.firstName} ${successData?.firstTimer?.lastName}`
      : successData?.member ? `${successData.member.firstName} ${successData.member.lastName}` : 'Visitor';

    return (
      <Card className="w-full max-w-md mx-auto">
        <CardContent className="flex flex-col items-center gap-4 py-8">
          <div className={`w-16 h-16 rounded-full flex items-center justify-center ${isAlready ? 'bg-yellow-100' : isFirstTimer ? 'bg-blue-100' : 'bg-green-100'}`}>
            {isFirstTimer ? <UserPlus className={`w-8 h-8 text-blue-600`} /> : <CheckCircle2 className={`w-8 h-8 ${isAlready ? 'text-yellow-600' : 'text-green-600'}`} />}
          </div>
          <div className="text-center">
            <h3 className="text-xl font-bold">
              {isAlready ? 'Already Checked In' : isFirstTimer ? 'First Timer Registered!' : 'Welcome!'}
            </h3>
            <p className="text-2xl font-extrabold text-primary mt-1">{name}</p>
            {isAlready && <p className="text-sm text-muted-foreground mt-1">Attendance was already recorded for today.</p>}
            {isFirstTimer && <p className="text-sm text-muted-foreground mt-1">Added to first timers list. Attendance recorded.</p>}
          </div>
          <Button onClick={resetToCamera} className="w-full mt-2">
            <Camera className="w-4 h-4 mr-2" />
            Scan Next Person
          </Button>
        </CardContent>
      </Card>
    );
  }

  // === FIRST TIMER FORM ===
  if (scanState === 'first-timer-form') {
    return (
      <Card className="w-full max-w-md mx-auto">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-blue-600" />
            {isManualMode ? 'Record Attendance' : 'New Visitor Detected'}
          </CardTitle>
          <CardDescription>
            {isManualMode
              ? 'Enter the person\'s details to record their attendance.'
              : 'This person is not registered. Please collect their basic details.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <form onSubmit={handleFirstTimerSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>First Name *</Label>
                <Input
                  value={firstTimerForm.firstName}
                  onChange={e => setFirstTimerForm(f => ({ ...f, firstName: e.target.value }))}
                  placeholder="John"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Last Name *</Label>
                <Input
                  value={firstTimerForm.lastName}
                  onChange={e => setFirstTimerForm(f => ({ ...f, lastName: e.target.value }))}
                  placeholder="Doe"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input
                  value={firstTimerForm.phone}
                  onChange={e => setFirstTimerForm(f => ({ ...f, phone: e.target.value }))}
                  placeholder="0241234567"
                />
              </div>
              <div className="space-y-1">
                <Label>Age</Label>
                <Input
                  type="number"
                  value={firstTimerForm.age}
                  onChange={e => setFirstTimerForm(f => ({ ...f, age: e.target.value }))}
                  placeholder="25"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Gender</Label>
                <Select value={firstTimerForm.gender} onValueChange={(v: 'MALE' | 'FEMALE') => setFirstTimerForm(f => ({ ...f, gender: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MALE">Male</SelectItem>
                    <SelectItem value="FEMALE">Female</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Location</Label>
                <Input
                  value={firstTimerForm.location}
                  onChange={e => setFirstTimerForm(f => ({ ...f, location: e.target.value }))}
                  placeholder="Accra"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <Button type="button" variant="outline" onClick={resetToCamera} className="flex-1">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back
              </Button>
              <Button type="submit" disabled={isLoading} className="flex-1">
                {isLoading ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> : <UserPlus className="w-4 h-4 mr-2" />}
                {isLoading ? 'Saving...' : 'Register & Record'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    );
  }

  // === CAMERA STATE ===
  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {mode === 'enroll' ? <UserPlus className="w-5 h-5" /> : mode === 'scan-attendance' ? <UserCheck className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
          {mode === 'enroll' ? 'Face Enrollment' : mode === 'scan-attendance' ? 'Attendance Scan' : 'Biometric Verification'}
        </CardTitle>
        <CardDescription>
          {mode === 'enroll' 
            ? 'Capture and register the member\'s face for biometric identification.' 
            : mode === 'scan-attendance' 
              ? 'Scan face to record attendance. New visitors will be registered as first timers.'
              : 'Verify identity using facial recognition.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="relative aspect-video bg-muted rounded-lg overflow-hidden border-2 border-dashed border-muted-foreground/20">
          <video 
            ref={videoRef} 
            autoPlay 
            playsInline 
            muted 
            className="w-full h-full object-cover"
          />
          <canvas ref={canvasRef} className="hidden" />

          {/* Face guide overlay */}
          {stream && !isLoading && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-44 h-56 border-4 border-primary/60 rounded-full opacity-50" />
            </div>
          )}
          
          {isLoading && (
            <div className="absolute inset-0 bg-background/70 flex flex-col items-center justify-center gap-3">
              <RefreshCw className="w-10 h-10 animate-spin text-primary" />
              <p className="text-sm font-semibold text-foreground">Analyzing face...</p>
            </div>
          )}

          {!stream && !isLoading && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center text-muted-foreground">
                <Camera className="w-12 h-12 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Camera not active</p>
              </div>
            </div>
          )}
        </div>

        {mode === 'scan-attendance' && (
          <p className="text-xs text-center text-muted-foreground bg-muted/50 rounded-lg p-2">
            Position the person's face in the oval guide, then click "Scan & Record"
          </p>
        )}
      </CardContent>
      <CardFooter className="flex gap-2">
        <Button 
          variant="outline" 
          onClick={startCamera} 
          disabled={!!stream || isLoading}
          className="flex-1"
        >
          <Camera className="w-4 h-4 mr-2" />
          Start Camera
        </Button>
        <Button 
          onClick={captureImage} 
          disabled={!stream || isLoading}
          className="flex-1"
        >
          {isLoading 
            ? <><RefreshCw className="w-4 h-4 mr-2 animate-spin" />Processing...</>
            : mode === 'enroll' 
              ? <><UserPlus className="w-4 h-4 mr-2" />Enroll Face</>
              : mode === 'scan-attendance'
                ? <><UserCheck className="w-4 h-4 mr-2" />Scan & Record</>
                : <><ShieldCheck className="w-4 h-4 mr-2" />Verify Identity</>
          }
        </Button>
      </CardFooter>
    </Card>
  );
}
