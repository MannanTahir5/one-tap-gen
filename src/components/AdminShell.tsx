import Link from 'next/link';
import {logout} from '@/app/admin/login/actions';
import {requireAdmin,serviceDb} from '@/lib/supabase';
import {redirect} from 'next/navigation';
import {LayoutDashboard,QrCode,Layers3,ShieldCheck,Settings,LogOut} from 'lucide-react';
const nav=[['/admin/dashboard','Dashboard',LayoutDashboard],['/admin/generate','Generate QR',QrCode],['/admin/qr-codes','All QR Codes',Layers3],['/admin/activations','Activations',ShieldCheck],['/admin/settings','Settings',Settings]] as const;
export default async function AdminShell({children}:{children:React.ReactNode}){
  try{await requireAdmin();}catch{redirect('/admin/login');}
  const {data}=await serviceDb().from('app_settings').select('brand_name').eq('id',1).maybeSingle();
  const name=data?.brand_name||'ONETAPGEN';
  return <div className="min-h-screen lg:flex"><aside className="lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 lg:min-h-screen p-5 flex-shrink-0"><h1 className="text-xl font-black tracking-tight mb-1">◈ {name}</h1><p className="text-xs text-slate-400 mb-7">ADMIN CONTROL CENTER</p><nav className="flex flex-wrap lg:flex-col gap-2" aria-label="Admin navigation">{nav.map(([href,name,Icon])=><Link key={href} href={href} className="flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950"><Icon size={18}/>{name}</Link>)}</nav><form action={logout}><button className="mt-6 flex items-center gap-2 text-sm text-slate-500 hover:text-red-600 px-3 py-2"><LogOut size={17}/>Log out</button></form></aside><main className="min-w-0 flex-1 p-5 md:p-9 lg:p-11 max-w-7xl mx-auto w-full">{children}</main></div>;
}
