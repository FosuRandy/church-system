import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { FileUp, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";

export default function ImportMembers() {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{
    total_rows: number;
    inserted: number;
    duplicates_skipped: number;
    invalid_rows: number;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { toast } = useToast();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      setFile(e.target.files[0]);
      setResult(null);
      setErrorMessage(null);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setUploading(true);
    setProgress(10);
    setErrorMessage(null);
    const formData = new FormData();
    formData.append("file", file);

    try {
      setProgress(30);
      const response = await fetch("/api/members/import", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Import failed");
      }

      setProgress(90);
      setResult(data);
      setProgress(100);

      toast({
        title: "Import Completed",
        description: `Summary: ${data.inserted} inserted, ${data.duplicates_skipped} duplicates skipped.`,
      });

      queryClient.invalidateQueries({ queryKey: ["/api/members"] });
    } catch (error: any) {
      setErrorMessage(error.message);
      toast({
        title: "Import Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl font-bold flex items-center gap-2">
          <FileUp className="w-5 h-5 text-primary" />
          Strict Excel Import
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-col gap-4 p-6 border-2 border-dashed rounded-lg border-muted-foreground/25 bg-muted/5">
          <Input
            type="file"
            accept=".xlsx"
            onChange={handleFileChange}
            disabled={uploading}
            className="cursor-pointer"
          />
          <p className="text-xs text-muted-foreground">
            Required Headers (Row 1): First Name, Last Name, Email, Phone, Age, Gender, Marital Status, Location, Department, Status, Join Date, Address
          </p>
        </div>

        {uploading && (
          <div className="space-y-2">
            <div className="flex justify-between text-xs font-medium">
              <span>Processing...</span>
              <span>{progress}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        )}

        {errorMessage && (
          <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {result && (
          <div className="grid grid-cols-2 gap-3 p-4 rounded-lg bg-primary/5 border border-primary/10">
            <div className="text-center">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Total</p>
              <p className="text-lg font-bold">{result.total_rows}</p>
            </div>
            <div className="text-center">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Inserted</p>
              <p className="text-lg font-bold text-green-600">{result.inserted}</p>
            </div>
            <div className="text-center">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Duplicates</p>
              <p className="text-lg font-bold text-amber-600">{result.duplicates_skipped}</p>
            </div>
            <div className="text-center">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Invalid</p>
              <p className="text-lg font-bold text-red-600">{result.invalid_rows}</p>
            </div>
          </div>
        )}

        <Button
          onClick={handleUpload}
          disabled={!file || uploading}
          className="w-full"
        >
          {uploading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : (
            "Upload & Import"
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
