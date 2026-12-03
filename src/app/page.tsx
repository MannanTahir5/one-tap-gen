import Link from 'next/link';
import {serviceDb} from '@/lib/supabase';
export const dynamic='force-dynamic';
export default async function Home(){
  const {data}=await serviceDb().from('app_settings').select('brand_name').eq('id',1).maybeSingle();
  const name=data?.brand_name||'ONETAPGEN';
  return <main className="min-h-screen flex items-center justify-center p-6"><section className="panel text-center max-w-lg p-12 w-full"><div className="text-blue-600 text-4xl mb-5">◈</div><h1 className="text-4xl font-extrabold tracking-tight">{name}</h1><p className="text-slate-500 mt-3">One Tap. Endless Possibilities.</p><p className="mt-8 text-slate-600">Activate your ONETAPGEN QR code using the code provided with your card.</p><Link className="btn mt-8" href="/activate">Activate a QR →</Link><p className="mt-6 text-sm"><Link href="/admin/login" className="text-slate-500 hover:text-black">Administrator login</Link></p></section></main>}
