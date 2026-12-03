import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

import { parseAmount, toInputString, type CurrencyCode } from '@/domain';
import { accessToken, ensureSession } from '@/features/online/api';
import { env } from '@/lib/env';
import { createId } from '@/lib/ids';
import { isSupabaseConfigured } from '@/lib/supabase';

import { emptyReceiptDraft, type ReceiptDraft } from './receiptForm';

/** What /api/scan-receipt returns (amounts are copied as printed on the receipt). */
export interface ScannedReceipt {
  merchant: string;
  currency: string;
  items: { name: string; quantity: number; unitPrice: string; addOns: { name: string; price: string }[] }[];
  tax: string;
  serviceCharge: string;
  tip: string;
  discount: string;
  total: string;
}

/** Turns a printed amount ("€ 12,50", "-2.00") into the form's input format, or '' if there's none. */
export function normalizePrinted(text: string, currency: CurrencyCode): string {
  const cleaned = (text ?? '').replace(/[^0-9.,]/g, '');
  if (!cleaned) return '';
  const minor = parseAmount(cleaned, currency);
  return minor === null ? cleaned : toInputString(minor, currency);
}

/**
 * Builds an editable bill from a scan. Everything stays editable and nobody is
 * assigned to anything yet; the user checks the lines against the photo.
 */
export function draftFromScan(scan: ScannedReceipt, currency: CurrencyCode, current: ReceiptDraft): ReceiptDraft {
  const amount = (text: string) => normalizePrinted(text, currency);
  const blank = emptyReceiptDraft();
  const extra = (text: string) => {
    const value = amount(text);
    return value && Number(value) !== 0 ? { mode: 'amount' as const, text: value } : null;
  };
  return {
    description: current.description.trim() ? current.description : scan.merchant.trim().slice(0, 80),
    items: scan.items
      .filter((i) => i.name.trim())
      .map((i) => ({
        id: createId('itm'),
        name: i.name.trim().slice(0, 60),
        quantity: Math.max(1, Math.min(99, Math.round(i.quantity) || 1)),
        priceText: amount(i.unitPrice),
        addOns: i.addOns
          .filter((a) => a.name.trim())
          .map((a) => ({ id: createId('add'), name: a.name.trim().slice(0, 60), priceText: amount(a.price) || '0' })),
        claimedBy: [],
      })),
    adjustments: {
      tax: extra(scan.tax) ?? blank.adjustments.tax,
      serviceCharge: extra(scan.serviceCharge) ?? blank.adjustments.serviceCharge,
      tip: extra(scan.tip) ?? blank.adjustments.tip,
      discount: extra(scan.discount) ?? blank.adjustments.discount,
    },
    printedTotalText: amount(scan.total),
  };
}

function endpoint(): string | null {
  if (env.appUrl) return `${env.appUrl}/api/scan-receipt`;
  // The web build is served by the same Vercel project as the function.
  return Platform.OS === 'web' ? '/api/scan-receipt' : null;
}

export function canScanReceipts(): boolean {
  return isSupabaseConfigured() && endpoint() !== null;
}

const MAX_SIDE = 2000;

/** Shrinks the photo (long side ≤ 2000 px, JPEG) so it uploads quickly and stays under the size limit. */
async function prepareImage(uri: string, width: number, height: number): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > MAX_SIDE) {
    context.resize(height >= width ? { height: MAX_SIDE } : { width: MAX_SIDE });
  }
  const image = await context.renderAsync();
  const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  if (!result.base64) throw new Error('Could not read the photo.');
  return result.base64.replace(/^data:image\/\w+;base64,/, '');
}

/** Sends the photo to the scan function and returns the items it found. Throws with a user-facing message. */
export async function scanReceipt(photo: { uri: string; width: number; height: number }, currency: CurrencyCode): Promise<ScannedReceipt> {
  const url = endpoint();
  if (!url) throw new Error('Automatic reading is not set up in this copy of the app.');
  await ensureSession();
  const token = await accessToken();
  const image = await prepareImage(photo.uri, photo.width, photo.height);
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token ?? ''}` },
      body: JSON.stringify({ image, mediaType: 'image/jpeg', currency }),
    });
  } catch {
    throw new Error('No connection. Check your internet and try again.');
  }
  const body = (await response.json().catch(() => null)) as { receipt?: ScannedReceipt; error?: string } | null;
  if (!response.ok || !body?.receipt) throw new Error(body?.error ?? `Reading the receipt failed (${response.status}).`);
  return body.receipt;
}
