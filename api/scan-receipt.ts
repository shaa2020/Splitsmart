/**
 * POST /api/scan-receipt — reads a receipt photo and returns its line items.
 *
 * Runs as a Vercel Function and calls a vision model through Vercel AI Gateway
 * (authenticated with the deployment's OIDC token, so no API key is stored).
 * Callers must send their Supabase session token; each user may scan
 * SCAN_DAILY_LIMIT receipts per 24 hours, logged in `public.receipt_scans`.
 *
 * Body: { image: base64 JPEG/PNG (no data: prefix), mediaType?: string, currency?: string }
 * The photo is passed to the model and not stored.
 */
import { generateText, Output } from 'ai';
import { z } from 'zod';

// Cheap vision models from the AI Gateway catalog, tried in order. The first
// one the Vercel team may use (free tier or paid credit) wins. Set
// AI_GATEWAY_MODEL to pin a single model instead.
const CANDIDATE_MODELS = [
  'google/gemini-2.5-flash',
  'google/gemini-2.5-flash-lite',
  'google/gemini-3-flash',
  'openai/gpt-5.4-nano',
  'openai/gpt-5.4-mini',
  'anthropic/claude-haiku-4.5',
  'anthropic/claude-haiku-5.5',
];
// Errors that mean "this model isn't available to this account" — try the next one.
const MODEL_UNAVAILABLE = /free tier|do not have access|not available|not found|no such model|unsupported model/i;
const DAILY_LIMIT = Number(process.env.SCAN_DAILY_LIMIT ?? 30);
const MAX_BASE64_LENGTH = 4_000_000; // ~3 MB image; Vercel's request limit is 4.5 MB

const money = z.string().describe('Amount exactly as printed, e.g. "12.50" or "1.234,00". Empty string if not shown.');

const receiptSchema = z.object({
  isReceipt: z.boolean().describe('False if the photo is not a receipt or bill, or is unreadable.'),
  merchant: z.string().describe('Restaurant or shop name, or empty string.'),
  currency: z.string().describe('ISO 4217 code if visible or obvious from the receipt, else empty string.'),
  items: z
    .array(
      z.object({
        name: z.string().describe('Dish or product name, cleaned up and readable.'),
        quantity: z.number().int().min(1).describe('Units ordered (1 if not shown).'),
        unitPrice: money.describe('Price of ONE unit, excluding add-ons. If only the line total is shown, divide it by the quantity.'),
        addOns: z
          .array(z.object({ name: z.string(), price: money.describe('Extra cost, "0" if free.') }))
          .describe('Modifiers printed under the dish (extra cheese, sauces, sides). Never list them as separate items.'),
      }),
    )
    .describe('Every ordered line, in receipt order. Exclude subtotal, tax, service, tip, discount and payment lines.'),
  tax: money.describe('Tax added on top of the prices. Empty string if tax is already included in prices (e.g. "VAT included").'),
  serviceCharge: money,
  tip: money,
  discount: money.describe('Total discount as a positive number.'),
  total: money.describe('Grand total printed on the receipt.'),
});

export type ScannedReceipt = z.infer<typeof receiptSchema>;

const PROMPT = `You read restaurant and shop receipts so a group can split the bill.
Extract every ordered item exactly as printed. Rules:
- Add-ons/modifiers (indented lines, "+ extra cheese", "with truffle mayo", sides) belong in the dish's addOns, not as separate items.
- unitPrice is the price of one unit without add-ons.
- Copy amounts as printed (keep the decimal separator used on the receipt). Do not invent missing lines.
- Only fill tax if it is added on top of the item prices.`;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
      // Lets the smoke test wait for this exact deployment.
      'x-app-commit': process.env.VERCEL_GIT_COMMIT_SHA ?? 'local',
    },
  });
}

/** Checks the caller's Supabase session and usage; returns the user id or an error response. */
async function authorize(token: string): Promise<{ userId: string } | { error: Response }> {
  const url = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '');
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
  if (!url || !key) return { error: json({ error: 'Receipt scanning is not configured.' }, 503) };
  const headers = { apikey: key, authorization: `Bearer ${token}` };

  const userRes = await fetch(`${url}/auth/v1/user`, { headers });
  if (!userRes.ok) return { error: json({ error: 'Please open the app again — your session has expired.' }, 401) };
  const user = (await userRes.json()) as { id: string };

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const countRes = await fetch(`${url}/rest/v1/receipt_scans?select=id&created_at=gte.${encodeURIComponent(since)}`, {
    headers: { ...headers, prefer: 'count=exact', range: '0-0' },
  });
  const used = Number(countRes.headers.get('content-range')?.split('/')[1] ?? 0);
  if (used >= DAILY_LIMIT) {
    return { error: json({ error: `You've reached today's limit of ${DAILY_LIMIT} automatic scans. You can still type the items in.` }, 429) };
  }
  const logRes = await fetch(`${url}/rest/v1/receipt_scans`, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json', prefer: 'return=minimal' },
    body: '{}',
  });
  if (!logRes.ok) return { error: json({ error: 'Could not start the scan. Please try again.' }, 502) };
  return { userId: user.id };
}

export async function POST(request: Request): Promise<Response> {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Sign-in required.' }, 401);

  let body: { image?: unknown; mediaType?: unknown; currency?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }
  const image = typeof body.image === 'string' ? body.image : '';
  const mediaType = body.mediaType === 'image/png' ? 'image/png' : 'image/jpeg';
  if (!image || image.length > MAX_BASE64_LENGTH || !/^[A-Za-z0-9+/=\s]+$/.test(image.slice(0, 200))) {
    return json({ error: 'The photo is missing or too large. Try again with a smaller photo.' }, 400);
  }

  const auth = await authorize(token);
  if ('error' in auth) return auth.error;

  const currencyHint = typeof body.currency === 'string' && /^[A-Z]{3}$/.test(body.currency) ? body.currency : null;
  const models = process.env.AI_GATEWAY_MODEL ? [process.env.AI_GATEWAY_MODEL] : CANDIDATE_MODELS;
  const deadline = AbortSignal.timeout(55_000);
  try {
    let output: ScannedReceipt | undefined;
    let lastError: unknown;
    for (const model of models) {
      try {
        const result = await generateText({
          model,
          output: Output.object({ schema: receiptSchema }),
          system: PROMPT,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: `Read this receipt.${currencyHint ? ` The group pays in ${currencyHint}.` : ''}` },
                { type: 'file', mediaType, data: image },
              ],
            },
          ],
          maxRetries: 1,
          abortSignal: deadline,
          providerOptions: { gateway: { user: auth.userId, tags: ['feature:scan-receipt'] } },
        });
        output = result.output;
        console.log('scan-receipt model', model);
        break;
      } catch (error) {
        lastError = error;
        const message = error instanceof Error ? error.message : String(error);
        if (!MODEL_UNAVAILABLE.test(message)) throw error;
        console.warn('scan-receipt model unavailable', model, message.slice(0, 200));
      }
    }
    if (!output) throw lastError ?? new Error('No model available');
    if (!output.isReceipt || output.items.length === 0) {
      return json({ error: "Couldn't find any items. Try a sharper, well-lit photo of the whole receipt." }, 422);
    }
    return json({ receipt: output });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('scan-receipt failed', message);
    if (/credit card|insufficient (funds|credit)|budget|free tier|top-up|do not have access/i.test(message)) {
      return json({ error: "Automatic reading isn't switched on for this app yet. Type the items in for now." }, 503);
    }
    return json({ error: 'Reading the receipt failed. Please try again, or type the items in.' }, 502);
  }
}
