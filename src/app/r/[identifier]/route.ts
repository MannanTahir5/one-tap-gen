import {NextRequest,NextResponse} from 'next/server';
import {baseUrl, serviceDb} from '@/lib/supabase';
import {noStoreHeaders} from '@/lib/core';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const revalidate=0;
export async function GET(req:NextRequest,{params}:{params:Promise<{identifier:string}>}){
  const {identifier}=await params;
  if(!/^(?:[A-HJ-NP-Z2-9]{6}|[A-HJ-NP-Z2-9]{8}|[A-HJ-NP-Z2-9]{16})$/i.test(identifier)) return statusPage('This QR code was not found.',404);
  try {
    const normalizedIdentifier=identifier.toUpperCase();
    const {data,error}=await serviceDb().from('qr_codes').select('status,destination_url').eq('qr_identifier',normalizedIdentifier).maybeSingle();
    if(error) throw error;
    if(!data) return statusPage('This QR code was not found.',404);
    if(data.status==='disabled') return statusPage('This QR code is currently disabled.',403);
    if(data.status!=='active'||!data.destination_url) {
      const response=NextResponse.redirect(new URL(`/activate?identifier=${encodeURIComponent(normalizedIdentifier)}`,baseUrl()),302);
      for(const [key,value] of Object.entries(noStoreHeaders)) response.headers.set(key,value);
      return response;
    }
    const response=NextResponse.redirect(data.destination_url,302);
    for(const [key,value] of Object.entries(noStoreHeaders)) response.headers.set(key,value);
    response.headers.set('CDN-Cache-Control','no-store');
    return response;
  }catch{return statusPage('The QR service is temporarily unavailable.',503);}
}
function statusPage(message:string,status:number){
  const safe=message.replace(/</g,'&lt;');
  return new Response(`<!DOCTYPE html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"/><title>ONETAPGEN</title><body style="font-family:system-ui;background:#f7f8fc;color:#171a24;display:grid;place-items:center;min-height:90vh"><main style="text-align:center;padding:38px;background:white;border-radius:22px;max-width:420px"><h1>ONETAPGEN</h1><p>${safe}</p><p style="font-size:13px;color:#64748b">One Tap. Endless Possibilities.</p></main></body></html>`,{status,headers:{'Content-Type':'text/html; charset=utf-8',...noStoreHeaders}});
}
