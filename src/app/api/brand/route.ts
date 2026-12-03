import {serviceDb} from '@/lib/supabase';
import {ok} from '@/lib/http';
export async function GET(){
  try {
    const {data,error}=await serviceDb().from('app_settings').select('brand_name').eq('id',1).single();
    if(error)throw error;
    return ok({brand_name:data.brand_name});
  } catch{return ok({brand_name:'ONETAPGEN'});}
}
