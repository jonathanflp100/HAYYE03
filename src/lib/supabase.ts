import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    supabaseAnonKey.length > 10
);

// Fallback placeholder prevents crash during initial render when env vars are not yet configured.
// Authentication and queries explicitly check `isSupabaseConfigured` before running.
const resolvedUrl = isSupabaseConfigured ? supabaseUrl! : 'https://placeholder.supabase.co';
const resolvedKey = isSupabaseConfigured ? supabaseAnonKey! : 'placeholder-anon-key';

export const supabase: SupabaseClient = createClient(resolvedUrl, resolvedKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export async function uploadFileToBucket(
  bucket: string,
  file: File,
  folder = ''
): Promise<{ path: string; publicUrl: string }> {
  const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
  const safeBase = file.name
    .replace(/\.[^.]+$/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 48);

  const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeBase}.${ext}`;
  const path = folder ? `${folder.replace(/\/+$/, '')}/${uniqueName}` : uniqueName;

  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
  });

  if (error) {
    throw error;
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return { path, publicUrl: data.publicUrl };
}

export async function createBucketSignedUrl(
  bucket: string,
  pathOrUrl: string,
  expiresInSeconds = 300
): Promise<string> {
  if (!pathOrUrl) throw new Error('Caminho do arquivo não informado.');

  // If already a full http URL without bucket prefix extraction needed, return as-is if not from our storage,
  // otherwise extract object path after `/bucket/`
  let objectPath = pathOrUrl.trim();
  if (objectPath.startsWith('http')) {
    const marker = `/${bucket}/`;
    const idx = objectPath.indexOf(marker);
    if (idx !== -1) {
      objectPath = decodeURIComponent(objectPath.slice(idx + marker.length).split('?')[0]);
    } else {
      return objectPath;
    }
  }

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(objectPath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw error || new Error('Não foi possível gerar a URL assinada.');
  }

  return data.signedUrl;
}
