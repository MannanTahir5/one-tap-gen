import {NextRequest} from 'next/server';
import {serviceDb} from '@/lib/supabase';
import {normalizeCode,codeHash,makeToken} from '@/lib/core';
import {ok,fail,errorResponse,publicLimit} from '@/lib/http';
export const runtime='nodejs';
export async function POST(req:NextRequest){
  try {
    const {code}=await req.json();
    const normalized=normalizeCode(code);
    // Enforce rate limits even for malformed codes to deter brute-force attempts.
    const hash=normalized?codeHash(normalized,process.env.ACTIVATION_HASH_KEY!):undefined;
    if(!await publicLimit(req,'verify',hash)) return fail('Too many attempts. Try again later.',429);
    if(!normalized||!hash) return fail('Invalid or unavailable activation code.',400);
    const {data,error}=await serviceDb().from('qr_codes')
      .select('id,qr_identifier,status,activation_code_consumed_at')
      .eq('activation_code_hash',hash).maybeSingle();
    if(error) throw error;
    if(!data||data.activation_code_consumed_at||!['generated','inactive'].includes(data.status)) return fail('Invalid or unavailable activation code.',400);
    return ok({identifier:data.qr_identifier,token:makeToken({id:data.id,hash},process.env.ACTIVATION_HASH_KEY!)});
  }catch(e){return errorResponse(e);}
}
