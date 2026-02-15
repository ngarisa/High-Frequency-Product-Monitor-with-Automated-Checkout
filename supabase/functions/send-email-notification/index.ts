import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface EmailNotificationRequest {
  mode: 'smtp' | 'sendgrid';
  to: string[];
  from: string;
  subject: string;
  text: string;
  html?: string;
  isTest?: boolean;
  // SMTP settings
  smtpHost?: string;
  smtpPort?: number;
  smtpUsername?: string;
  smtpPassword?: string;
  // SendGrid settings
  sendgridApiKey?: string;
}

const sendWithSMTP = async (emailData: EmailNotificationRequest): Promise<void> => {
  // For now, we'll simulate SMTP sending since Deno doesn't have built-in SMTP support
  // In a real implementation, you would use a library like nodemailer equivalent for Deno
  console.log('SMTP Email would be sent:', {
    host: emailData.smtpHost,
    port: emailData.smtpPort,
    from: emailData.from,
    to: emailData.to,
    subject: emailData.subject,
  });
  
  // Simulate sending delay
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // For demo purposes, we'll just log success
  console.log('SMTP email sent successfully (simulated)');
};

const sendWithSendGrid = async (emailData: EmailNotificationRequest): Promise<{ status: number; responseText: string; xMessageId: string | null; }> => {
  if (!emailData.sendgridApiKey) {
    throw new Error('SendGrid API key is required');
  }

  const payload = {
    personalizations: [
      {
        to: emailData.to.map(email => ({ email })),
        subject: emailData.subject,
      }
    ],
    from: { email: emailData.from },
    content: [
      { type: 'text/plain', value: emailData.text },
      ...(emailData.html ? [{ type: 'text/html', value: emailData.html }] : [])
    ],
    mail_settings: { sandbox_mode: { enable: false } },
  };

  console.log('Sending SendGrid email:', { from: emailData.from, to: emailData.to, subject: emailData.subject });

  const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${emailData.sendgridApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const responseText = await response.text();
  const xMessageId = response.headers.get('x-message-id') || response.headers.get('X-Message-Id');

  return { status: response.status, responseText, xMessageId };
};

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const emailData: EmailNotificationRequest = await req.json();

    if (!emailData.to || emailData.to.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Recipient email addresses are required' }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }

    if (!emailData.from) {
      return new Response(
        JSON.stringify({ error: 'From email address is required' }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }

    // Mode-specific validation
    if (emailData.mode === 'sendgrid' && !emailData.sendgridApiKey) {
      return new Response(
        JSON.stringify({ error: 'SendGrid API key is required for sendgrid mode' }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }
    if (
      emailData.mode === 'smtp' && (
        !emailData.smtpHost ||
        !emailData.smtpPort ||
        !emailData.smtpUsername ||
        !emailData.smtpPassword
      )
    ) {
      return new Response(
        JSON.stringify({ error: 'SMTP settings (host, port, username, password) are required for smtp mode' }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }

    const requestId = crypto.randomUUID();
    const sentAt = new Date().toISOString();
    const subject = emailData.isTest ? `🧪 TEST: ${emailData.subject} • req:${requestId}` : `${emailData.subject} • req:${requestId}`;
    const updatedEmailData = { ...emailData, subject };

    if (emailData.mode === 'sendgrid') {
      const { status, responseText, xMessageId } = await sendWithSendGrid(updatedEmailData);

      const body = {
        provider: 'sendgrid',
        status,
        xMessageId: xMessageId || null,
        requestId,
        responseSnippet: (responseText || '').slice(0, 200),
        sentAt,
      };

      if (status < 200 || status >= 300) {
        console.error('SendGrid error', { requestId, status, responseSnippet: body.responseSnippet });
      } else {
        console.log('SendGrid accepted', { requestId, status, xMessageId });
      }

      return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // SMTP is not supported from Edge Functions. Use your backend to send SMTP.
    const smtpBody = {
      provider: 'smtp',
      status: 400,
      requestId,
      error: 'SMTP is not supported from Edge. Please use your backend endpoint to send SMTP emails.',
      sentAt,
    };
    return new Response(JSON.stringify(smtpBody), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  } catch (error: any) {
    console.error('Error in send-email-notification function:', error);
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