import {NextRequest} from 'next/server';
import {requireAdmin,serviceDb,baseUrl} from '@/lib/supabase';
import {qrImageWithId,logoBytes,parseStyle} from '@/lib/qr-render';
import {fail,errorResponse} from '@/lib/http';
import {noStoreHeaders} from '@/lib/core';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){
  try {
    await requireAdmin();
    const {id}=await params;
    const {data,error}=await serviceDb().from('qr_codes').select('qr_identifier').eq('id',id).maybeSingle();
    if(error)throw error;
    if(!data)return fail('QR not found.',404);
    const style=parseStyle(req.nextUrl.searchParams);
    const logo=await logoBytes(style);
    const image=await qrImageWithId(
  baseUrl()+'/r/'+data.qr_identifier,
  data.qr_identifier,
  style,
  1200,
  logo
);
    return new Response(new Uint8Array(image),{headers:{'Content-Type':'image/png','Content-Disposition':`${req.nextUrl.searchParams.get('dl')==='1'?'attachment':'inline'}; filename="ONETAPGEN-${data.qr_identifier}.png"`,...noStoreHeaders}});
  }catch(e){return errorResponse(e);}
}
