import {NextRequest} from 'next/server';
import {serviceDb,baseUrl} from '@/lib/supabase';
import {verifyToken,validDestination} from '@/lib/core';
import {ok,fail,errorResponse,publicLimit} from '@/lib/http';
export const runtime='nodejs';
export async function POST(req:NextRequest){
  try {
    if(!await publicLimit(req,'complete')) return fail('Too many requests. Try again later.',429);
    const {token,url}=await req.json();
    const payload=verifyToken(token,process.env.ACTIVATION_HASH_KEY!);
    if(!payload) return fail('Your activation session has expired. Verify the QR identifier and activation code again.',400);
    const destination=validDestination(url,baseUrl());
    const {data,error}=payload.purpose==='update'
      ? await serviceDb().rpc('update_qr_destination',{p_qr_id:payload.id,p_activation_hash:payload.hash,p_destination:destination})
      : await serviceDb().rpc('activate_qr_once',{p_qr_id:payload.id,p_activation_hash:payload.hash,p_destination:destination});
    if(error) throw error;
    if(!data) return fail(payload.purpose==='update'?'This active QR is disabled or unavailable.':'This QR is already activated, disabled or unavailable.',409);
    return ok({success:true,updated:payload.purpose==='update'});
  }catch(e){return errorResponse(e);}
}
