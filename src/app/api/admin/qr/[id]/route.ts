import {NextRequest} from 'next/server';
import {requireAdmin,serviceDb,baseUrl} from '@/lib/supabase';
import {decryptCode,validDestination} from '@/lib/core';
import {ok,fail,errorResponse} from '@/lib/http';
export const runtime='nodejs';
export async function GET(_req:NextRequest,{params}:{params:Promise<{id:string}>}){
  try{
    await requireAdmin();
    const {id}=await params;
    if(!/^[a-f\d-]{36}$/i.test(id)) return fail('Invalid QR ID.');
    const {data,error}=await serviceDb().from('qr_codes').select('*').eq('id',id).maybeSingle();
    if(error)throw error;
    if(!data)return fail('QR not found.',404);
    const {activation_code_hash,activation_code_encrypted,...safe}=data;
    return ok({...safe,permanent_url:baseUrl()+'/r/'+data.qr_identifier,activation_code:decryptCode(activation_code_encrypted,process.env.ACTIVATION_ENCRYPTION_KEY!)});
  }catch(e){return errorResponse(e);}
}
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){
  try{
    await requireAdmin();
    const {id}=await params;
    if(!/^[a-f\d-]{36}$/i.test(id)) return fail('Invalid QR ID.');
    const {url}=await req.json();
    const destination=validDestination(url,baseUrl());
    const {data,error}=await serviceDb().from('qr_codes').update({destination_url:destination,updated_at:new Date().toISOString()}).eq('id',id).eq('status','active').select('id').maybeSingle();
    if(error)throw error;
    if(!data) return fail('Only Active QR destinations can be edited.',409);
    return ok({success:true});
  }catch(e){return errorResponse(e);}
}
