import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { Save, RotateCcw, TestTube, Send, Eye, EyeOff, RefreshCw } from "lucide-react";
import { useState, useEffect } from "react";

interface Settings {
  // Monitor settings
  categoryId: string;
  scrapeInterval: number;
  includeKeywords: string[];
  excludeKeywords: string[];
  priceCap: number;
  minInventory: number;
  zipCode: string;
  comingSoonDetection: boolean;
  dryRunMode: boolean;

  // Notification settings
  discordWebhook: string;
  emailMode: "smtp" | "sendgrid";
  smtpHost: string;
  smtpPort: number;
  smtpUsername: string;
  smtpPassword: string;
  sendgridApiKey: string;
  emailFrom: string;
  emailRecipients: string[];

  // Payment settings - Personal Info
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  
  // Payment settings - Card Info
  cardholderName: string;
  cardNumber: string;
  expiryMonth: string;
  expiryYear: string;
  expiry: string; // Combined MM/YY format
  cvv: string;
  
  // Payment settings - Address
  address: string;
  city: string;
  billingAddress: string;
  billingCity: string;
  billingState: string;
  billingZip: string;

  // Advanced settings
  baseUrl: string;
  concurrency: number;
  headlessMode: boolean;
  retryCount: number;
  logLevel: "DEBUG" | "INFO" | "WARNING" | "ERROR";
  
  // Notification routing
  notifyVia: "edge" | "backend";
  backendApiBase: string; // e.g. "/api" or full URL
  dashboardApiKey: string;
}

const API_BASE =
  (import.meta as any)?.env?.VITE_API_BASE ??
  "http://localhost:8000"; // dev fallback

async function parseMaybeJSON(res: Response) {
  const text = await res.text();
  if (!text) return {};
  try { return JSON.parse(text); } catch { return { detail: text }; }
}

export function SettingsPanel() {
  const [settings, setSettings] = useState<Settings>({
    categoryId: "4036262580",
    scrapeInterval: 10,
    includeKeywords: [""],
    excludeKeywords: [""],
    priceCap: 500,
    minInventory: 1,
    zipCode: "19102",
    comingSoonDetection: true,
    dryRunMode: true,

    discordWebhook: "",
    emailMode: "smtp",
    smtpHost: "smtp.gmail.com",
    smtpPort: 587,
    smtpUsername: "",
    smtpPassword: "",
    sendgridApiKey: "",
    emailFrom: "",
    emailRecipients: [""],

    // Payment settings - Personal Info
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    
    // Payment settings - Card Info
    cardholderName: "",
    cardNumber: "",
    expiryMonth: "",
    expiryYear: "",
    expiry: "",
    cvv: "",
    
    // Payment settings - Address
    address: "",
    city: "",
    billingAddress: "",
    billingCity: "",
    billingState: "",
    billingZip: "",

    baseUrl: "https://www.finewineandgoodspirits.com",
    concurrency: 5,
    headlessMode: true,
    retryCount: 3,
    logLevel: "INFO",
    
    // Notification routing
    notifyVia: "edge",
    backendApiBase: "/api",
    dashboardApiKey: "",
  });

  const [showSensitive, setShowSensitive] = useState<Record<string, boolean>>({
    cardNumber: false,
    cvv: false,
    smtp: false,
    sendgrid: false,
    discord: false, // added: used by Discord field
  });

  const [hasChanges, setHasChanges] = useState(false);

  // Simple text input state for keywords - works like normal textbox
  const [includeKeywordsText, setIncludeKeywordsText] = useState("");
  const [excludeKeywordsText, setExcludeKeywordsText] = useState("");
  const [emailRecipientsText, setEmailRecipientsText] = useState("");

  const handleInputChange = (field: keyof Settings, value: any) => {
    setSettings(prev => ({ ...prev, [field]: value }));
    setHasChanges(true);
  };


// add near other handlers
  const markDirty = () => setHasChanges(true);


  const handleSave = async () => {
    try {
      // Process keyword text inputs before saving
      const processedSettings = {
        ...settings,
        includeKeywords: includeKeywordsText.split(",").map(s => s.trim()).filter(Boolean),
        excludeKeywords: excludeKeywordsText.split(",").map(s => s.trim()).filter(Boolean),
        emailRecipients: emailRecipientsText.split(",").map(s => s.trim()).filter(Boolean),
      };
      localStorage.setItem("fwgs_settings", JSON.stringify(processedSettings));
      // Don't reset hasChanges - user might want to apply to container too
      toast({ title: "Settings Saved to Browser", description: "Saved locally. Click 'Apply to Container' to persist to Docker." });
    } catch {
      toast({ title: "Failed to Save Settings", description: "Please check your configuration and try again", variant: "destructive" });
    }
  };

  const handleReset = () => {
    localStorage.removeItem("fwgs_settings");
    setHasChanges(false);
    toast({ title: "Settings Reset", description: "Configuration has been reset to defaults" });
  };

  const handleApplySettings = async () => {
    try {
      const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
      const API_KEY = import.meta.env.VITE_API_KEY || 'demo-api-key';
      
      // Process keyword text inputs before applying
      const processedSettings = {
        ...settings,
        includeKeywords: includeKeywordsText.split(",").map(s => s.trim()).filter(Boolean),
        excludeKeywords: excludeKeywordsText.split(",").map(s => s.trim()).filter(Boolean),
        emailRecipients: emailRecipientsText.split(",").map(s => s.trim()).filter(Boolean),
      };
      
      const response = await fetch(`${API_BASE}/api/settings/apply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${API_KEY}`,
        },
        body: JSON.stringify(processedSettings),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || `HTTP ${response.status}`);
      }

      const result = await response.json();
      
      // Save to localStorage as well
      localStorage.setItem("fwgs_settings", JSON.stringify(processedSettings));
      // Don't reset hasChanges - allows user to save to browser after container
      
      if (result.restart_required) {
        toast({ 
          title: "Settings Applied to Container!", 
          description: "Settings written to .env file. Please run: docker compose up -d --force-recreate monitor",
          duration: 12000
        });
      } else {
        toast({ 
          title: "Settings Applied!", 
          description: "Settings have been applied and are now active." 
        });
      }
    } catch (error: any) {
      console.error('Apply settings error:', error);
      toast({ 
        title: "Failed to Apply Settings", 
        description: error.message || "Could not write settings to container",
        variant: "destructive" 
      });
    }
  };

  // Load saved settings from backend API and localStorage on mount
  useEffect(() => {
    const loadSettings = async () => {
      try {
        // First try to load from backend API (container .env file)
        const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
        const response = await fetch(`${API_BASE}/api/settings`);
        
        if (response.ok) {
          const backendSettings = await response.json();
          console.log('[SettingsPanel] Loaded settings from backend:', backendSettings);
          
          // Update settings state with backend data
          setSettings(prev => ({ 
            ...prev, 
            ...backendSettings,
            // Map backend field names to frontend field names
            emailRecipients: backendSettings.emailTo || [],
            discordWebhook: backendSettings.discordWebhookUrl || "",
          }));
          
          // Initialize text input values from backend settings
          setIncludeKeywordsText(backendSettings.includeKeywords?.join(", ") || "");
          setExcludeKeywordsText(backendSettings.excludeKeywords?.join(", ") || "");
          setEmailRecipientsText(backendSettings.emailTo?.join(", ") || "");
          
          return; // Successfully loaded from backend
        }
      } catch (error) {
        console.error('[SettingsPanel] Failed to load from backend:', error);
      }
      
      // Fallback to localStorage if backend fetch fails
      try {
        const raw = localStorage.getItem("fwgs_settings");
        if (raw) {
          const savedSettings = JSON.parse(raw);
          console.log('[SettingsPanel] Loaded settings from localStorage:', savedSettings);
          setSettings(prev => ({ ...prev, ...savedSettings }));
          
          // Initialize text input values from saved settings
          setIncludeKeywordsText(savedSettings.includeKeywords?.join(", ") || "");
          setExcludeKeywordsText(savedSettings.excludeKeywords?.join(", ") || "");
          setEmailRecipientsText(savedSettings.emailRecipients?.join(", ") || "");
        }
      } catch (error) {
        console.error('[SettingsPanel] Failed to load from localStorage:', error);
      }
    };
    
    loadSettings();
  }, []);

  const handleTestDiscord = async () => {
    console.log('[Notifications] handleTestDiscord invoked', { webhookSet: !!settings.discordWebhook });
    // Do not block on missing webhook; proceed to backend for proper validation
    if (!settings.discordWebhook) {
      console.warn('[Notifications] Discord webhook missing; sending request anyway for diagnostics');
    }
    try {
      const res = await fetch(`${API_BASE}/api/test/discord`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          webhookUrl: settings.discordWebhook,
          title: "FWGS Monitor Test",
          description: "This is a test notification from your FWGS Product Monitor. If you're seeing this, your Discord integration is working correctly!",
          color: 0x00ff00,
        }),
      });
      if (!res.ok) {
        const data = await parseMaybeJSON(res);
        throw new Error(data?.detail || `Discord test failed (HTTP ${res.status})`);
      }
      toast({ title: "Discord Test Sent", description: "Check your Discord channel for the test message" });
    } catch (error: any) {
      console.error('Discord test failed:', error);
      
      // Extract error details from the response if available
      let errorMessage = "Please check your webhook URL";
      if (error?.context?.body) {
        try {
          const errorData = JSON.parse(error.context.body);
          errorMessage = errorData.error || errorData.message || errorMessage;
        } catch (e) {
          // Fall back to original error message
          errorMessage = error.message || errorMessage;
        }
      } else if (error?.message) {
        errorMessage = error.message;
      }
      
      toast({
        title: "Discord Test Failed",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handleTestEmail = async () => {
    console.log('[Notifications] handleTestEmail invoked', { mode: settings.emailMode, fromSet: !!settings.emailFrom, recipients: settings.emailRecipients });
    // Do not block on missing sender/recipients; backend will validate and return 400
    if (!settings.emailFrom || settings.emailRecipients.length === 0) {
      console.warn('[Notifications] Missing email from/recipients; sending request anyway for diagnostics');
    }

    if (settings.emailMode === 'smtp' && (!settings.smtpHost || !settings.smtpUsername || !settings.smtpPassword)) {
      console.warn('[Notifications] Incomplete SMTP settings; sending request anyway for diagnostics');
    }

    if (settings.emailMode === 'sendgrid' && !settings.sendgridApiKey) {
      console.warn('[Notifications] Missing SendGrid API key; sending request anyway for diagnostics');
    }
    try {
      const res = await fetch(`${API_BASE}/api/test/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: settings.emailMode,
          to: settings.emailRecipients,
          from_email: settings.emailFrom,
          subject: "FWGS Monitor Test Email",
          text: "This is a test email from your FWGS Product Monitor. If you're reading this, your email integration is working correctly!",
          html: `
            <h2>FWGS Monitor Test Email</h2>
            <p>This is a test email from your FWGS Product Monitor.</p>
            <p>If you're reading this, your email integration is working correctly!</p>
            <hr>
            <p><small>Sent at: ${new Date().toLocaleString()}</small></p>
          `,
          smtpHost: settings.smtpHost,
          smtpPort: settings.smtpPort,
          smtpUsername: settings.smtpUsername,
          smtpPassword: settings.smtpPassword,
          sendgridApiKey: settings.sendgridApiKey,
        }),
      });
      if (!res.ok) {
        const data = await parseMaybeJSON(res);
        throw new Error(data?.detail || `Email test failed (HTTP ${res.status})`);
      }
      toast({ title: "Email Test Sent", description: "Check your inbox for the test email" });
    } catch (error: any) {
      console.error('Email test failed:', error);
      
      // Extract error details from the response if available
      let errorMessage = "Please check your email configuration";
      if (error?.context?.body) {
        try {
          const errorData = JSON.parse(error.context.body);
          errorMessage = errorData.error || errorData.message || errorMessage;
        } catch (e) {
          // Fall back to original error message
          errorMessage = error.message || errorMessage;
        }
      } else if (error?.message) {
        errorMessage = error.message;
      }
      
      toast({
        title: "Email Test Failed",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handleValidateToken = async () => {
    try {
      // TODO: Implement API call to validate payment token
      toast({ title: "Token Valid", description: "Payment token validated successfully" });
    } catch {
      toast({ title: "Token Invalid", description: "Please check your payment token", variant: "destructive" });
    }
  };

  const toggleSensitive = (field: string) => {
    setShowSensitive(prev => ({ ...prev, [field]: !prev[field] }));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Settings</h2>
          <p className="text-muted-foreground">Configure your FWGS Product Monitor settings</p>
        </div>
        <div className="flex items-center gap-2">
          {hasChanges && (
            <Badge variant="outline" className="text-yellow-600 border-yellow-600">
              Unsaved Changes
            </Badge>
          )}
          <Button variant="outline" onClick={handleReset}>
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset
          </Button>
          <Button onClick={handleSave}>
            <Save className="h-4 w-4 mr-2" />
            Save to Browser
          </Button>
          <Button 
            onClick={handleApplySettings}
            className="bg-green-600 hover:bg-green-700 text-white"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Apply to Container
          </Button>
        </div>
      </div>

      <Tabs defaultValue="monitor" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="monitor">Monitor</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="payment">Payment</TabsTrigger>
          <TabsTrigger value="advanced">Advanced</TabsTrigger>
        </TabsList>

        <TabsContent value="monitor" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Monitor Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="categoryId">Category ID</Label>
                  <Input
                    id="categoryId"
                    value={settings.categoryId}
                    onChange={(e) => handleInputChange("categoryId", e.target.value)}
                    placeholder="4036262580"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="scrapeInterval">Scrape Interval (minutes)</Label>
                  <Input
                    id="scrapeInterval"
                    type="number"
                    value={settings.scrapeInterval}
                    onChange={(e) => handleInputChange("scrapeInterval", parseInt(e.target.value))}
                    min={1}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="includeKeywords">Include Keywords (comma-separated)</Label>
                <Textarea
                    id="includeKeywords"
                    value={includeKeywordsText}
                    onChange={(e) => { setIncludeKeywordsText(e.target.value); markDirty(); }}
                    // no placeholder
                    rows={2}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="excludeKeywords">Exclude Keywords (comma-separated)</Label>
                <Textarea
                  id="excludeKeywords"
                  value={excludeKeywordsText}
                  onChange={(e) => { setExcludeKeywordsText(e.target.value); markDirty(); }}
                  // no placeholder
                  rows={2}
                
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="priceCap">Price Cap ($)</Label>
                  <Input
                    id="priceCap"
                    type="number"
                    value={settings.priceCap}
                    onChange={(e) => handleInputChange("priceCap", parseFloat(e.target.value))}
                    min={0}
                    step={0.01}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="minInventory">Min Inventory</Label>
                  <Input
                    id="minInventory"
                    type="number"
                    value={settings.minInventory}
                    onChange={(e) => handleInputChange("minInventory", parseInt(e.target.value))}
                    min={1}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="zipCode">Zip Code</Label>
                  <Input
                    id="zipCode"
                    value={settings.zipCode}
                    onChange={(e) => handleInputChange("zipCode", e.target.value)}
                    placeholder="19102"
                  />
                </div>
              </div>

              <Separator />

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="comingSoon">Coming Soon Detection</Label>
                  <div className="text-sm text-muted-foreground">Monitor and alert for coming soon products</div>
                </div>
                <Switch
                  id="comingSoon"
                  checked={settings.comingSoonDetection}
                  onCheckedChange={(checked) => handleInputChange("comingSoonDetection", checked)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="dryRun">Dry Run Mode</Label>
                  <div className="text-sm text-muted-foreground">Never attempt actual payments, just log and alert</div>
                </div>
                <Switch
                  id="dryRun"
                  checked={settings.dryRunMode}
                  onCheckedChange={(checked) => handleInputChange("dryRunMode", checked)}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Discord Notifications</CardTitle>
                <Button variant="outline" size="sm" onClick={handleTestDiscord}>
                  <TestTube className="h-4 w-4 mr-2" />
                  Test Discord
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="discordWebhook">Discord Webhook URL</Label>
                <div className="relative">
                  <Input
                    id="discordWebhook"
                    type={showSensitive.discord ? "text" : "password"}
                    value={settings.discordWebhook}
                    onChange={(e) => handleInputChange("discordWebhook", e.target.value)}
                    placeholder="https://discord.com/api/webhooks/..."
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-2 top-1/2 -translate-y-1/2"
                    onClick={() => toggleSensitive("discord")}
                  >
                    {showSensitive.discord ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Email Notifications</CardTitle>
                <Button variant="outline" size="sm" onClick={handleTestEmail}>
                  <Send className="h-4 w-4 mr-2" />
                  Test Email
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="emailMode">Email Service</Label>
                <Select
                  value={settings.emailMode}
                  onValueChange={(value: "smtp" | "sendgrid") => handleInputChange("emailMode", value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="smtp">SMTP</SelectItem>
                    <SelectItem value="sendgrid">SendGrid</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {settings.emailMode === "smtp" && (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="smtpHost">SMTP Host</Label>
                      <Input
                        id="smtpHost"
                        value={settings.smtpHost}
                        onChange={(e) => handleInputChange("smtpHost", e.target.value)}
                        placeholder="smtp.gmail.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="smtpPort">SMTP Port</Label>
                      <Input
                        id="smtpPort"
                        type="number"
                        value={settings.smtpPort}
                        onChange={(e) => handleInputChange("smtpPort", parseInt(e.target.value))}
                        placeholder="587"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="smtpUsername">Username</Label>
                      <Input
                        id="smtpUsername"
                        value={settings.smtpUsername}
                        onChange={(e) => handleInputChange("smtpUsername", e.target.value)}
                        placeholder="your-email@gmail.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="smtpPassword">Password</Label>
                      <div className="relative">
                        <Input
                          id="smtpPassword"
                          type={showSensitive.smtp ? "text" : "password"}
                          value={settings.smtpPassword}
                          onChange={(e) => handleInputChange("smtpPassword", e.target.value)}
                          placeholder="App password"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="absolute right-2 top-1/2 -translate-y-1/2"
                          onClick={() => toggleSensitive("smtp")}
                        >
                          {showSensitive.smtp ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {settings.emailMode === "sendgrid" && (
                <div className="space-y-2">
                  <Label htmlFor="sendgridApiKey">SendGrid API Key</Label>
                  <div className="relative">
                    <Input
                      id="sendgridApiKey"
                      type={showSensitive.sendgrid ? "text" : "password"}
                      value={settings.sendgridApiKey}
                      onChange={(e) => handleInputChange("sendgridApiKey", e.target.value)}
                      placeholder="SG...."
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-2 top-1/2 -translate-y-1/2"
                      onClick={() => toggleSensitive("sendgrid")}
                    >
                      {showSensitive.sendgrid ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="emailFrom">From Email</Label>
                  <Input
                    id="emailFrom"
                    value={settings.emailFrom}
                    onChange={(e) => handleInputChange("emailFrom", e.target.value)}
                    placeholder="noreply@example.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="emailRecipients">Recipients (comma-separated)</Label>
                  <Input
                    id="emailRecipients"
                    value={emailRecipientsText}
                    onChange={(e) => { setEmailRecipientsText(e.target.value); markDirty(); }}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payment" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Payment Configuration</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Enter your payment information for automated checkout. This will be saved to the container's .env file.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Personal Information */}
              <div className="space-y-4 pb-4 border-b">
                <h3 className="font-semibold text-sm">Personal Information</h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="firstName">First Name</Label>
                    <Input
                      id="firstName"
                      value={settings.firstName || ""}
                      onChange={(e) => handleInputChange("firstName", e.target.value)}
                      placeholder="John"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lastName">Last Name</Label>
                    <Input
                      id="lastName"
                      value={settings.lastName || ""}
                      onChange={(e) => handleInputChange("lastName", e.target.value)}
                      placeholder="Doe"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={settings.email || ""}
                      onChange={(e) => handleInputChange("email", e.target.value)}
                      placeholder="john.doe@example.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone</Label>
                    <Input
                      id="phone"
                      type="tel"
                      value={settings.phone || ""}
                      onChange={(e) => handleInputChange("phone", e.target.value)}
                      placeholder="555-123-4567"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="address">Address</Label>
                  <Input
                    id="address"
                    value={settings.address || ""}
                    onChange={(e) => handleInputChange("address", e.target.value)}
                    placeholder="123 Main St, Apt 4B"
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="city">City</Label>
                    <Input
                      id="city"
                      value={settings.city || ""}
                      onChange={(e) => handleInputChange("city", e.target.value)}
                      placeholder="Philadelphia"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="billingState">State</Label>
                    <Input
                      id="billingState"
                      value={settings.billingState || ""}
                      onChange={(e) => handleInputChange("billingState", e.target.value)}
                      placeholder="PA"
                      maxLength={2}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="zipCode">Zip Code</Label>
                    <Input
                      id="zipCode"
                      value={settings.zipCode || ""}
                      onChange={(e) => handleInputChange("zipCode", e.target.value)}
                      placeholder="19102"
                    />
                  </div>
                </div>
              </div>

              {/* Card Information */}
              <div className="space-y-4">
                <h3 className="font-semibold text-sm">Card Information</h3>
                
              <div className="space-y-2">
                <Label htmlFor="cardholderName">Cardholder Name</Label>
                <Input
                  id="cardholderName"
                  value={settings.cardholderName}
                  onChange={(e) => handleInputChange("cardholderName", e.target.value)}
                  placeholder="JOHN DOE"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="cardNumber">Card Number</Label>
                <div className="relative">
                  <Input
                    id="cardNumber"
                    type={showSensitive.cardNumber ? "text" : "password"}
                    value={settings.cardNumber || ""}
                    onChange={(e) => handleInputChange("cardNumber", e.target.value)}
                    placeholder="1234 5678 9012 3456"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-2 top-1/2 -translate-y-1/2"
                    onClick={() => toggleSensitive("cardNumber")}
                  >
                    {showSensitive.cardNumber ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="expiry">Expiry (MM/YY)</Label>
                  <Input
                    id="expiry"
                    value={settings.expiry || ""}
                    onChange={(e) => handleInputChange("expiry", e.target.value)}
                    placeholder="12/28"
                    maxLength={5}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cvv">CVV</Label>
                  <div className="relative">
                    <Input
                      id="cvv"
                      type={showSensitive.cvv ? "text" : "password"}
                      value={settings.cvv || ""}
                      onChange={(e) => handleInputChange("cvv", e.target.value)}
                      placeholder="123"
                      maxLength={4}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-2 top-1/2 -translate-y-1/2"
                      onClick={() => toggleSensitive("cvv")}
                    >
                      {showSensitive.cvv ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="advanced" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Advanced Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="baseUrl">Base URL</Label>
                <Input
                  id="baseUrl"
                  value={settings.baseUrl}
                  onChange={(e) => handleInputChange("baseUrl", e.target.value)}
                  placeholder="https://www.finewineandgoodspirits.com"
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="concurrency">Concurrency</Label>
                  <Input
                    id="concurrency"
                    type="number"
                    value={settings.concurrency}
                    onChange={(e) => handleInputChange("concurrency", parseInt(e.target.value))}
                    min={1}
                    max={10}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="retryCount">Retry Count</Label>
                  <Input
                    id="retryCount"
                    type="number"
                    value={settings.retryCount}
                    onChange={(e) => handleInputChange("retryCount", parseInt(e.target.value))}
                    min={0}
                    max={10}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="logLevel">Log Level</Label>
                  <Select
                    value={settings.logLevel}
                    onValueChange={(value: Settings["logLevel"]) => handleInputChange("logLevel", value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DEBUG">DEBUG</SelectItem>
                      <SelectItem value="INFO">INFO</SelectItem>
                      <SelectItem value="WARNING">WARNING</SelectItem>
                      <SelectItem value="ERROR">ERROR</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="headless">Headless Mode</Label>
                  <div className="text-sm text-muted-foreground">Run browser automation in headless mode</div>
                </div>
                <Switch
                  id="headless"
                  checked={settings.headlessMode}
                  onCheckedChange={(checked) => handleInputChange("headlessMode", checked)}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
