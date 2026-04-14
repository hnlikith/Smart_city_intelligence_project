import { createClient } from '@supabase/supabase-js';

const url = 'https://jvzowndhfxtvwrhisjwz.supabase.co';
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp2em93bmRoZnh0dndyaGlzand6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU3NDA3MTksImV4cCI6MjA5MTMxNjcxOX0.melNRtcBlh1Qz-4BQWtAOs4kwp0ifWY2yZMg131esJ0';

const sup = createClient(url, key);

async function test() {
  try {
    const { data, error } = await sup.auth.signUp({
      email: 'test@example.com',
      password: 'testpassword123'
    });
    if (error) {
      console.log('Error:', error.message);
    } else {
      console.log('Success:', data);
    }
  } catch (err: any) {
    console.log('Catch Block:', err.message);
  }
}

test();
