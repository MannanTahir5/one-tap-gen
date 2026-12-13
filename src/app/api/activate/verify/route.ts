import {NextRequest} from 'next/server';
import {serviceDb} from '@/lib/supabase';
import {normalizeCode,normalizeIdentifier,codeHash,makeToken} from '@/lib/core';
import {ok,fail,errorResponse,publicLimit} from '@/lib/http';
export const runtime='nodejs';
export async function POST(req:NextRequest){
  try {
    const {identifier,code}=await req.json();
    const normalizedIdentifier=normalizeIdentifier(identifier);
    const normalizedCode=normalizeCode(code);
    const hash=normalizedCode?codeHash(normalizedCode,process.env.ACTIVATION_HASH_KEY!):undefined;
    if(!await publicLimit(req,'verify',hash)) return fail('Too many attempts. Try again later.',429);
    if(!normalizedIdentifier||!hash) return fail('Invalid QR identifier or activation code.',400);
    const {data,error}=await serviceDb().from('qr_codes')
      .select('id,qr_identifier,activation_code_hash,status,activation_code_consumed_at')
      .eq('qr_identifier',normalizedIdentifier)
      .eq('activation_code_hash',hash)
      .maybeSingle();
    if(error) throw error;
    if(!data||!['generated','inactive','active'].includes(data.status)||(data.status!=='active'&&data.activation_code_consumed_at)) return fail('Invalid QR identifier or activation code.',400);
    const purpose=data.status==='active'?'update':'activate';
    return ok({identifier:data.qr_identifier,active:purpose==='update',token:makeToken({id:data.id,hash:data.activation_code_hash,purpose},process.env.ACTIVATION_HASH_KEY!)});
  }catch(e){return errorResponse(e);}
}
