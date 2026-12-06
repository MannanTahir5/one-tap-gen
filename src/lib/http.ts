import { NextRequest, NextResponse } from 'next/server';
import {requireAdmin,serviceDb} from '@/lib/supabase';
import { createHmac } from 'node:crypto';
import {noStoreHeaders} from '@/lib/core';
export const fail=(msg:string,status=400)=>NextResponse.json({error:msg},{status,headers:noStoreHeaders});
export const ok=(value:unknown,status=200)=>NextResponse.json(value,{status,headers:noStoreHeaders});
export function errorResponse(e:unknown){
  if(e instanceof Error && e.message==='UNAUTHORIZED') return fail('Administrator login required.',401);
  if(e instanceof Error && (e.message.startsWith('Enter ')||e.message.startsWith('Only ')||e.message.startsWith('Please ')||e.message.startsWith('Local ')||e.message.startsWith('Use ')||e.message.startsWith('Cannot ')||e.message.startsWith('IP-')||e.message.startsWith('Invalid ')||e.message.startsWith('Choose '))) return fail(e.message);
  console.error('Request failed:',e instanceof Error?e.message:'unknown');
  return fail('The operation could not be completed. Please try again.',500);
}
export async function withAdmin<T>(fn:()=>Promise<T>):Promise<T|NextResponse>{await requireAdmin();return fn();}
export async function publicLimit(request:NextRequest,purpose:string,subjectKey?:string):Promise<boolean>{
  const key=process.env.ACTIVATION_HASH_KEY!;
  // On Vercel, x-forwarded-for originates at a trusted edge. Configure a trusted reverse proxy for self-hosting.
  const ip=(request.headers.get('x-real-ip')||request.headers.get('x-forwarded-for')?.split(',')[0]||'unknown').trim().slice(0,100);
  const digest=(s:string)=>createHmac('sha256',key).update(s).digest('hex');
  const db=serviceDb();
  const {data,error}=await db.rpc('check_public_rate_limit',{p_key:digest(purpose+':ip:'+ip),p_limit:5,p_window_seconds:300});
  if(error||data!==true) return false;
  // Additional long-term limit for activation verification.
  if (purpose === 'verify') {
    const daily = await db.rpc('check_public_rate_limit', {
      p_key: digest(purpose + ':daily:ip:' + ip),
      p_limit: 30,
      p_window_seconds: 86400
    });

    if (daily.error || daily.data !== true) {
      return false;
    }
  }
  if(subjectKey){
    const check=await db.rpc('check_public_rate_limit',{p_key:digest(purpose+':subject:'+subjectKey),p_limit:5,p_window_seconds:60});
    if(check.error||check.data!==true) return false;
  }
  return true;
}
