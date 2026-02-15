import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { Download, Search, Filter, ExternalLink } from "lucide-react";

interface ActivityEvent {
  id: string;
  timestamp: Date;
  type: "FOUND_MATCH" | "CHECKOUT_ATTEMPT" | "SUCCESS" | "ERROR" | "NOTIFY_SENT";
  productName: string;
  store: string;
  price: number;
  details: string;
  url?: string;
}

export function ActivityTable() {
  const [events] = useState<ActivityEvent[]>([
    {
      id: "1",
      timestamp: new Date(Date.now() - 1000 * 60 * 15),
      type: "FOUND_MATCH",
      productName: "W.L. Weller Special Reserve",
      store: "Store #5502",
      price: 89.99,
      details: "Product matched include keywords: weller",
      url: "https://www.finewineandgoodspirits.com/product-123"
    },
    {
      id: "2",
      timestamp: new Date(Date.now() - 1000 * 60 * 12),
      type: "NOTIFY_SENT",
      productName: "W.L. Weller Special Reserve",
      store: "Store #5502",
      price: 89.99,
      details: "Discord and email notifications sent successfully"
    },
    {
      id: "3",
      timestamp: new Date(Date.now() - 1000 * 60 * 10),
      type: "CHECKOUT_ATTEMPT",
      productName: "W.L. Weller Special Reserve",
      store: "Store #5502",
      price: 89.99,
      details: "Auto-checkout initiated for available product"
    },
    {
      id: "4",
      timestamp: new Date(Date.now() - 1000 * 60 * 8),
      type: "SUCCESS",
      productName: "W.L. Weller Special Reserve",
      store: "Store #5502",
      price: 89.99,
      details: "Checkout completed successfully - order confirmation received"
    },
    {
      id: "5",
      timestamp: new Date(Date.now() - 1000 * 60 * 45),
      type: "FOUND_MATCH",
      productName: "Eagle Rare 10 Year",
      store: "Store #3301",
      price: 64.99,
      details: "Product matched include keywords: eagle rare",
      url: "https://www.finewineandgoodspirits.com/product-456"
    },
    {
      id: "6",
      timestamp: new Date(Date.now() - 1000 * 60 * 42),
      type: "ERROR",
      productName: "Eagle Rare 10 Year",
      store: "Store #3301",
      price: 64.99,
      details: "Checkout failed - product went out of stock during checkout process"
    },
    {
      id: "7",
      timestamp: new Date(Date.now() - 1000 * 60 * 120),
      type: "FOUND_MATCH",
      productName: "Blanton's Single Barrel",
      store: "Online Exclusive",
      price: 199.99,
      details: "Product matched include keywords: blantons",
      url: "https://www.finewineandgoodspirits.com/product-789"
    },
  ]);

  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const filteredEvents = events.filter(event => {
    const matchesSearch = event.productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         event.store.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         event.details.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = typeFilter === "all" || event.type === typeFilter;
    return matchesSearch && matchesType;
  });

  const handleDownloadCSV = () => {
    const csv = [
      "timestamp,type,product_name,store,price,details,url",
      ...filteredEvents.map(event => 
        `"${event.timestamp.toISOString()}","${event.type}","${event.productName}","${event.store}",${event.price},"${event.details}","${event.url || ""}"`
      )
    ].join("\n");
    
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fwgs-activity-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast({
      title: "Activity Exported",
      description: "CSV file downloaded successfully",
    });
  };

  const getEventBadge = (type: ActivityEvent["type"]) => {
    switch (type) {
      case "FOUND_MATCH":
        return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">Found Match</Badge>;
      case "CHECKOUT_ATTEMPT":
        return <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">Checkout Attempt</Badge>;
      case "SUCCESS":
        return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Success</Badge>;
      case "ERROR":
        return <Badge variant="destructive">Error</Badge>;
      case "NOTIFY_SENT":
        return <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">Notification Sent</Badge>;
      default:
        return <Badge variant="secondary">{type}</Badge>;
    }
  };

  const eventCounts = {
    total: events.length,
    matches: events.filter(e => e.type === "FOUND_MATCH").length,
    attempts: events.filter(e => e.type === "CHECKOUT_ATTEMPT").length,
    successes: events.filter(e => e.type === "SUCCESS").length,
    errors: events.filter(e => e.type === "ERROR").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Activity & Events</h2>
          <p className="text-muted-foreground">
            Monitor all bot activities and events
          </p>
        </div>
        <Button variant="outline" onClick={handleDownloadCSV}>
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-blue-600">{eventCounts.total}</div>
            <div className="text-sm text-muted-foreground">Total Events</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-purple-600">{eventCounts.matches}</div>
            <div className="text-sm text-muted-foreground">Product Matches</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-yellow-600">{eventCounts.attempts}</div>
            <div className="text-sm text-muted-foreground">Checkout Attempts</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-green-600">{eventCounts.successes}</div>
            <div className="text-sm text-muted-foreground">Successful Purchases</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-red-600">{eventCounts.errors}</div>
            <div className="text-sm text-muted-foreground">Errors</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex gap-4 items-center">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search products, stores, or details..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Events</SelectItem>
                  <SelectItem value="FOUND_MATCH">Found Matches</SelectItem>
                  <SelectItem value="CHECKOUT_ATTEMPT">Checkout Attempts</SelectItem>
                  <SelectItem value="SUCCESS">Successes</SelectItem>
                  <SelectItem value="ERROR">Errors</SelectItem>
                  <SelectItem value="NOTIFY_SENT">Notifications</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Events Table */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Events ({filteredEvents.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredEvents.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {searchTerm || typeFilter !== "all" ? "No events match your filters" : "No events recorded yet"}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Store</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEvents.map((event) => (
                  <TableRow key={event.id}>
                    <TableCell className="font-mono text-sm">
                      {event.timestamp.toLocaleString()}
                    </TableCell>
                    <TableCell>
                      {getEventBadge(event.type)}
                    </TableCell>
                    <TableCell className="font-medium">
                      {event.productName}
                    </TableCell>
                    <TableCell>
                      {event.store}
                    </TableCell>
                    <TableCell className="font-mono">
                      ${event.price.toFixed(2)}
                    </TableCell>
                    <TableCell className="max-w-xs truncate" title={event.details}>
                      {event.details}
                    </TableCell>
                    <TableCell>
                      {event.url && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => window.open(event.url, "_blank")}
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}