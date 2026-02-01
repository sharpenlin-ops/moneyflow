import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

// Load environment variables from parent .env.local if existing, or local .env
dotenv.config({ path: '../.env.local' });
dotenv.config(); // Fallback to local .env

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing SUPABASE_URL or SUPABASE_KEY environment variables.');
    // We don't exit process here to allow server to start and log error, 
    // but DB calls will fail.
}

export const supabase = createClient(supabaseUrl, supabaseKey);
