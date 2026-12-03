import {NextRequest} from 'next/server';
import {requireAdmin,serviceDb,baseUrl} from '@/lib/supabase';
import {makeIdentifier,makeActivationCode,normalizeCode,codeHash,encryptCode} from '@/lib/core';
import {ok,fail,errorResponse} from '@/lib/http';
export const runtime='nodejs';
export const maxDuration=60;
const CATEGORIES=['Website','Google Reviews','Social Media','WhatsApp','Digital Business Card','Wi-Fi','PDF/File','Restaurant Menu','Location','Email','Phone','SMS','Plain Text','Payment','Multi-link'];
export async function POST(req:NextRequest){
  try {
    const admin=await requireAdmin();
    const body=await req.json();
    const quantity=Number(body.quantity);
    const category=typeof body.category==='string'?body.category:'Website';
    if(!Number.isInteger(quantity)||quantity<1||quantity>1000) return fail('Quantity must be between 1 and 1000 per request.');
    if(!CATEGORIES.includes(category)) return fail('Invalid category.');
    const db=serviceDb();
    const {data:batch,error:batchErr}=await db.from('qr_batches').insert({created_by:admin.id,quantity_requested:quantity}).select('id').single();
    if(batchErr||!batch) throw batchErr||new Error('Could not start batch');
    let completed=0;
    try {
      // 100 rows/transaction; a failed batch retains accurate progress for recovery.
      for(let start=0;start<quantity;start+=100){
        let success=false;
        for(let attempt=0;attempt<20&&!success;attempt++){
          const rows=Array.from({length:Math.min(100,quantity-start)},()=>{
            const code=makeActivationCode();
            return {qr_identifier:makeIdentifier(),activation_code_hash:codeHash(normalizeCode(code),process.env.ACTIVATION_HASH_KEY!),activation_code_encrypted:encryptCode(code,process.env.ACTIVATION_ENCRYPTION_KEY!),destination_category:category,batch_id:batch.id};
          });
          const {error}=await db.from('qr_codes').insert(rows);
          if(error){
            if(error.code==='23505' && attempt<19) continue;
            throw new Error('Batch insert failed: '+error.message);
          }
          completed+=rows.length;
          const {error:updateError}=await db.from('qr_batches').update({quantity_generated:completed}).eq('id',batch.id);
          if(updateError) throw updateError;
          success=true;
        }
      }
      const {error:completeError}=await db.from('qr_batches').update({status:'completed',finished_at:new Date().toISOString()}).eq('id',batch.id);
      if(completeError) throw completeError;
      const {data:first}=await db.from('qr_codes').select('id,qr_identifier').eq('batch_id',batch.id).order('created_at',{ascending:true}).limit(1).single();
      return ok({batchId:batch.id,quantity:completed,baseUrl:baseUrl(),first},201);
    } catch(e) {
      await db.from('qr_batches').update({status:'failed',quantity_generated:completed,error_message:e instanceof Error?e.message.slice(0,300):'Unknown error',finished_at:new Date().toISOString()}).eq('id',batch.id);
      return fail(`Batch ${batch.id} generated ${completed} of ${quantity}. You can find completed records in All QR Codes.`,500);
    }
  }catch(e){return errorResponse(e);}
}
