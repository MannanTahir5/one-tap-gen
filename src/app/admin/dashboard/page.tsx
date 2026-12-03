import AdminShell from '@/components/AdminShell';
import {serviceDb} from '@/lib/supabase';
import Link from 'next/link';
export const dynamic='force-dynamic';
export default async function Dashboard(){
  return <AdminShell><Content/></AdminShell>;
}
async function Content(){
  const db=serviceDb();
  const statuses=['generated','inactive','active','disabled'] as const;
  const [total,...counts]=await Promise.all([
    db.from('qr_codes').select('*',{head:true,count:'exact'}),
    ...statuses.map(status=>db.from('qr_codes').select('*',{head:true,count:'exact'}).eq('status',status))
  ]);
  const stat=[['Total QR Codes',total.count],['Generated',counts[0].count],['Inactive',counts[1].count],['Active',counts[2].count],['Disabled',counts[3].count]];
  const {data:recent}=await db.from('qr_codes').select('qr_identifier,status,created_at').order('created_at',{ascending:false}).limit(8);
  return <><header className="mb-8"><p className="text-sm text-blue-600 font-bold mb-2">OVERVIEW</p><h1 className="heading">Your QR dashboard</h1><p className="text-slate-500 mt-2">Generate, activate and manage permanent dynamic QR codes.</p></header><div className="grid sm:grid-cols-2 xl:grid-cols-5 gap-4">{stat.map(([label,value])=><div key={label} className="panel p-5"><p className="text-slate-500 text-sm">{label}</p><p className="text-3xl font-bold mt-2">{value??'—'}</p></div>)}</div><div className="flex gap-3 flex-wrap my-8"><Link href="/admin/generate" className="btn">+ Generate QR codes</Link><Link href="/admin/qr-codes" className="btn-secondary">Manage all QRs →</Link></div><div className="panel overflow-hidden"><div className="p-5 border-b border-slate-100 font-semibold">Recently generated</div>{recent?.length?<div className="divide-y divide-slate-100">{recent.map(r=><div className="px-5 py-3 flex gap-3 justify-between items-center" key={r.qr_identifier}><code className="text-sm">{r.qr_identifier}</code><span className="text-slate-500 text-xs uppercase">{r.status}</span></div>)}</div>:<p className="p-6 text-slate-500">No QR codes yet. Generate your first one.</p>}</div></>;
}
