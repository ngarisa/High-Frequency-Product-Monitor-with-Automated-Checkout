import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Switch } from '../components/ui/switch';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { toast } from 'sonner';
import { 
  Play, 
  Square, 
  RotateCcw, 
  MessageSquare, 
  Mail,
  CheckCircle,
  AlertCircle,
  Clock,
  Stethoscope
} from 'lucide-react';
import { api } from '../lib/api';

export default function Dashboard() {
  const [autoRefresh, setAutoRefresh] = useState(false);
  const queryClient = useQueryClient();

  // Queries
  const { data: status } = useQuery({
    queryKey: ['status'],
    queryFn: api.getStatus,
    refetchInterval: autoRefresh ? 3000 : false,
  });

  const { data: logs } = useQuery({
    queryKey: ['logs'],
    queryFn: api.getLogs,
    refetchInterval: autoRefresh ? 5000 : false,
  });

  // Mutations
  const startMutation = useMutation({
    mutationFn: api.startMonitor,
    onSuccess: () => {
      toast.success('Monitor started successfully');
      queryClient.invalidateQueries({ queryKey: ['status'] });
    },
    onError: (error: any) => {
      toast.error(`Failed to start monitor: ${error.message}`);
    },
  });

  const stopMutation = useMutation({
    mutationFn: api.stopMonitor,
    onSuccess: () => {
      toast.success('Monitor stopped successfully');
      queryClient.invalidateQueries({ queryKey: ['status'] });
    },
    onError: (error: any) => {
      toast.error(`Failed to stop monitor: ${error.message}`);
    },
  });

  const runOnceMutation = useMutation({
    mutationFn: api.runOnce,
    onSuccess: (data) => {
      toast.success(`Single scrape completed (req: ${data.requestId})`);
      queryClient.invalidateQueries({ queryKey: ['logs'] });
    },
    onError: (error: any) => {
      toast.error(`Single scrape failed: ${error.message}`);
    },
  });

  const testDiscordMutation = useMutation({
    mutationFn: api.testDiscord,
    onSuccess: (data) => {
      if (data.status === 204) {
        toast.success(`Discord test successful! Status: ${data.status} (req: ${data.requestId})`);
      } else {
        toast.error(`Discord test failed. Status: ${data.status}`);
      }
    },
    onError: (error: any) => {
      toast.error(`Discord test failed: ${error.message}`);
    },
  });

  const testEmailMutation = useMutation({
    mutationFn: api.testEmail,
    onSuccess: (data) => {
      if (data.status >= 200 && data.status < 300) {
        toast.success(`Email test successful! Status: ${data.status} (req: ${data.requestId})`);
      } else {
        toast.error(`Email test failed. Status: ${data.status}`);
      }
    },
    onError: (error: any) => {
      toast.error(`Email test failed: ${error.message}`);
    },
  });

  const configCheckMutation = useMutation({
    mutationFn: api.configCheck,
    onSuccess: (data) => {
      const results = Object.entries(data).map(([key, config]: [string, any]) => {
        const checks = Object.entries(config).filter(([k]) => k !== 'source');
        return `${key}: ${checks.map(([k, v]) => `${k} ${v}`).join(', ')}`;
      }).join('\n');
      
      toast.success(`Configuration Check Results:\n${results}`);
    },
    onError: (error: any) => {
      toast.error(`Config check failed: ${error.message}`);
    },
  });

  const getStatusBadge = () => {
    if (!status) return <Badge variant="secondary">Unknown</Badge>;
    
    switch (status.state) {
      case 'running':
        return <Badge variant="default" className="bg-green-600"><Play className="w-3 h-3 mr-1" />Running</Badge>;
      case 'stopped':
        return <Badge variant="secondary"><Square className="w-3 h-3 mr-1" />Stopped</Badge>;
      default:
        return <Badge variant="destructive"><AlertCircle className="w-3 h-3 mr-1" />Error</Badge>;
    }
  };

  const isRunning = status?.state === 'running';
  const isAnyMutationLoading = [
    startMutation.isPending,
    stopMutation.isPending,
    runOnceMutation.isPending,
    testDiscordMutation.isPending,
    testEmailMutation.isPending,
    configCheckMutation.isPending
  ].some(Boolean);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">Monitor and control your product scraping service</p>
        </div>
        
        <div className="flex items-center space-x-2">
          <Switch
            id="auto-refresh"
            checked={autoRefresh}
            onCheckedChange={setAutoRefresh}
          />
          <Label htmlFor="auto-refresh">Auto-refresh</Label>
        </div>
      </div>

      {/* Status Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Monitor Status</span>
            {getStatusBadge()}
          </CardTitle>
          <CardDescription>
            Current state of the product monitoring service
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Health</p>
              <p className="font-medium">{status?.health || 'Unknown'}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Last Run</p>
              <p className="font-medium">{status?.lastRunAt || 'Never'}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Next Run ETA</p>
              <p className="font-medium">{status?.nextRunEta || 'N/A'}</p>
            </div>
          </div>
          
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => startMutation.mutate()}
              disabled={isRunning || isAnyMutationLoading}
              className="flex items-center gap-2"
            >
              <Play className="w-4 h-4" />
              Start
            </Button>
            
            <Button
              variant="destructive"
              onClick={() => stopMutation.mutate()}
              disabled={!isRunning || isAnyMutationLoading}
              className="flex items-center gap-2"
            >
              <Square className="w-4 h-4" />
              Stop
            </Button>
            
            <Button
              variant="outline"
              onClick={() => runOnceMutation.mutate()}
              disabled={isAnyMutationLoading}
              className="flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Run Once
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Test Notifications */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5" />
              Discord Test
            </CardTitle>
            <CardDescription>Test Discord webhook notification</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => testDiscordMutation.mutate()}
              disabled={isAnyMutationLoading}
              className="w-full"
            >
              Send Test Discord Message
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="w-5 h-5" />
              Email Test
            </CardTitle>
            <CardDescription>Test email notification delivery</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => testEmailMutation.mutate()}
              disabled={isAnyMutationLoading}
              className="w-full"
            >
              Send Test Email
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Diagnostics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Stethoscope className="w-5 h-5" />
            Diagnostics
          </CardTitle>
          <CardDescription>Run system diagnostics and configuration checks</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="outline"
            onClick={() => configCheckMutation.mutate()}
            disabled={isAnyMutationLoading}
            className="flex items-center gap-2"
          >
            <CheckCircle className="w-4 h-4" />
            Run Configuration Check
          </Button>
        </CardContent>
      </Card>

      {/* Live Logs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Live Logs
          </CardTitle>
          <CardDescription>
            Recent activity logs {autoRefresh && '(auto-refreshing)'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            value={logs?.logs?.slice(-20).join('\n') || 'No logs available'}
            readOnly
            className="h-48 font-mono text-xs"
          />
        </CardContent>
      </Card>
    </div>
  );
}