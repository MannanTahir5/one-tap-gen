import {login} from './actions';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{error?:string}>}){
  const {error}=await searchParams;
  return <main className="min-h-screen flex items-center justify-center p-5"><div className="panel w-full max-w-md p-9"><h1 className="text-3xl font-extrabold mb-1">ONETAPGEN</h1><p className="text-slate-500 mb-8">Secure administrator access</p>{error&&<p className="text-red-700 bg-red-50 p-3 rounded-xl mb-5" role="alert">Invalid credentials or administrator access not enabled.</p>}<form action={login} className="space-y-5"><div><label className="label" htmlFor="email">Email</label><input className="field" id="email" name="email" type="email" autoComplete="username" required/></div><div><label className="label" htmlFor="password">Password</label><input className="field" id="password" name="password" type="password" autoComplete="current-password" required/></div><button className="btn w-full">Sign in securely</button></form></div></main>;
}
