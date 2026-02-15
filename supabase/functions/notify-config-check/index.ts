import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function mask(value: string | undefined | null): string | null {
  if (!value) return null;
  const v = String(value);
  if (v.length <= 8) return '**' + v.slice(-2);
  return v.slice(0, 2) + '***' + v.slice(-4);
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const sentAt = new Date().toISOString();
  const checks: Record<string, { present: boolean; source: 'supabase_secret' | 'none'; masked?: string | null }> = {};

  const envKeys = [
    'DISCORD_WEBHOOK_URL',
    'SENDGRID_API_KEY',
    'EMAIL_FROM',
    'SMTP_HOST',
    'SMTP_PORT',
    'SMTP_USER',
    'SMTP_PASS',
  ];

  for (const k of envKeys) {
    const val = Deno.env.get(k);
    checks[k] = { present: !!val, source: val ? 'supabase_secret' : 'none', masked: mask(val) };
  }

  // Outbound diagnostics
  const diagnostics: any = { discord: null, sendgrid: null };

  try {
    const head = await fetch('https://discord.com/api/v10', { method: 'HEAD' });
    diagnostics.discord = { status: head.status };
  } catch (e: any) {
    diagnostics.discord = { error: e?.message || String(e) };
  }

  const sgKey = Deno.env.get('SENDGRID_API_KEY');
  if (sgKey) {
    try {
      const r = await fetch('https://api.sendgrid.com/v3/user/account', {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${sgKey}` },
      });
      const txt = await r.text();
      diagnostics.sendgrid = { status: r.status, responseSnippet: txt.slice(0, 200) };
    } catch (e: any) {
      diagnostics.sendgrid = { error: e?.message || String(e) };
    }
  }

  return new Response(JSON.stringify({ sentAt, checks, diagnostics }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
});