import {NextRequest} from 'next/server';
import {requireAdmin,serviceDb} from '@/lib/supabase';
import {normalizeCode,codeHash} from '@/lib/core';
import {ok,errorResponse,fail} from '@/lib/http';
export async function GET(req:NextRequest){
  try{
    await requireAdmin();
    const p=req.nextUrl.searchParams;
    const search=(p.get('search')||'').trim().slice(0,100);
    const status=p.get('status')||'';
    if(status&&!['generated','inactive','active','disabled'].includes(status)) return fail('Invalid status');
    const page=Math.max(1,Math.min(100000,Number(p.get('page'))||1));
    const size=25;
    const norm=normalizeCode(search);
    const {data,error}=await serviceDb().rpc('search_qr_codes',{
      p_search:search,p_activation_hash:norm?codeHash(norm,process.env.ACTIVATION_HASH_KEY!):'',p_status:status,
      p_date_from:/^\d{4}-\d{2}-\d{2}$/.test(p.get('from')||'')?p.get('from'):null,
      p_date_to:/^\d{4}-\d{2}-\d{2}$/.test(p.get('to')||'')?p.get('to'):null,
      p_limit:size,p_offset:(page-1)*size,p_batch:/^[\da-f-]{36}$/i.test(p.get('batch')||'')?p.get('batch'):null
    });
    if(error)throw error;
    return ok({items:data||[],page,total:data?.[0]?.total||0,size});
  }catch(e){return errorResponse(e);}
}
