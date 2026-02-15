export interface StatusResponse {
  state: string;
  lastRunAt?: string;
  nextRunEta?: string;
  pid?: number;
  health: string;
}

export interface LogsResponse {
  logs: string[];
}

export interface TestNotificationResponse {
  provider: string;
  status: number;
  requestId: string;
  responseSnippet?: string;
  timestamp: string;
}

export interface SettingsResponse {
  categoryId: string;
  scrapeInterval: number;
  includeKeywords: string[];
  excludeKeywords: string[];
  priceCap: number;
  minInventory: number;
  zipCode: string;
  comingSoonDetection: boolean;
  dryRunMode: boolean;
  enableWatchlist: boolean;
  enableFrontPageScanner: boolean;
  enableReleaseScanner: boolean;
  watchlistIds: string[];
  notifyVia: string;
  backendApiBase: string;
  dashboardApiKey: string;
  discordWebhookUrl: string;
  emailMode: string;
  emailFrom: string;
  emailTo: string[];
  smtpHost: string;
  smtpPort: number;
  smtpUsername: string;
  smtpPassword: string;
  sendgridApiKey: string;
  paymentToken: string;
  cardholderName: string;
  billingAddress: string;
  billingCity: string;
  billingZip: string;
  baseUrl: string;
  concurrency: number;
  retries: number;
  backoff: number;
  logLevel: string;
}

export interface KeywordsResponse {
  include: string[];
  exclude: string[];
}