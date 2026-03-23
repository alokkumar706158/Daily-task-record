// Supabase Configuration
// These are standard anon keys, safe for client-side use in this context.
const supabaseUrl = 'https://tcwrgdreymwwuwfmoygb.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRjd3JnZHJleW13d3V3Zm1veWdiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM5MzU3NjAsImV4cCI6MjA4OTUxMTc2MH0.gvL2uUgJ0Jc7rfx2C5D1MBAmXws9gKQoSj3MQOWaf4A';

const _supabase = supabase.createClient(supabaseUrl, supabaseKey);

// Export/Global access
window.supabaseClient = _supabase;
