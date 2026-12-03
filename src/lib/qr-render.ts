import 'server-only';
import QRCode from 'qrcode';
import sharp from 'sharp';
import {serviceDb} from '@/lib/supabase';

export type Style={fg:string;bg:string;logo:boolean};
function luminance(hex:string):number {
  const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);
  return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
}
export function parseStyle(q:URLSearchParams):Style {
  const fg=q.get('fg')||'#000000', bg=q.get('bg')||'#FFFFFF';
  if(!/^#[\dA-Fa-f]{6}$/.test(fg)||!/^#[\dA-Fa-f]{6}$/.test(bg)) throw new Error('Invalid QR colors.');
  const l1=luminance(fg),l2=luminance(bg);
  if(l1>=l2 || (l2+.05)/(l1+.05)<7) throw new Error('Choose a dark foreground and light background with at least 7:1 contrast.');
  return {fg,bg,logo:q.get('logo')==='1'};
}
export async function logoBytes(style:Style):Promise<Buffer|null>{
  if(!style.logo) return null;
  const db=serviceDb();
  const {data:settings}=await db.from('app_settings').select('brand_logo_path').eq('id',1).single();
  if(!settings?.brand_logo_path) return null;
  const {data,error}=await db.storage.from('onetapgen-brand').download(settings.brand_logo_path);
  if(error||!data) return null;
  return Buffer.from(await data.arrayBuffer());
}
export async function qrImage(redirectUrl:string,style:Style,width=1200,logo:Buffer|null=null):Promise<Buffer>{
  const png=await QRCode.toBuffer(redirectUrl,{type:'png',width,margin:4,errorCorrectionLevel:'H',color:{dark:style.fg,light:style.bg}});
  if(!style.logo||!logo) return png;
  const size=Math.round(width*0.16);
  const pad=Math.round(size*.14);
  const img=await sharp(logo).resize(size,size,{fit:'contain',background:style.bg}).png().toBuffer();
  const background=Buffer.from(`<svg width="${size+pad*2}" height="${size+pad*2}"><rect width="100%" height="100%" rx="12" fill="${style.bg}"/></svg>`);
  const pos=Math.round((width-size)/2);
  return sharp(png).composite([
    {input:background,left:pos-pad,top:pos-pad},
    {input:img,left:pos,top:pos}
  ]).png().toBuffer();
}
export async function qrImageWithId(
  redirectUrl: string,
  identifier: string,
  style: Style,
  width = 1200,
  logo: Buffer | null = null
): Promise<Buffer> {
  if (!/^[A-Za-z0-9_-]{6,32}$/.test(identifier)) {
    throw new Error('Invalid QR identifier.');
  }

  const qr = await qrImage(redirectUrl, style, width, logo);

  const footerHeight = Math.round(width * 0.11);
  const fontSize = Math.round(width * 0.055);
  const totalHeight = width + footerHeight;

  const text = `<svg width="${width}" height="${footerHeight}">
    <rect width="100%" height="100%" fill="${style.bg}"/>
    <text
      x="50%"
      y="55%"
      text-anchor="middle"
      dominant-baseline="middle"
      font-family="Arial, sans-serif"
      font-weight="bold"
      font-size="${fontSize}"
      fill="${style.fg}"
    >${identifier}</text>
  </svg>`;

  return sharp({
    create: {
      width,
      height: totalHeight,
      channels: 4,
      background: style.bg
    }
  })
    .composite([
      { input: qr, left: 0, top: 0 },
      {
        input: Buffer.from(text),
        left: 0,
        top: width
      }
    ])
    .png()
    .toBuffer();
}