import { useDonations, useCreateDonation } from "@/hooks/use-church-data";
import { useAuth } from "@/hooks/use-auth";
import { DataTableSkeleton } from "@/components/data-table-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Plus, DollarSign, Wallet } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertDonationSchema } from "@shared/schema";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { format } from "date-fns";

export default function Finance() {
  const { data: donations, isLoading } = useDonations();
  const createDonation = useCreateDonation();
  const [open, setOpen] = useState(false);

  // Schema with coercion for numbers
  const formSchema = insertDonationSchema.extend({
    amount: z.coerce.number().min(1, "Amount must be greater than 0"),
    donationTypeId: z.coerce.number().min(1, "Type is required"),
    memberId: z.coerce.number().optional(),
  });

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      amount: 0,
      paymentMethod: "CASH",
      donationDate: new Date().toISOString().split('T')[0],
      donationTypeId: 1, // Default to Tithe or similar if exists, otherwise handled in UI
    },
  });

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    createDonation.mutate(data, {
      onSuccess: () => {
        setOpen(false);
        form.reset();
      },
    });
  };

  const totalCollected = donations?.reduce((sum, d) => sum + Number(d.amount), 0) || 0;

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold tracking-tight font-display">Finance</h2>
          <p className="text-muted-foreground">Track donations and financial records.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="shadow-lg shadow-primary/25">
              <Plus className="w-4 h-4 mr-2" />
              Record Donation
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Record New Donation</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Amount</FormLabel>
                      <FormControl><Input type="number" step="0.01" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                {/* Simplified for demo: In real app, fetch donationTypes and map them */}
                <FormField
                  control={form.control}
                  name="donationTypeId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type ID</FormLabel>
                      <FormControl><Input type="number" placeholder="1 (Tithe), 2 (Offering)" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="paymentMethod"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Payment Method</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value || undefined}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="CASH">Cash</SelectItem>
                          <SelectItem value="MOBILE_MONEY">Mobile Money</SelectItem>
                          <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                          <SelectItem value="CARD">Card</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="donationDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date</FormLabel>
                      <FormControl><Input type="date" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button type="submit" className="w-full" disabled={createDonation.isPending}>
                  {createDonation.isPending ? "Recording..." : "Record Donation"}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-primary text-primary-foreground border-none shadow-xl shadow-primary/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-medium opacity-90">Total Collected</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-display">${totalCollected.toLocaleString()}</div>
            <p className="text-sm opacity-80 mt-1">All time records</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-lg font-medium text-muted-foreground">This Month</CardTitle>
            <Wallet className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-display">$12,450</div>
            <p className="text-sm text-green-600 mt-1 flex items-center">
              +12% <span className="text-muted-foreground ml-1">vs last month</span>
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="rounded-xl border border-border/60 bg-card overflow-hidden shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead>Date</TableHead>
              <TableHead>Type ID</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Reference</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center">Loading...</TableCell>
              </TableRow>
            ) : donations?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                  No donations recorded yet.
                </TableCell>
              </TableRow>
            ) : (
              donations?.map((donation) => (
                <TableRow key={donation.id} className="hover:bg-muted/10">
                  <TableCell>{format(new Date(donation.donationDate), "MMM d, yyyy")}</TableCell>
                  <TableCell>#{donation.donationTypeId}</TableCell>
                  <TableCell>
                    <span className="capitalize text-xs font-medium px-2 py-1 rounded-full bg-secondary">
                      {donation.paymentMethod?.toLowerCase().replace('_', ' ')}
                    </span>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {donation.referenceNo || "-"}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    ${Number(donation.amount).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
