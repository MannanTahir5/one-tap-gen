import {NextRequest} from 'next/server';
import {requireAdmin,serviceDb} from '@/lib/supabase';
import {ok,fail,errorResponse} from '@/lib/http';
import sharp from 'sharp';
export const runtime='nodejs';
export async function GET(){
  try{
    await requireAdmin();
    const {data,error}=await serviceDb().from('app_settings').select('brand_name,brand_logo_path').eq('id',1).single();
    if(error)throw error;
    return ok({brand_name:data.brand_name,has_logo:!!data.brand_logo_path});
  }catch(e){return errorResponse(e);}
}
export async function POST(req:NextRequest){
  try{
    await requireAdmin();
    const form=await req.formData();
    const name=form.get('brand_name');
    if(typeof name!=='string'||name.trim().length<2||name.length>60) return fail('Brand name must be 2–60 characters.');
    const db=serviceDb();
    const file=form.get('logo');
    let logoPath: string|undefined;
    if(file instanceof File && file.size>0) {
      if(file.size>1024*1024||!['image/png','image/jpeg'].includes(file.type))return fail('Use a PNG/JPEG logo smaller than 1 MB.');
      const buffer=Buffer.from(await file.arrayBuffer());
      let image:Buffer;
      try{image=await sharp(buffer,{limitInputPixels:4_000_000}).resize(256,256,{fit:'contain',background:'#ffffff'}).png().toBuffer();}
      catch{return fail('Invalid logo image.');}
      logoPath='brand/main-logo.png';
      const {error:upError}=await db.storage.from('onetapgen-brand').upload(logoPath,image,{contentType:'image/png',upsert:true,cacheControl:'0'});
      if(upError)throw upError;
    }
    const update:Record<string,string>={brand_name:name.trim(),updated_at:new Date().toISOString()};
    if(logoPath)update.brand_logo_path=logoPath;
    const {error}=await db.from('app_settings').update(update).eq('id',1);
    if(error)throw error;
    return ok({success:true});
  }catch(e){return errorResponse(e);}
}
