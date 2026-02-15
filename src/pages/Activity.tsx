import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Badge } from '../components/ui/badge';
import { Download, Search } from 'lucide-react';

// Mock data for demonstration
const mockEvents = [
  {
    id: '1',
    timestamp: '2024-01-20T10:30:00Z',
    type: 'PRODUCT_NEW',
    product: 'Blanton\'s Single Barrel Bourbon',
    store: 'Store #101',
    price: 89.99,
    details: 'New product detected in whiskey category',
  },
  {
    id: '2',
    timestamp: '2024-01-20T10:25:00Z',
    type: 'PRODUCT_AVAILABLE',
    product: 'Pappy Van Winkle 15 Year',
    store: 'Store #203',
    price: 799.99,
    details: 'Product back in stock (quantity: 2)',
  },
  {
    id: '3',
    timestamp: '2024-01-20T10:20:00Z',
    type: 'NOTIFY_SENT',
    product: 'Eagle Rare 10 Year',
    store: 'Online',
    price: 34.99,
    details: 'Discord notification sent successfully',
  },
  {
    id: '4',
    timestamp: '2024-01-20T10:15:00Z',
    type: 'SCRAPE_COMPLETED',
    product: 'Category 4036262580',
    store: 'All Stores',
    price: null,
    details: 'Full catalog scrape completed (1,247 products)',
  },
  {
    id: '5',
    timestamp: '2024-01-20T10:10:00Z',
    type: 'ERROR',
    product: 'N/A',
    store: 'N/A',
    price: null,
    details: 'Failed to connect to Discord webhook',
  },
];

export default function Activity() {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('today');

  const getEventTypeBadge = (type: string) => {
    const colors = {
      'PRODUCT_NEW': 'bg-green-600',
      'PRODUCT_AVAILABLE': 'bg-blue-600',
      'NOTIFY_SENT': 'bg-purple-600',
      'SCRAPE_COMPLETED': 'bg-gray-600',
      'ERROR': 'bg-red-600',
    };
    
    return (
      <Badge className={colors[type as keyof typeof colors] || 'bg-gray-600'}>
        {type.replace('_', ' ')}
      </Badge>
    );
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  const formatPrice = (price: number | null) => {
    return price ? `$${price.toFixed(2)}` : 'N/A';
  };

  const filteredEvents = mockEvents.filter(event => {
    const matchesSearch = searchTerm === '' || 
      event.product.toLowerCase().includes(searchTerm.toLowerCase()) ||
      event.details.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesType = typeFilter === 'all' || event.type === typeFilter;
    
    // For demo purposes, all events match date filter
    const matchesDate = true;
    
    return matchesSearch && matchesType && matchesDate;
  });

  const handleExport = () => {
    const csv = [
      'Timestamp,Type,Product,Store,Price,Details',
      ...filteredEvents.map(event => 
        `${event.timestamp},${event.type},"${event.product}","${event.store}",${event.price || ''},"${event.details}"`
      )
    ].join('\n');
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'activity-log.csv';
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Activity</h1>
          <p className="text-muted-foreground">Monitor system events and product changes</p>
        </div>
        
        <Button onClick={handleExport} className="flex items-center gap-2">
          <Download className="w-4 h-4" />
          Export CSV
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
          <CardDescription>Filter activity events</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                <Input
                  placeholder="Search products, events..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filter by type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="PRODUCT_NEW">New Products</SelectItem>
                <SelectItem value="PRODUCT_AVAILABLE">Back in Stock</SelectItem>
                <SelectItem value="NOTIFY_SENT">Notifications</SelectItem>
                <SelectItem value="SCRAPE_COMPLETED">Scrapes</SelectItem>
                <SelectItem value="ERROR">Errors</SelectItem>
              </SelectContent>
            </Select>
            
            <Select value={dateFilter} onValueChange={setDateFilter}>
              <SelectTrigger className="w-32">
                <SelectValue placeholder="Date range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="week">This Week</SelectItem>
                <SelectItem value="month">This Month</SelectItem>
                <SelectItem value="all">All Time</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Activity Table */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
          <CardDescription>
            {filteredEvents.length} events found
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredEvents.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              No events found matching your filters.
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
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEvents.map((event) => (
                  <TableRow key={event.id}>
                    <TableCell className="font-mono text-sm">
                      {formatTimestamp(event.timestamp)}
                    </TableCell>
                    <TableCell>
                      {getEventTypeBadge(event.type)}
                    </TableCell>
                    <TableCell className="font-medium max-w-[200px] truncate">
                      {event.product}
                    </TableCell>
                    <TableCell>{event.store}</TableCell>
                    <TableCell>{formatPrice(event.price)}</TableCell>
                    <TableCell className="max-w-[300px] truncate">
                      {event.details}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-green-600">
              {mockEvents.filter(e => e.type === 'PRODUCT_NEW').length}
            </div>
            <p className="text-xs text-muted-foreground">New products today</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-blue-600">
              {mockEvents.filter(e => e.type === 'PRODUCT_AVAILABLE').length}
            </div>
            <p className="text-xs text-muted-foreground">Back in stock</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-purple-600">
              {mockEvents.filter(e => e.type === 'NOTIFY_SENT').length}
            </div>
            <p className="text-xs text-muted-foreground">Notifications sent</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-red-600">
              {mockEvents.filter(e => e.type === 'ERROR').length}
            </div>
            <p className="text-xs text-muted-foreground">Errors today</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}