import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const configure = Boolean(SUPABASE_URL && SUPABASE_KEY);
export const supabase = configure ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;

// Lève une erreur lisible si Supabase renvoie une erreur
export function verifier({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}
