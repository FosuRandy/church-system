import FirstTimersList from "@/components/FirstTimersList";

export default function FirstTimersPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight text-primary">First Timers</h1>
      </div>
      <FirstTimersList />
    </div>
  );
}
