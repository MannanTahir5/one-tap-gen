import AdminShell from '@/components/AdminShell';
import {serviceDb} from '@/lib/supabase';
import Link from 'next/link';
export const dynamic='force-dynamic';
export default function Page(){return <AdminShell><Activations/></AdminShell>;}
async function Activations(){
 const db=serviceDb();
 const [a,b,c]=await Promise.all([
  db.from('qr_codes').select('id',{count:'exact',head:true}).eq('status','active'),
  db.from('qr_codes').select('id',{count:'exact',head:true}).in('status',['generated','inactive']),
  db.from('qr_codes').select('qr_identifier,activated_at,destination_url').not('activated_at','is',null).order('activated_at',{ascending:false}).limit(30)
 ]);
 return <><p className="text-blue-600 text-sm font-bold mb-2">ACTIVATION MANAGEMENT</p><h1 className="heading">QR activations</h1><p className="text-slate-500 mt-2 mb-7">Track activated QRs. Customer activation takes place at the public activation page.</p><div className="grid sm:grid-cols-2 gap-4"><div className="panel p-6"><p className="text-slate-500">Currently Active</p><p className="text-4xl font-extrabold mt-2">{a.count??'—'}</p><Link href="/admin/qr-codes?status=active" className="text-blue-600 text-sm mt-4 inline-block">Manage Active QRs →</Link></div><div className="panel p-6"><p className="text-slate-500">Awaiting Activation</p><p className="text-4xl font-extrabold mt-2">{b.count??'—'}</p><Link href="/admin/qr-codes?status=inactive" className="text-blue-600 text-sm mt-4 inline-block">Manage Inactive QRs →</Link></div></div><div className="panel mt-7"><div className="p-5 border-b font-bold">Latest activations</div>{c.data?.length?<div className="divide-y">{c.data.map((r,i)=><div className="p-4 flex flex-wrap justify-between items-center gap-2" key={r.qr_identifier+i}><div><code>{r.qr_identifier}</code><p className="text-slate-400 text-xs truncate max-w-md">{r.destination_url}</p></div><time className="text-xs text-slate-500">{new Date(r.activated_at!).toLocaleString()}</time></div>)}</div>:<p className="p-6 text-slate-500">No activations recorded yet.</p>}</div><p className="mt-6 text-sm text-slate-500">The activation code activates a QR once; customers can re-enter it at the <Link href="/activate" className="text-blue-600 underline">activation page</Link> to change its destination. Administrators can also manage destinations in <Link href="/admin/qr-codes" className="text-blue-600 underline">All QR Codes</Link>.</p></>;
}
