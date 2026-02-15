import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface DiscordNotificationRequest {
  webhookUrl: string;
  title: string;
  description: string;
  color?: number;
  isTest?: boolean;
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { webhookUrl, title, description, color = 0x00ff00, isTest = false }: DiscordNotificationRequest = await req.json();

    if (!webhookUrl) {
      return new Response(
        JSON.stringify({ error: 'Discord webhook URL is required' }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }

    const requestId = crypto.randomUUID();
    const sentAt = new Date().toISOString();

    // Prefer simple content body so Discord returns 204 on success
    const content = `${isTest ? '🧪 TEST: ' : ''}${title || 'FWGS Notification'}\n${description || ''}\n• sent: ${sentAt} • req:${requestId}`.trim();

    const payload = { content, embeds: description ? [{
      title: isTest ? `🧪 TEST: ${title}` : title,
      description,
      color,
      timestamp: sentAt,
      footer: { text: 'FWGS Product Monitor' }
    }] : undefined };

    console.log('Sending Discord notification:', { requestId, webhookUrl: '***', payload });

    const providerResponse = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const responseText = await providerResponse.text();
    const providerStatus = providerResponse.status;

    const body = {
      provider: 'discord',
      status: providerStatus,
      requestId,
      responseSnippet: responseText?.slice(0, 200) || '',
      sentAt,
    };

    if (providerStatus < 200 || providerStatus >= 300) {
      console.error('Discord webhook error:', { requestId, providerStatus, responseText: body.responseSnippet });
    } else {
      console.log('Discord notification sent', { requestId, providerStatus });
    }

    return new Response(JSON.stringify(body), {
      status: providerStatus,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  } catch (error: any) {
    console.error('Error in send-discord-notification function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  }
};

serve(handler);