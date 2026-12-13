import {randomBytes, createCipheriv, createDecipheriv, createHmac, timingSafeEqual} from 'node:crypto';

export function makeIdentifier(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(6);

  return Array.from(bytes, b => alphabet[b & 31]).join('');
}

export function normalizeIdentifier(value: unknown): string {
  if (typeof value !== 'string') return '';

  const normalized = value.trim().toUpperCase();
  return /^(?:[A-HJ-NP-Z2-9]{6}|[A-HJ-NP-Z2-9]{8}|[A-HJ-NP-Z2-9]{16})$/.test(normalized)
    ? normalized
    : '';
}

export function makeActivationCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(6);

  return Array.from(bytes, b => alphabet[b & 31]).join('');
}
export function normalizeCode(value: unknown): string {
  if (typeof value !== 'string') return '';

  const normalized = value
    .replace(/[\s-]/g, '')
    .toUpperCase();

  // New 6-character and existing 24-character codes
  return /^(?:[A-HJ-NP-Z2-9]{6}|[A-HJ-NP-Z2-9]{24})$/.test(normalized)
    ? normalized
    : '';
}
export function codeHash(normalized:string,key:string):string {
  if(!key || !normalized) throw new Error('Missing hashing inputs');
  return createHmac('sha256',key).update('activation:'+normalized).digest('hex');
}
export function encryptCode(plain:string,base64Key:string):string {
  const key=Buffer.from(base64Key,'base64');
  if(key.length!==32) throw new Error('Encryption key must be 32 bytes');
  const iv=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',key,iv);
  const enc=Buffer.concat([cipher.update(plain,'utf8'),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),enc]).toString('base64');
}
export function decryptCode(value:string,base64Key:string):string {
  const key=Buffer.from(base64Key,'base64');
  if(key.length!==32) throw new Error('Encryption key must be 32 bytes');
  const raw=Buffer.from(value,'base64');
  if(raw.length<29) throw new Error('Invalid ciphertext');
  const decipher=createDecipheriv('aes-256-gcm',key,raw.subarray(0,12));
  decipher.setAuthTag(raw.subarray(12,28));
  return Buffer.concat([decipher.update(raw.subarray(28)),decipher.final()]).toString('utf8');
}
export function validDestination(value:unknown,baseUrl:string):string {
  if(typeof value!=='string' || !value.trim() || value.length>2048) throw new Error('Enter a valid URL (up to 2048 characters).');
  let url:URL;
  try { url=new URL(value.trim()); } catch { throw new Error('Please enter a full URL starting with https:// or http://'); }
  if(!['http:','https:'].includes(url.protocol) || url.username || url.password) throw new Error('Only HTTP/HTTPS links without embedded credentials are allowed.');
  const host=url.hostname.toLowerCase().replace(/\.$/,'');
  if(!host || host==='localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) throw new Error('Local network destinations are not allowed.');
  if(/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    // Reject all direct IPv4 addresses to prevent private/reserved targets and link abuse.
    throw new Error('Use a public domain name rather than an IP address.');
  }
  if(host.startsWith('[') || host.includes(':')) throw new Error('IP-address destinations are not allowed.');
  const own=new URL(baseUrl);
  if(url.origin===own.origin && (url.pathname.startsWith('/r/') || url.pathname.startsWith('/activate'))) throw new Error('Cannot redirect to an ONETAPGEN redirect or activation page.');
  return url.toString();
}
export type ActivationPurpose='activate'|'update';
export function makeToken(payload:{id:string; hash:string; purpose?:ActivationPurpose},key:string,seconds=600):string {
  const data=Buffer.from(JSON.stringify({...payload,purpose:payload.purpose||'activate',exp:Math.floor(Date.now()/1000)+seconds,nonce:randomBytes(12).toString('base64url')})).toString('base64url');
  const signature=createHmac('sha256',key).update('activation-session:'+data).digest('base64url');
  return `${data}.${signature}`;
}
export function verifyToken(token:unknown,key:string):{id:string;hash:string;purpose:ActivationPurpose}|null {
  if(typeof token!=='string' || token.length>1500) return null;
  const [data,sig,...extra]=token.split('.');
  if(!data||!sig||extra.length) return null;
  const actual=createHmac('sha256',key).update('activation-session:'+data).digest();
  let supplied:Buffer;
  try { supplied=Buffer.from(sig,'base64url'); } catch {return null;}
  if(supplied.length!==actual.length || !timingSafeEqual(supplied,actual)) return null;
  try {
    const value=JSON.parse(Buffer.from(data,'base64url').toString());
    if(typeof value.exp!=='number'||value.exp<Math.floor(Date.now()/1000)||value.exp>Math.floor(Date.now()/1000)+601) return null;
    if(typeof value.id!=='string'||typeof value.hash!=='string'||!/^[a-f0-9]{64}$/.test(value.hash)||!/^[0-9a-f-]{36}$/.test(value.id)||!['activate','update'].includes(value.purpose)) return null;
    return {id:value.id,hash:value.hash,purpose:value.purpose};
  } catch {return null;}
}
export const noStoreHeaders={'Cache-Control':'no-store, no-cache, max-age=0, must-revalidate','Pragma':'no-cache','Expires':'0'};
