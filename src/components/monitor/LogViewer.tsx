import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Pause, Play, Trash2, Download, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";

interface LogEntry {
  id: string;
  timestamp: Date;
  level: "INFO" | "WARNING" | "ERROR" | "DEBUG";
  message: string;
  module?: string;
}

export function LogViewer() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isPaused, setIsPaused] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [lastFetchTime, setLastFetchTime] = useState<string | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  // Parse log string into structured log entry
  const parseLogEntry = (logString: string): LogEntry => {
    // Handle multiple formats:
    // "2025-10-05 18:52:59,716 [INFO] product_monitor_service.scraper: Release: fetching variant 1/2"
    // "2025-10-05T18:52:59,716 [INFO] product_monitor_service.scraper: Release: fetching variant 1/2"
    // "2025-10-04T18:23:23.315522 INFO __main__: FastAPI backend started"
    
    const timestampMatch = logString.match(/^(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d{3,6})?)/);
    
    let timestamp = new Date();
    if (timestampMatch) {
      // Convert space to T for ISO format and handle microseconds
      let isoString = timestampMatch[1].replace(' ', 'T');
      // Remove microseconds if present (keep only milliseconds)
      isoString = isoString.replace(/\.(\d{3})\d+/, '.$1');
      timestamp = new Date(isoString);
    }
    
    // Try bracket format first: [INFO] module:
    let levelMatch = logString.match(/\[(INFO|WARNING|ERROR|DEBUG)\]/);
    let moduleMatch = logString.match(/\[(?:INFO|WARNING|ERROR|DEBUG)\] ([^:]+):/);
    
    // If no bracket format, try space format: INFO module:
    if (!levelMatch) {
      levelMatch = logString.match(/\s(INFO|WARNING|ERROR|DEBUG)\s/);
      moduleMatch = logString.match(/\s(?:INFO|WARNING|ERROR|DEBUG)\s([^:]+):/);
    }
    
    const level = (levelMatch?.[1] as LogEntry["level"]) || "INFO";
    const module = moduleMatch?.[1] || undefined;
    
    // Extract message (everything after the module)
    let messageStart = 0;
    if (moduleMatch) {
      messageStart = logString.indexOf(':') + 1;
    } else if (levelMatch) {
      // Find the end of the level and module part
      const levelEnd = logString.indexOf(levelMatch[1]) + levelMatch[1].length;
      messageStart = logString.indexOf(':', levelEnd) + 1;
    }
    
    const message = messageStart > 0 ? logString.substring(messageStart).trim() : logString;

    return {
      id: Math.random().toString(36).substr(2, 9),
      timestamp,
      level,
      message,
      module,
    };
  };

  // Fetch logs from API
  const fetchLogs = async (since?: string) => {
    if (isLoading) return;
    
    setIsLoading(true);
    try {
      const response = await api.getLogs();
      const newLogs = response.logs.map(parseLogEntry);
      
      setLogs(prev => {
        // Merge with existing logs, avoiding duplicates
        const existingIds = new Set(prev.map(log => log.timestamp.getTime() + log.message));
        const uniqueNewLogs = newLogs.filter(log => 
          !existingIds.has(log.timestamp.getTime() + log.message)
        );
        const merged = [...prev, ...uniqueNewLogs];
        return merged.slice(-200); // Keep last 200 logs
      });
      
      setLastFetchTime(new Date().toISOString());
    } catch (error) {
      console.error('Failed to fetch logs:', error);
      // Add error log to display
      const errorLog: LogEntry = {
        id: Math.random().toString(36).substr(2, 9),
        timestamp: new Date(),
        level: "ERROR",
        message: `Failed to fetch logs: ${error instanceof Error ? error.message : 'Unknown error'}`,
        module: "logviewer",
      };
      setLogs(prev => [...prev, errorLog].slice(-200));
    } finally {
      setIsLoading(false);
    }
  };

  // Initial load and periodic refresh
  useEffect(() => {
    if (isPaused) return;

    // Initial fetch
    fetchLogs();

    // Set up periodic refresh
    const interval = setInterval(() => {
      fetchLogs(lastFetchTime || undefined);
    }, 2000); // Fetch every 2 seconds

    return () => clearInterval(interval);
  }, [isPaused, lastFetchTime]);

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (autoScroll && scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  }, [logs, autoScroll]);

  const handleClearLogs = () => {
    setLogs([]);
    setLastFetchTime(null);
  };

  const handleRefreshLogs = () => {
    fetchLogs();
  };

  const handleDownloadLogs = () => {
    const logText = logs.map(log => 
      `${log.timestamp.toISOString()} [${log.level}] ${log.module || 'unknown'}: ${log.message}`
    ).join('\n');
    
    const blob = new Blob([logText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fwgs-monitor-logs-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getLevelColor = (level: LogEntry["level"]) => {
    switch (level) {
      case "ERROR":
        return "bg-red-500/10 text-red-500 border-red-500/20";
      case "WARNING":
        return "bg-yellow-500/10 text-yellow-500 border-yellow-500/20";
      case "DEBUG":
        return "bg-blue-500/10 text-blue-500 border-blue-500/20";
      default:
        return "bg-green-500/10 text-green-500 border-green-500/20";
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            Live Logs
            {isLoading && <RefreshCw className="h-4 w-4 animate-spin" />}
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefreshLogs}
              disabled={isLoading}
              className="flex items-center gap-2"
            >
              <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsPaused(!isPaused)}
              className="flex items-center gap-2"
            >
              {isPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              {isPaused ? "Resume" : "Pause"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAutoScroll(!autoScroll)}
            >
              Auto-scroll: {autoScroll ? "On" : "Off"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadLogs}
              className="flex items-center gap-2"
            >
              <Download className="h-3 w-3" />
              Download
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleClearLogs}
              className="flex items-center gap-2"
            >
              <Trash2 className="h-3 w-3" />
              Clear
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-96 p-4" ref={scrollAreaRef}>
          <div className="space-y-2 font-mono text-sm">
            {logs.length === 0 ? (
              <div className="text-center text-muted-foreground py-8">
                {isLoading ? "Loading logs..." : "No logs available. Start the monitor to see activity."}
              </div>
            ) : (
              logs.map((log) => (
                <div key={log.id} className="flex items-start gap-3 p-2 rounded-md border bg-card">
                  <Badge variant="outline" className={`text-xs ${getLevelColor(log.level)}`}>
                    {log.level}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                      <span>{log.timestamp.toLocaleTimeString()}</span>
                      {log.module && <span>[{log.module}]</span>}
                    </div>
                    <div className="text-sm text-foreground break-words">
                      {log.message}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}