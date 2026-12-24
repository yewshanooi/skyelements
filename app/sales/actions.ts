'use server';

import {
  type SaleItem,
  DEFAULT_OPTION_COLOR,
  MAX_OPTION_NAME_LENGTH,
  isOptionType,
  isValidOptionColor,
  type OptionType,
  type SalesOption,
  sanitizeSettingsPatch,
  type SalesSettings,
} from './types';
import { normalizeCoordinates } from '@/app/sales/lib/location';
import { revalidatePath } from 'next/cache';
import { createClient, getPageSession } from '@/lib/supabase/server';
import { getPacificCalendarDate } from '@/lib/ai/models';
import { geocodeAddress } from '@/app/sales/lib/geocoder';

/**
 * Explicit columns to select for sales items.
 * Avoids SELECT * overhead, improves query serialization, and leverages composite indexes.
 */
const SALES_SELECT_COLUMNS =
  'id, user_id, quantity, item, category, marketplace, payment_method, customer, date, subtotal, cost, sales, order_status, payment_status, invoice_url, invoice_name, location, latitude, longitude, notes, created_at';

/**
 * Helper to reliably parse the Supabase Storage object path from any format:
 * - Direct object path: `<userId>/<timestamp>_<filename>`
 * - Bucket-prefixed path: `invoices/<userId>/<timestamp>_<filename>`
 * - Full signed URL: `https://.../storage/v1/object/sign/invoices/<userId>/<timestamp>_<filename>?token=...`
 * - Public/authenticated URL: `https://.../storage/v1/object/public/invoices/...`
 */
function extractStoragePath(filePathOrUrl?: string | null, bucket = 'invoices'): string | null {
  if (!filePathOrUrl || filePathOrUrl.startsWith('data:') || filePathOrUrl.startsWith('blob:')) {
    return null;
  }

  let path = filePathOrUrl.trim().split('?')[0].split('#')[0];

  const bucketMarker = `/${bucket}/`;
  if (path.includes(bucketMarker)) {
    path = path.substring(path.indexOf(bucketMarker) + bucketMarker.length);
  } else if (path.startsWith(`${bucket}/`)) {
    path = path.substring(bucket.length + 1);
  } else if (path.startsWith(`/${bucket}/`)) {
    path = path.substring(bucket.length + 2);
  }

  path = path.replace(/^\/+/, '');

  try {
    path = decodeURIComponent(path);
  } catch {
    // Keep path as is
  }

  return path || null;
}

/**
 * Maps a Supabase DB row to the frontend SaleItem model
 */
// oxlint-disable-next-line typescript/no-explicit-any
function mapRowToSaleItem(row: any): SaleItem {
  const subtotal = Number(row.subtotal) || 0;
  const cost = Number(row.cost) || 0;
  const sales = !isNaN(Number(row.sales)) ? Number(row.sales) : Number((subtotal - cost).toFixed(2));

  const rawLat = row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : undefined;
  const rawLng = row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : undefined;
  const norm = normalizeCoordinates(rawLat, rawLng);

  return {
    id: row.id,
    user_id: row.user_id,
    quantity: row.quantity !== null && row.quantity !== undefined && !isNaN(Number(row.quantity)) ? Number(row.quantity) : 0,
    item: row.item || '',
    category: row.category || '',
    marketplace: row.marketplace || '',
    payment_method: row.payment_method || '',
    customer: row.customer || '',
    date: row.date || '',
    subtotal,
    cost,
    sales,
    order_status: row.order_status || '',
    payment_status: row.payment_status || '',
    invoice_url: row.invoice_url || undefined,
    invoice_name: row.invoice_name || undefined,
    location: row.location || undefined,
    latitude: norm ? norm.lat : undefined,
    longitude: norm ? norm.lng : undefined,
    notes: row.notes || undefined,
    created_at: row.created_at,
  };
}

/**
 * Fetch all sales for the authenticated user from the server
 */
export async function fetchSalesAction(): Promise<SaleItem[]> {
  const { supabase, user } = await getPageSession();
  if (!user) return [];

  const { data, error } = await supabase
    .from('sales')
    .select(SALES_SELECT_COLUMNS)
    .eq('user_id', user.id)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[fetchSalesAction] Error fetching sales:', error);
    return [];
  }

  return (data || []).map(mapRowToSaleItem);
}

/**
 * Helper to resolve geocoded coordinates with fallback and normalization
 */
async function resolveCoordinates(
  location?: string | null,
  lat?: number,
  lng?: number
): Promise<{ lat: number | null; lng: number | null }> {
  let finalLat = lat;
  let finalLng = lng;

  if (location && (finalLat === undefined || finalLng === undefined || isNaN(finalLat) || isNaN(finalLng))) {
    try {
      // Keep saves snappy: the browser pickers already resolve most locations before this point.
      const coords = await geocodeAddress(location, { deadlineMs: 3500 });
      if (coords) {
        finalLat = coords.lat;
        finalLng = coords.lng;
      }
    } catch (err) {
      console.warn('[salesActions] Geocoding fallback error:', err);
    }
  }

  if (finalLat !== undefined && finalLng !== undefined && !isNaN(finalLat) && !isNaN(finalLng)) {
    const norm = normalizeCoordinates(finalLat, finalLng);
    if (norm) {
      return { lat: norm.lat, lng: norm.lng };
    }
    return { lat: finalLat, lng: finalLng };
  }

  return { lat: null, lng: null };
}

/**
 * Validates and sanitizes invoice storage paths and URLs.
 * Prevents javascript: pseudo-protocols and cross-tenant path injection.
 */
function sanitizeInvoiceUrl(url?: string | null, userId?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (
    !trimmed ||
    trimmed.toLowerCase().startsWith('javascript:') ||
    trimmed.toLowerCase().startsWith('data:')
  ) {
    return null;
  }

  const storagePath = extractStoragePath(trimmed, 'invoices');
  if (storagePath) {
    if (userId && (!storagePath.startsWith(`${userId}/`) || storagePath.includes('..'))) {
      return null;
    }
    return storagePath;
  }

  if (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('blob:')) {
    return trimmed;
  }

  return null;
}

/**
 * Whitelist of columns permitted in update payloads to prevent mass-assignment attacks.
 */
const ALLOWED_UPDATE_COLUMNS = new Set([
  'quantity',
  'item',
  'category',
  'marketplace',
  'payment_method',
  'customer',
  'date',
  'subtotal',
  'cost',
  'order_status',
  'payment_status',
  'invoice_url',
  'invoice_name',
  'location',
  'latitude',
  'longitude',
  'notes',
]);

function revalidateSalesPaths(): void {
  revalidatePath('/sales', 'layout');
}

async function getAuthUser(supabase: Awaited<ReturnType<typeof createClient>>, errorMessage = 'You must be signed in.') {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error(errorMessage);
  return user;
}

/**
 * Helper to remove attached invoice files from private Supabase Storage
 */
async function cleanupInvoiceFiles(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  invoiceUrls: (string | null | undefined)[]
): Promise<void> {
  try {
    const paths = invoiceUrls
      .map((url) => extractStoragePath(url, 'invoices'))
      .filter((p): p is string => Boolean(p && p.startsWith(`${userId}/`) && !p.includes('..')));

    if (paths.length > 0) {
      await supabase.storage.from('invoices').remove(paths);
    }
  } catch (err) {
    console.warn('[salesActions] Could not clean up invoice storage:', err);
  }
}

/**
 * Server Action: Create a new sale
 */
export async function createSaleAction(sale: Omit<SaleItem, 'id'>): Promise<SaleItem> {
  const supabase = await createClient();
  const user = await getAuthUser(supabase, 'You must be signed in to create sales records.');

  const rawItem = String(sale.item || '').trim();

  const { lat, lng } = await resolveCoordinates(sale.location, sale.latitude, sale.longitude);

  const { data, error } = await supabase
    .from('sales')
    .insert({
      user_id: user.id,
      quantity: sale.quantity !== undefined && sale.quantity !== null && !isNaN(Number(sale.quantity)) ? Math.max(0, Math.round(Number(sale.quantity))) : 0,
      item: rawItem.slice(0, 500),
      category: String(sale.category || '').slice(0, 100),
      marketplace: String(sale.marketplace || '').slice(0, 100),
      payment_method: String(sale.payment_method || '').slice(0, 100),
      customer: String(sale.customer || '').slice(0, 500),
      date: sale.date?.trim() || null,
      subtotal: Math.max(0, Number(sale.subtotal) || 0),
      cost: Math.max(0, Number(sale.cost) || 0),
      order_status: String(sale.order_status || '').slice(0, 100),
      payment_status: String(sale.payment_status || '').slice(0, 100),
      invoice_url: sanitizeInvoiceUrl(sale.invoice_url, user.id),
      invoice_name: sale.invoice_name ? String(sale.invoice_name).slice(0, 255) : null,
      location: sale.location ? String(sale.location).slice(0, 1000) : null,
      latitude: lat,
      longitude: lng,
      notes: sale.notes ? String(sale.notes).slice(0, 5000) : null,
    })
    .select(SALES_SELECT_COLUMNS)
    .single();

  if (error) {
    console.error('[createSaleAction] DB insert error:', error);
    throw new Error(`Failed to create sale: ${error.message}`);
  }

  revalidateSalesPaths();
  return mapRowToSaleItem(data);
}

/**
 * Server Action: Update an existing sale
 */
export async function updateSaleAction(
  id: string,
  updates: Partial<SaleItem>
): Promise<SaleItem> {
  const supabase = await createClient();
  const user = await getAuthUser(supabase, 'You must be signed in to update sales records.');

  const dbPayload: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(updates)) {
    if (!ALLOWED_UPDATE_COLUMNS.has(key)) continue;
    dbPayload[key] = value === undefined ? null : value;
  }

  if (typeof dbPayload.item === 'string') {
    dbPayload.item = dbPayload.item.trim().slice(0, 500);
  }
  if (typeof dbPayload.notes === 'string') {
    dbPayload.notes = dbPayload.notes.slice(0, 5000);
  }
  if (typeof dbPayload.date === 'string' && !dbPayload.date.trim()) {
    dbPayload.date = null;
  }
  if (typeof dbPayload.location === 'string') {
    dbPayload.location = dbPayload.location.slice(0, 1000);
  }

  if (updates.location !== undefined || updates.latitude !== undefined || updates.longitude !== undefined) {
    const { lat, lng } = await resolveCoordinates(
      updates.location,
      updates.latitude,
      updates.longitude
    );

    if (updates.location !== undefined) {
      // A location change invalidates old coordinates when the location is cleared
      // or cannot be resolved, otherwise the map can keep showing a stale pin.
      dbPayload.latitude = lat;
      dbPayload.longitude = lng;
    } else {
      if (lat !== null || updates.latitude !== undefined) dbPayload.latitude = lat;
      if (lng !== null || updates.longitude !== undefined) dbPayload.longitude = lng;
    }
  }

  // Explicitly ensure invoice removal or sanitized update is honored
  if ('invoice_url' in updates) {
    dbPayload.invoice_url = sanitizeInvoiceUrl(updates.invoice_url, user.id);
  }
  if ('invoice_name' in updates) {
    dbPayload.invoice_name = updates.invoice_name ? String(updates.invoice_name).slice(0, 255) : null;
  }

  const { data, error } = await supabase
    .from('sales')
    .update(dbPayload)
    .eq('id', id)
    .eq('user_id', user.id)
    .select(SALES_SELECT_COLUMNS)
    .single();

  if (error) {
    console.error('[updateSaleAction] DB update error:', error);
    throw new Error(`Failed to update sale: ${error.message}`);
  }

  revalidateSalesPaths();
  return mapRowToSaleItem(data);
}

/**
 * Server Action: Delete a sale and clean up invoice file from private storage
 * Delegates to batchDeleteSalesAction (DRY)
 */
export async function deleteSaleAction(id: string): Promise<void> {
  return batchDeleteSalesAction([id]);
}

/**
 * Server Action: Batch delete sales and clean up attached invoice files
 */
export async function batchDeleteSalesAction(ids: string[]): Promise<void> {
  if (!ids || ids.length === 0) return;

  const supabase = await createClient();
  const user = await getAuthUser(supabase, 'You must be signed in to delete sales records.');

  // Only clean up invoices for rows the database actually deleted.
  const { data: deleted, error } = await supabase
    .from('sales')
    .delete()
    .in('id', ids)
    .eq('user_id', user.id)
    .select('invoice_url');

  if (error) {
    console.error('[batchDeleteSalesAction] DB delete error:', error);
    throw new Error(`Failed to delete sales: ${error.message}`);
  }

  if (deleted?.length) {
    await cleanupInvoiceFiles(supabase, user.id, deleted.map(row => row.invoice_url));
  }
  revalidateSalesPaths();
}

/**
 * Server Action: Obtain a fresh, secure signed URL for a private invoice file
 */
export async function getInvoiceSignedUrlAction(
  filePathOrUrl: string,
  expiresInSeconds = 3600
): Promise<string> {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return '';
  }

  if (!filePathOrUrl || typeof filePathOrUrl !== 'string') {
    return '';
  }

  if (filePathOrUrl.startsWith('blob:')) {
    return filePathOrUrl;
  }

  const path = extractStoragePath(filePathOrUrl, 'invoices');
  if (!path) return '';

  // Enforce tenant boundary: storage path must begin with authenticated user's ID
  if (!path.startsWith(`${user.id}/`) || path.includes('..')) {
    console.warn(`[getInvoiceSignedUrlAction] Unauthorized access attempt for path: ${path}`);
    return '';
  }

  try {
    const validExpiry = Math.min(Math.max(expiresInSeconds, 60), 86400);
    const { data, error } = await supabase.storage
      .from('invoices')
      .createSignedUrl(path, validExpiry);

    if (error || !data?.signedUrl) {
      return '';
    }

    return data.signedUrl;
  } catch (err) {
    console.error('[getInvoiceSignedUrlAction] Error generating signed URL:', err);
    return '';
  }
}

/**
 * Server Action: Remove an invoice file from Supabase Storage bucket 'invoices'
 */
export async function deleteInvoiceFileAction(
  filePathOrUrl?: string | null,
  saleId?: string | null
): Promise<boolean> {
  if (!filePathOrUrl && !saleId) return false;

  const supabase = await createClient();
  const user = await getAuthUser(supabase, 'You must be signed in to manage invoices.');

  try {
    // 1. Remove from storage bucket if file path/URL exists
    if (filePathOrUrl) {
      const path = extractStoragePath(filePathOrUrl, 'invoices');
      if (path) {
        // Enforce user ownership and disallow traversal
        if (!path.startsWith(`${user.id}/`) || path.includes('..')) {
          console.warn(`[deleteInvoiceFileAction] Unauthorized delete path attempt: ${path}`);
          return false;
        }

        const { error } = await supabase.storage
          .from('invoices')
          .remove([path]);

        if (error) {
          console.error('[deleteInvoiceFileAction] Storage removal error:', error);
        }
      }
    }

    // 2. If saleId is provided, clear the invoice columns in the database row
    if (saleId) {
      const { error: dbError } = await supabase
        .from('sales')
        .update({ invoice_url: null, invoice_name: null })
        .eq('id', saleId)
        .eq('user_id', user.id);

      if (dbError) {
        console.error('[deleteInvoiceFileAction] DB invoice reset error:', dbError);
      }
      revalidateSalesPaths();
    }

    return true;
  } catch (err) {
    console.error('[deleteInvoiceFileAction] Unexpected error removing invoice:', err);
    return false;
  }
}

type OptionActionResult = { ok: true } | { ok: false; error: string };

const OPTION_COLUMNS = 'id, type, name, color';

interface OptionRow {
  id: string;
  type: string;
  name: string;
  color: string;
}

function mapRow(row: OptionRow): SalesOption {
  return {
    id: row.id,
    type: row.type as OptionType,
    name: row.name,
    color: isValidOptionColor(row.color) ? row.color : DEFAULT_OPTION_COLOR,
  };
}

function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_OPTION_NAME_LENGTH) return null;
  return trimmed;
}

function friendlyError(message: string | undefined, fallback: string): string {
  if (!message) return fallback;
  if (message.includes('already exists') || message.includes('duplicate key')) {
    return 'An option with this name already exists.';
  }
  if (message.includes('Option not found')) return 'This option no longer exists.';
  return fallback;
}

async function getUserAndClient() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;
  return { supabase, user };
}

/**
 * Fetches all dropdown options for the signed-in user, oldest first.
 * New users have none: they create options themselves.
 */
export async function fetchOptionsAction(): Promise<SalesOption[]> {
  const { supabase, user } = await getPageSession();
  if (!user) return [];

  const { data, error } = await supabase
    .from('sales_options')
    .select(OPTION_COLUMNS)
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })
    .order('name', { ascending: true })
    .order('id');

  if (error) {
    console.error('[fetchOptionsAction] Error fetching options:', error);
    return [];
  }
  return (data || []).map(mapRow);
}

export async function createOptionAction(
  type: OptionType,
  name: string,
  color: string = DEFAULT_OPTION_COLOR
): Promise<OptionActionResult> {
  const ctx = await getUserAndClient();
  if (!ctx) return { ok: false, error: 'You must be signed in.' };
  if (!isOptionType(type)) return { ok: false, error: 'Invalid option type.' };

  const cleaned = cleanName(name);
  if (!cleaned) {
    return { ok: false, error: `Name must be 1-${MAX_OPTION_NAME_LENGTH} characters.` };
  }

  const { error } = await ctx.supabase.from('sales_options').insert({
    user_id: ctx.user.id,
    type,
    name: cleaned,
    color: isValidOptionColor(color) ? color : DEFAULT_OPTION_COLOR,
  });

  if (error) {
    // 23505 = unique_violation (same name already exists for this type)
    if (error.code !== '23505') console.error('[createOptionAction] DB insert error:', error);
    return { ok: false, error: friendlyError(error.message, 'Failed to create option.') };
  }
  return { ok: true };
}

/**
 * Renames an option and every sale row that uses it (atomic, via RPC).
 */
export async function renameOptionAction(
  type: OptionType,
  oldName: string,
  newName: string
): Promise<OptionActionResult> {
  const ctx = await getUserAndClient();
  if (!ctx) return { ok: false, error: 'You must be signed in.' };
  if (!isOptionType(type)) return { ok: false, error: 'Invalid option type.' };

  const cleaned = cleanName(newName);
  if (!cleaned) {
    return { ok: false, error: `Name must be 1-${MAX_OPTION_NAME_LENGTH} characters.` };
  }

  const { error } = await ctx.supabase.rpc('rename_sales_option', {
    p_type: type,
    p_old_name: oldName,
    p_new_name: cleaned,
  });

  if (error) {
    console.error('[renameOptionAction] RPC error:', error);
    return { ok: false, error: friendlyError(error.message, 'Failed to rename option.') };
  }
  return { ok: true };
}

export async function updateOptionColorAction(
  type: OptionType,
  name: string,
  color: string
): Promise<OptionActionResult> {
  const ctx = await getUserAndClient();
  if (!ctx) return { ok: false, error: 'You must be signed in.' };
  if (!isOptionType(type)) return { ok: false, error: 'Invalid option type.' };
  if (!isValidOptionColor(color)) return { ok: false, error: 'Invalid color.' };

  const { error } = await ctx.supabase
    .from('sales_options')
    .update({ color })
    .eq('user_id', ctx.user.id)
    .eq('type', type)
    .eq('name', name);

  if (error) {
    console.error('[updateOptionColorAction] DB update error:', error);
    return { ok: false, error: 'Failed to update color.' };
  }
  return { ok: true };
}

/**
 * Deletes an option from the list. Existing sales keep their text value.
 */
export async function deleteOptionAction(
  type: OptionType,
  name: string
): Promise<OptionActionResult> {
  const ctx = await getUserAndClient();
  if (!ctx) return { ok: false, error: 'You must be signed in.' };
  if (!isOptionType(type)) return { ok: false, error: 'Invalid option type.' };

  const { data, error } = await ctx.supabase
    .from('sales_options')
    .delete()
    .eq('user_id', ctx.user.id)
    .eq('type', type)
    .eq('name', name)
    .select('id');

  if (error) {
    console.error('[deleteOptionAction] DB delete error:', error);
    return { ok: false, error: 'Failed to delete option.' };
  }

  if (!data?.length) {
    // Treat an already-deleted option as success, but don't hide a failed delete.
    const { data: remaining, error: checkError } = await ctx.supabase
      .from('sales_options')
      .select('id')
      .eq('user_id', ctx.user.id)
      .eq('type', type)
      .eq('name', name)
      .maybeSingle();

    if (checkError || remaining) {
      console.error('[deleteOptionAction] Delete matched no rows but option remains:', checkError);
      return { ok: false, error: 'Failed to delete option.' };
    }
  }

  return { ok: true };
}

export async function fetchDashboardContext() {
  const { supabase, user } = await getPageSession();
  if (!user) throw new Error('Not authenticated');

  const { data, error } = await supabase.rpc('get_sales_dashboard_context');
  if (!error && Array.isArray(data?.options)) {
    return {
      initialOptions: (data.options as OptionRow[]).map(mapRow),
      initialSettings: sanitizeSettingsPatch(data.settings),
      initialSalesInsight: typeof data.summary === 'string' && data.summary.trim() ? data.summary : null,
    };
  }

  // Support deployments where migration 035 has not reached the API yet.
  if (error?.code !== 'PGRST202') console.error('Failed to load sales dashboard context', error);
  const [initialOptions, settings, insight] = await Promise.all([
    fetchOptionsAction(),
    supabase.from('sales_settings').select('settings').eq('user_id', user.id).maybeSingle(),
    supabase.from('sales_ai_insights').select('summary').eq('user_id', user.id)
      .eq('insight_date', getPacificCalendarDate()).maybeSingle(),
  ]);
  if (settings.error || insight.error) console.error('Sales dashboard fallback failed', settings.error, insight.error);
  return {
    initialOptions,
    initialSettings: sanitizeSettingsPatch(settings.data?.settings),
    initialSalesInsight: insight.data?.summary ?? null,
  };
}

/**
 * Merges the given top-level keys into the user's settings (atomic, via RPC).
 */
export async function patchSettingsAction(
  patch: SalesSettings
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, error: 'You must be signed in.' };

  const clean = sanitizeSettingsPatch(patch);
  if (Object.keys(clean).length === 0) return { ok: true };

  const { error } = await supabase.rpc('patch_sales_settings', { p_patch: clean });
  if (error) {
    console.error('[patchSettingsAction] RPC error:', error);
    return { ok: false, error: 'Failed to save settings.' };
  }
  return { ok: true };
}
