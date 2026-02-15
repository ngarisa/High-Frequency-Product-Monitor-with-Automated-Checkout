import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { Plus, Trash2, Download, Upload, Search, RefreshCw } from "lucide-react";

interface Keyword {
  id: string;
  word: string;
  type: "include" | "exclude";
  matches: number;
  lastMatch?: string;
  createdAt: Date;
}

export function KeywordsManager() {
  const [keywords, setKeywords] = useState<Keyword[]>([]);

  const [newKeyword, setNewKeyword] = useState("");
  const [newType, setNewType] = useState<"include" | "exclude">("include");
  const [searchTerm, setSearchTerm] = useState("");

  // Load keywords from localStorage on component mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem("fwgs_settings");
      if (raw) {
        const savedSettings = JSON.parse(raw);
        const includeKeywords = savedSettings.includeKeywords || [];
        const excludeKeywords = savedSettings.excludeKeywords || [];
        
        // Convert arrays to Keyword objects
        const keywordObjects: Keyword[] = [
          ...includeKeywords.map((word: string, index: number) => ({
            id: `inc-${index}`,
            word: word,
            type: "include" as const,
            matches: 0,
            createdAt: new Date(),
          })),
          ...excludeKeywords.map((word: string, index: number) => ({
            id: `exc-${index}`,
            word: word,
            type: "exclude" as const,
            matches: 0,
            createdAt: new Date(),
          }))
        ];
        
        setKeywords(keywordObjects);
      }
    } catch (error) {
      console.error("Failed to load keywords from localStorage:", error);
    }
  }, []);

  // Save keywords back to localStorage
  const saveKeywordsToStorage = (newKeywords: Keyword[]) => {
    try {
      const raw = localStorage.getItem("fwgs_settings");
      const savedSettings = raw ? JSON.parse(raw) : {};
      
      const includeKeywords = newKeywords
        .filter(k => k.type === "include")
        .map(k => k.word);
      const excludeKeywords = newKeywords
        .filter(k => k.type === "exclude")
        .map(k => k.word);
      
      const updatedSettings = {
        ...savedSettings,
        includeKeywords,
        excludeKeywords,
      };
      
      localStorage.setItem("fwgs_settings", JSON.stringify(updatedSettings));
    } catch (error) {
      console.error("Failed to save keywords to localStorage:", error);
    }
  };

  // Refresh keywords from localStorage
  const refreshKeywords = () => {
    try {
      const raw = localStorage.getItem("fwgs_settings");
      if (raw) {
        const savedSettings = JSON.parse(raw);
        const includeKeywords = savedSettings.includeKeywords || [];
        const excludeKeywords = savedSettings.excludeKeywords || [];
        
        // Convert arrays to Keyword objects
        const keywordObjects: Keyword[] = [
          ...includeKeywords.map((word: string, index: number) => ({
            id: `inc-${index}`,
            word: word,
            type: "include" as const,
            matches: 0,
            createdAt: new Date(),
          })),
          ...excludeKeywords.map((word: string, index: number) => ({
            id: `exc-${index}`,
            word: word,
            type: "exclude" as const,
            matches: 0,
            createdAt: new Date(),
          }))
        ];
        
        setKeywords(keywordObjects);
        toast({
          title: "Keywords Refreshed",
          description: "Keywords have been reloaded from settings",
        });
      }
    } catch (error) {
      console.error("Failed to refresh keywords from localStorage:", error);
      toast({
        title: "Refresh Failed",
        description: "Could not reload keywords from settings",
        variant: "destructive",
      });
    }
  };

  const filteredKeywords = keywords.filter(keyword =>
    keyword.word.toLowerCase().includes(searchTerm.toLowerCase()) ||
    keyword.lastMatch?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddKeyword = () => {
    if (!newKeyword.trim()) return;

    const keyword: Keyword = {
      id: Date.now().toString(),
      word: newKeyword.trim().toLowerCase(),
      type: newType,
      matches: 0,
      createdAt: new Date(),
    };

    const newKeywords = [...keywords, keyword];
    setKeywords(newKeywords);
    saveKeywordsToStorage(newKeywords);
    setNewKeyword("");
    
    toast({
      title: "Keyword Added",
      description: `"${keyword.word}" added as ${keyword.type} keyword`,
    });
  };

  const handleDeleteKeyword = (id: string) => {
    const keyword = keywords.find(k => k.id === id);
    const newKeywords = keywords.filter(k => k.id !== id);
    setKeywords(newKeywords);
    saveKeywordsToStorage(newKeywords);
    
    toast({
      title: "Keyword Deleted",
      description: `"${keyword?.word}" removed from ${keyword?.type} keywords`,
    });
  };

  const handleImportCSV = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".csv";
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const csv = e.target?.result as string;
          const lines = csv.split("\n");
          const imported: Keyword[] = [];
          
          lines.slice(1).forEach((line, index) => { // Skip header
            const [word, type] = line.split(",").map(s => s.trim());
            if (word && (type === "include" || type === "exclude")) {
              imported.push({
                id: `import_${Date.now()}_${index}`,
                word: word.toLowerCase(),
                type: type as "include" | "exclude",
                matches: 0,
                createdAt: new Date(),
              });
            }
          });
          
          setKeywords(prev => [...prev, ...imported]);
          toast({
            title: "Keywords Imported",
            description: `Imported ${imported.length} keywords from CSV`,
          });
        };
        reader.readAsText(file);
      }
    };
    input.click();
  };

  const handleExportCSV = () => {
    const csv = [
      "word,type,matches,last_match,created_at",
      ...keywords.map(k => 
        `"${k.word}","${k.type}",${k.matches},"${k.lastMatch || ""}","${k.createdAt.toISOString()}"`
      )
    ].join("\n");
    
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fwgs-keywords-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast({
      title: "Keywords Exported",
      description: "CSV file downloaded successfully",
    });
  };

  const includeCount = keywords.filter(k => k.type === "include").length;
  const excludeCount = keywords.filter(k => k.type === "exclude").length;
  const totalMatches = keywords.reduce((sum, k) => sum + k.matches, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Keywords Manager</h2>
          <p className="text-muted-foreground">
            Manage include and exclude keywords for product filtering
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={refreshKeywords}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button variant="outline" onClick={handleImportCSV}>
            <Upload className="h-4 w-4 mr-2" />
            Import CSV
          </Button>
          <Button variant="outline" onClick={handleExportCSV}>
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-green-600">{includeCount}</div>
            <div className="text-sm text-muted-foreground">Include Keywords</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-red-600">{excludeCount}</div>
            <div className="text-sm text-muted-foreground">Exclude Keywords</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-blue-600">{keywords.length}</div>
            <div className="text-sm text-muted-foreground">Total Keywords</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-purple-600">{totalMatches}</div>
            <div className="text-sm text-muted-foreground">Total Matches</div>
          </CardContent>
        </Card>
      </div>

      {/* Add New Keyword */}
      <Card>
        <CardHeader>
          <CardTitle>Add New Keyword</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 items-end">
            <div className="flex-1 space-y-2">
              <Label htmlFor="newKeyword">Keyword</Label>
              <Input
                id="newKeyword"
                value={newKeyword}
                onChange={(e) => setNewKeyword(e.target.value)}
                placeholder="Enter keyword..."
                onKeyDown={(e) => e.key === "Enter" && handleAddKeyword()}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="keywordType">Type</Label>
              <Select value={newType} onValueChange={(value: "include" | "exclude") => setNewType(value)}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="include">Include</SelectItem>
                  <SelectItem value="exclude">Exclude</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleAddKeyword} disabled={!newKeyword.trim()}>
              <Plus className="h-4 w-4 mr-2" />
              Add
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Search and Filter */}
      <Card>
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search keywords or matches..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Keywords List */}
      <Card>
        <CardHeader>
          <CardTitle>Keywords ({filteredKeywords.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredKeywords.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {searchTerm ? "No keywords match your search" : "No keywords configured"}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredKeywords.map((keyword) => (
                <div key={keyword.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <Badge variant={keyword.type === "include" ? "default" : "destructive"}>
                      {keyword.type}
                    </Badge>
                    <div>
                      <div className="font-medium">"{keyword.word}"</div>
                      {keyword.lastMatch && (
                        <div className="text-sm text-muted-foreground">
                          Last match: {keyword.lastMatch}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="font-medium">{keyword.matches}</div>
                      <div className="text-sm text-muted-foreground">matches</div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteKeyword(keyword.id)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}