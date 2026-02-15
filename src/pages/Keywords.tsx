import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '../components/ui/form';
import { Input } from '../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';
import { Trash2, Plus, Download, Upload } from 'lucide-react';
import { api } from '../lib/api';

const keywordSchema = z.object({
  word: z.string().min(1, 'Keyword is required'),
  type: z.enum(['include', 'exclude']),
});

type KeywordFormData = z.infer<typeof keywordSchema>;

export default function Keywords() {
  const [showAddForm, setShowAddForm] = useState(false);
  const queryClient = useQueryClient();

  const { data: keywords, isLoading } = useQuery({
    queryKey: ['keywords'],
    queryFn: api.getKeywords,
  });

  const form = useForm<KeywordFormData>({
    resolver: zodResolver(keywordSchema),
    defaultValues: {
      word: '',
      type: 'include',
    },
  });

  const addKeywordMutation = useMutation({
    mutationFn: api.addKeyword,
    onSuccess: () => {
      toast.success('Keyword added successfully');
      queryClient.invalidateQueries({ queryKey: ['keywords'] });
      form.reset();
      setShowAddForm(false);
    },
    onError: (error: any) => {
      toast.error(`Failed to add keyword: ${error.message}`);
    },
  });

  const deleteKeywordMutation = useMutation({
    mutationFn: api.deleteKeyword,
    onSuccess: () => {
      toast.success('Keyword deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['keywords'] });
    },
    onError: (error: any) => {
      toast.error(`Failed to delete keyword: ${error.message}`);
    },
  });

  const importKeywordsMutation = useMutation({
    mutationFn: api.importKeywords,
    onSuccess: () => {
      toast.success('Keywords imported successfully');
      queryClient.invalidateQueries({ queryKey: ['keywords'] });
    },
    onError: (error: any) => {
      toast.error(`Failed to import keywords: ${error.message}`);
    },
  });

  const exportKeywordsMutation = useMutation({
    mutationFn: api.exportKeywords,
    onSuccess: (data) => {
      // Create a download link for the CSV
      const blob = new Blob([data.data], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'keywords.csv';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success('Keywords exported successfully');
    },
    onError: (error: any) => {
      toast.error(`Failed to export keywords: ${error.message}`);
    },
  });

  const onSubmit = (data: KeywordFormData) => {
    addKeywordMutation.mutate(data);
  };

  const handleDelete = (keywordId: string) => {
    if (confirm('Are you sure you want to delete this keyword?')) {
      deleteKeywordMutation.mutate(keywordId);
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // TODO: Parse CSV file and call import API
      importKeywordsMutation.mutate();
    }
  };

  const allKeywords = [
    ...(keywords?.include?.map((word: string) => ({ id: `inc-${word}`, word, type: 'include' })) || []),
    ...(keywords?.exclude?.map((word: string) => ({ id: `exc-${word}`, word, type: 'exclude' })) || [])
  ];

  if (isLoading) {
    return <div>Loading keywords...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Keywords</h1>
          <p className="text-muted-foreground">Manage include and exclude keywords for product filtering</p>
        </div>
        
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            onClick={() => exportKeywordsMutation.mutate()}
            disabled={exportKeywordsMutation.isPending}
            className="flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
          
          <div className="relative">
            <input
              type="file"
              accept=".csv"
              onChange={handleFileUpload}
              className="sr-only"
              id="csv-upload"
            />
            <Button
              variant="outline"
              onClick={() => document.getElementById('csv-upload')?.click()}
              className="flex items-center gap-2"
            >
              <Upload className="w-4 h-4" />
              Import CSV
            </Button>
          </div>
          
          <Button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Keyword
          </Button>
        </div>
      </div>

      {showAddForm && (
        <Card>
          <CardHeader>
            <CardTitle>Add New Keyword</CardTitle>
            <CardDescription>Add a keyword to include or exclude from product matching</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="flex items-end gap-4">
                <FormField
                  control={form.control}
                  name="word"
                  render={({ field }) => (
                    <FormItem className="flex-1">
                      <FormLabel>Keyword</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Enter keyword..." />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem className="w-32">
                      <FormLabel>Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="include">Include</SelectItem>
                          <SelectItem value="exclude">Exclude</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="flex gap-2">
                  <Button type="submit" disabled={addKeywordMutation.isPending}>
                    Add
                  </Button>
                  <Button variant="outline" type="button" onClick={() => setShowAddForm(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Current Keywords</CardTitle>
          <CardDescription>
            {allKeywords.length} keywords configured
          </CardDescription>
        </CardHeader>
        <CardContent>
          {allKeywords.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              No keywords configured. Add some keywords to start filtering products.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Keyword</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Last Matched</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {allKeywords.map((keyword) => (
                  <TableRow key={keyword.id}>
                    <TableCell className="font-medium">{keyword.word}</TableCell>
                    <TableCell>
                      <Badge variant={keyword.type === 'include' ? 'default' : 'destructive'}>
                        {keyword.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      Never {/* TODO: implement last matched tracking */}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(keyword.id)}
                        disabled={deleteKeywordMutation.isPending}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-green-600">
              {keywords?.include?.length || 0}
            </div>
            <p className="text-xs text-muted-foreground">Include keywords</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-red-600">
              {keywords?.exclude?.length || 0}
            </div>
            <p className="text-xs text-muted-foreground">Exclude keywords</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}