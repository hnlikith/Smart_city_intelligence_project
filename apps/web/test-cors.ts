const url = 'https://jvzowndhfxtvwrhisjwz.supabase.co/auth/v1/signup';

async function testCors() {
  try {
    const res = await fetch(url, {
      method: 'OPTIONS',
      headers: {
        'Origin': 'http://localhost:3000',
        'Access-Control-Request-Method': 'POST'
      }
    });
    console.log('Status:', res.status);
    console.log('Headers:');
    res.headers.forEach((value, key) => console.log(key, value));
  } catch(e: any) {
    console.log('Error:', e.message);
  }
}

testCors();
