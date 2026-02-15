import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { Play, Square, RotateCcw, TestTube, Send, Settings, Activity, Search } from "lucide-react";
import { StatusCard } from "@/components/monitor/StatusCard";
import { LogViewer } from "@/components/monitor/LogViewer";
import { SettingsPanel } from "@/components/monitor/SettingsPanel";
import { KeywordsManager } from "@/components/monitor/KeywordsManager";
import { ActivityTable } from "@/components/monitor/ActivityTable";
import { api } from "@/lib/api";

const SIMPLE_API = import.meta.env.VITE_SIMPLE_CHECKOUT_BASE || "http://127.0.0.1:3001";

export default function Index() {
  const [botStatus, setBotStatus] = useState<"stopped" | "running" | "error">("stopped");
  const [lastRun, setLastRun] = useState<Date | null>(null);
  const [nextRunEta, setNextRunEta] = useState<Date | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Simulate status updates for demo
  useEffect(() => {
    const interval = setInterval(() => {
      if (botStatus === "running" && nextRunEta) {
        const now = new Date();
        if (now >= nextRunEta) {
          setLastRun(now);
          setNextRunEta(new Date(now.getTime() + 1 * 60 * 1000)); // Next run in 1 minute
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [botStatus, nextRunEta]);

  const handleStartBot = async () => {
    setIsLoading(true);
    try {
      // TODO: Implement API call to start bot
      setBotStatus("running");
      const now = new Date();
      setLastRun(now);
      setNextRunEta(new Date(now.getTime() + 1 * 60 * 1000)); // Next run in 1 minute
      toast({
        title: "Bot Started",
        description: "FWGS Product Monitor is now running",
      });
    } catch (error) {
      setBotStatus("error");
      toast({
        title: "Failed to Start Bot",
        description: "Please check your configuration and try again",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleStopBot = async () => {
    setIsLoading(true);
    try {
      // TODO: Implement API call to stop bot
      setBotStatus("stopped");
      setNextRunEta(null);
      toast({
        title: "Bot Stopped",
        description: "FWGS Product Monitor has been stopped",
      });
    } catch (error) {
      toast({
        title: "Failed to Stop Bot",
        description: "Please try again or check the logs",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRunOnce = async () => {
    setIsLoading(true);
    try {
      // TODO: Implement API call to run monitor once
      setLastRun(new Date());
      toast({
        title: "Manual Scan Started",
        description: "Running single product scan...",
      });
    } catch (error) {
      toast({
        title: "Failed to Run Scan",
        description: "Please check your configuration",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

const handleTestCheckout = async () => {
  setIsLoading(true);
  try {
    // 1) Optional health check (requires /status to exist)
    const statusResp = await fetch(`${SIMPLE_API}/status`);
    if (!statusResp.ok) throw new Error("Fast checkout server not responding");

    // 2) Trigger the bot using a known test PID
    //    IMPORTANT: the API expects ?pid= or ?url= — not ?id=
    const checkoutResp = await fetch(`${SIMPLE_API}/checkout?pid=000004291`);
    if (!checkoutResp.ok) throw new Error(await checkoutResp.text());

    const result = await checkoutResp.json().catch(() => ({}));
    console.log("Checkout result:", result);

    toast({
      title: "Test Checkout Started",
      description: "Browser automation launched! Watch for the checkout window.",
    });
  } catch (error: any) {
    console.error("Checkout test error:", error);
    toast({
      title: "Test Checkout Failed",
      description: String(error?.message || error),
      variant: "destructive",
    });
  } finally {
    setIsLoading(false);
  }
};

  const handleTestNotifications = async () => {
    setIsLoading(true);
    try {
      // Test Discord notification
      const discordResult = await api.testDiscord();
      console.log('Discord test result:', discordResult);
      
      // Test Email notification
      try {
        const emailResult = await api.testEmail();
        console.log('Email test result:', emailResult);
      } catch (emailError) {
        console.warn('Email test failed:', emailError);
        // Continue even if email fails, since Discord might still work
      }
      
      toast({
        title: "Test Notifications Sent",
        description: "Check your Discord and email for test messages",
      });
    } catch (error) {
      console.error('Notification test error:', error);
      toast({
        title: "Test Notifications Failed",
        description: "Please check your notification settings",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-foreground">FWGS Product Monitor</h1>
              <p className="text-muted-foreground mt-1">
                Automated whiskey monitoring and checkout control panel
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={botStatus === "running" ? "default" : botStatus === "error" ? "destructive" : "secondary"}>
                {botStatus === "running" ? "Running" : botStatus === "error" ? "Error" : "Stopped"}
              </Badge>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Tabs defaultValue="dashboard" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 lg:w-auto lg:grid-cols-4">
            <TabsTrigger value="dashboard" className="flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Dashboard
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              Settings
            </TabsTrigger>
            <TabsTrigger value="keywords" className="flex items-center gap-2">
              <Search className="h-4 w-4" />
              Keywords
            </TabsTrigger>
            <TabsTrigger value="activity" className="flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Activity
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="space-y-6">
            {/* Control Panel */}
            <Card>
              <CardHeader>
                <CardTitle>Bot Controls</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                  {botStatus === "stopped" ? (
                    <Button 
                      onClick={handleStartBot} 
                      disabled={isLoading}
                      className="flex items-center gap-2"
                    >
                      <Play className="h-4 w-4" />
                      Start Bot
                    </Button>
                  ) : (
                    <Button 
                      onClick={handleStopBot} 
                      disabled={isLoading}
                      variant="destructive"
                      className="flex items-center gap-2"
                    >
                      <Square className="h-4 w-4" />
                      Stop Bot
                    </Button>
                  )}
                  
                  <Button 
                    onClick={handleRunOnce} 
                    disabled={isLoading}
                    variant="outline"
                    className="flex items-center gap-2"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Run Once
                  </Button>
                  
                  <Button 
                    onClick={handleTestCheckout} 
                    disabled={isLoading}
                    variant="outline"
                    className="flex items-center gap-2"
                  >
                    <TestTube className="h-4 w-4" />
                    Test Checkout
                  </Button>
                  
                  <Button 
                    onClick={handleTestNotifications} 
                    disabled={isLoading}
                    variant="outline"
                    className="flex items-center gap-2"
                  >
                    <Send className="h-4 w-4" />
                    Test Notifications
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Status Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <StatusCard 
                title="Bot Status"
                value={botStatus}
                status={botStatus}
              />
              <StatusCard 
                title="Last Run"
                value={lastRun ? lastRun.toLocaleString() : "Never"}
                status={lastRun ? "running" : "stopped"}
              />
              <StatusCard 
                title="Next Run"
                value={nextRunEta ? nextRunEta.toLocaleString() : "Not scheduled"}
                status={nextRunEta ? "running" : "stopped"}
                countdown={nextRunEta}
              />
            </div>

            {/* Log Viewer */}
            <LogViewer />
          </TabsContent>

          <TabsContent value="settings">
            <SettingsPanel />
          </TabsContent>

          <TabsContent value="keywords">
            <KeywordsManager />
          </TabsContent>

          <TabsContent value="activity">
            <ActivityTable />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
