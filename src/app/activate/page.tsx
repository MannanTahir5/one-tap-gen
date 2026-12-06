'use client';
import {useState,useEffect,FormEvent} from 'react';
import Link from 'next/link';

type Step='credentials'|'destination'|'success';
export default function Activate(){
  const [step,setStep]=useState<Step>('credentials');
  const [brand,setBrand]=useState('ONETAPGEN');
  useEffect(()=>{fetch('/api/brand').then(r=>r.json()).then(v=>{if(v.brand_name)setBrand(v.brand_name)}).catch(()=>{});},[]);
  const [qrIdentifier,setQrIdentifier]=useState(''),[code,setCode]=useState(''),[token,setToken]=useState(''),[identifier,setIdentifier]=useState(''),[url,setUrl]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function verify(e:FormEvent){
    e.preventDefault();setBusy(true);setError('');
    try{
      const res=await fetch('/api/activate/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifier:qrIdentifier,code}),cache:'no-store'});
      const data=await res.json();if(!res.ok)throw new Error(data.error||'Verification failed');
      setToken(data.token);setIdentifier(data.identifier);setStep('destination');
    }catch(e){setError(e instanceof Error?e.message:'Something went wrong');}finally{setBusy(false);}
  }
  async function finish(e:FormEvent){
    e.preventDefault();setBusy(true);setError('');
    try{
      const res=await fetch('/api/activate/complete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,url}),cache:'no-store'});
      const data=await res.json();if(!res.ok)throw new Error(data.error||'Activation failed');
      setStep('success');setCode('');setToken('');
    }catch(e){setError(e instanceof Error?e.message:'Something went wrong');}finally{setBusy(false);}
  }
  return <main className="min-h-screen flex flex-col items-center justify-center p-5"><Link href="/" className="font-extrabold text-xl mb-8">◈ {brand}</Link><div className="panel w-full max-w-lg p-7 sm:p-10"><p className="text-xs uppercase tracking-widest text-blue-600 font-bold mb-2">QR Activation</p><h1 className="text-3xl font-bold">{step==='credentials'?'Activate your QR':step==='destination'?'Set your destination':'Activation complete'}</h1><p className="text-slate-500 mt-2 mb-7">{step==='credentials'?'Enter the QR identifier and its matching activation code.':step==='destination'?`QR ${identifier} is ready to activate.`:'Your QR code now points to your destination.'}</p>{error&&<div className="bg-red-50 text-red-700 p-3 rounded-xl mb-5" role="alert">{error}</div>}{step==='credentials'&&<form onSubmit={verify} className="space-y-5"><div><label htmlFor="identifier" className="label">QR identifier</label><input id="identifier" className="field uppercase tracking-wider" placeholder="Enter the QR identifier" value={qrIdentifier} onChange={e=>setQrIdentifier(e.target.value)} autoComplete="off" required/><p className="text-xs mt-2 text-slate-400">Find this identifier printed with your QR.</p></div><div><label htmlFor="code" className="label">Activation code</label><input id="code" className="field uppercase tracking-wider" placeholder="Enter the activation code" value={code} onChange={e=>setCode(e.target.value)} autoComplete="off" required/><p className="text-xs mt-2 text-slate-400">The code must belong to this QR identifier.</p></div><button disabled={busy} className="btn w-full">{busy?'Verifying…':'Verify QR and activation code →'}</button></form>}{step==='destination'&&<form onSubmit={finish} className="space-y-5"><div><label htmlFor="url" className="label">Destination URL</label><input id="url" type="url" className="field" placeholder="https://your-business.com" value={url} onChange={e=>setUrl(e.target.value)} required/><p className="text-xs mt-2 text-slate-400">Use a full website, social profile or Google review HTTP/HTTPS link.</p></div><button disabled={busy} className="btn w-full">{busy?'Activating…':'Activate QR code →'}</button><button type="button" className="w-full text-sm text-slate-500" onClick={()=>{setStep('credentials');setQrIdentifier('');setCode('');setToken('');setError('');}}>Use another QR</button></form>}{step==='success'&&<div className="space-y-5"><p className="rounded-xl p-4 bg-green-50 text-green-800">✓ Your QR code has been activated successfully!</p><p className="text-sm text-slate-500">QR ID: <code>{identifier}</code></p><button className="btn-secondary w-full" onClick={()=>{setStep('credentials');setQrIdentifier('');setCode('');setUrl('');setError('');}}>Activate another QR</button></div>}</div><p className="mt-7 text-xs text-slate-500">One Tap. Endless Possibilities.</p></main>;
}
