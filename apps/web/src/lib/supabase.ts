import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

console.log("INITIALIZING SUPABASE CLIENT WITH URL:", supabaseUrl);

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
