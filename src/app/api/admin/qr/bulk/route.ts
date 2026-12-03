import {NextRequest} from 'next/server';
import {requireAdmin,serviceDb,baseUrl} from '@/lib/supabase';
import {validDestination} from '@/lib/core';
import {ok,fail,errorResponse} from '@/lib/http';
export const runtime='nodejs';
export async function POST(req:NextRequest){
  try{
    await requireAdmin();
    const {ids,action,url}=await req.json();
    if(!Array.isArray(ids)||ids.length<1||ids.length>1000||ids.some(x=>typeof x!=='string'||!/^[\da-f-]{36}$/i.test(x)))return fail('Select 1–1000 valid QR records.');
    if(new Set(ids).size!==ids.length)return fail('Duplicate identifiers in selection.');
    const db=serviceDb();
    if(action==='activate'){
      const destination=validDestination(url,baseUrl());
      const {data,error}=await db.rpc('admin_activate_qrs',{p_ids:ids,p_destination:destination});
      if(error)throw error;
      return ok({updated:data});
    }
    if(!['disable','enable','issue'].includes(action)) return fail('Invalid action.');
    const {data,error}=await db.rpc('admin_change_status',{p_ids:ids,p_action:action});
    if(error)throw error;
    return ok({updated:data});
  }catch(e){return errorResponse(e);}
}
