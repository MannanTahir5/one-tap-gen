import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export function serviceDb() {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key) throw new Error('Supabase configuration missing');
  return createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
}
export async function sessionDb(){
  const jar=await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{
    cookies: {
      getAll(){return jar.getAll();},
      setAll(items: {name: string; value: string; options?: any}[]){try{items.forEach(({name,value,options})=>jar.set(name,value,options));}catch { /* Server components cannot write cookies; route handlers can. */ }}
    }
  });
}
export async function currentAdmin(){
  const auth=await sessionDb();
  const {data:{user},error}=await auth.auth.getUser();
  if(error || !user) return null;
  const {data, error:dbError}=await serviceDb().from('admin_users').select('user_id').eq('user_id',user.id).maybeSingle();
  if(dbError || !data) return null;
  return user;
}
export async function requireAdmin(){
  const user=await currentAdmin();
  if(!user) throw new Error('UNAUTHORIZED');
  return user;
}
export function baseUrl(){
  const value=process.env.APP_BASE_URL;
  if(!value) throw new Error('APP_BASE_URL is not configured');
  const url=new URL(value);
  if(!['https:','http:'].includes(url.protocol)) throw new Error('Invalid APP_BASE_URL');
  return url.origin;
}
