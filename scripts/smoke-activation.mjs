// Optional DESTRUCTIVE end-to-end check: activates ONE fresh QR using its code.
// Windows PowerShell:
// $env:APP_BASE_URL='http://localhost:3000'
// $env:TEST_QR_IDENTIFIER='YOUR-FRESH-QR-IDENTIFIER'
// $env:TEST_ACTIVATION_CODE='YOUR-MATCHING-ACTIVATION-CODE'
// $env:TEST_DESTINATION_URL='https://example.com'
// node scripts/smoke-activation.mjs
const base=process.env.APP_BASE_URL;
const identifier=process.env.TEST_QR_IDENTIFIER;
const code=process.env.TEST_ACTIVATION_CODE;
const dest=process.env.TEST_DESTINATION_URL;
if(!base||!identifier||!code||!dest){console.error('Set APP_BASE_URL, TEST_QR_IDENTIFIER, TEST_ACTIVATION_CODE, and TEST_DESTINATION_URL. THIS ACTIVATES THE QR.');process.exit(2);}
const post=async(path,body)=>{
 const r=await fetch(new URL(path,base),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await r.json();return {r,data};
};
const a=await post('/api/activate/verify',{identifier,code});
if(!a.r.ok)throw new Error('Verification failed: '+JSON.stringify(a.data));
const b=await post('/api/activate/complete',{token:a.data.token,url:dest});
if(!b.r.ok)throw new Error('Activation failed: '+JSON.stringify(b.data));
const c=await post('/api/activate/verify',{identifier,code});
if(c.r.ok)throw new Error('FAIL: activated QR identifier is still available');
const r=await fetch(new URL('/r/'+a.data.identifier,base),{redirect:'manual'});
if(r.status!==302)throw new Error('Expected HTTP 302, got '+r.status);
if(r.headers.get('location')!==new URL(dest).toString())throw new Error('Redirect destination mismatch');
if(!r.headers.get('cache-control')?.includes('no-store'))throw new Error('Missing no-store header');
console.log('PASS: verify identifier and code → activate → reject reuse → redirect HTTP 302 with no-store');
