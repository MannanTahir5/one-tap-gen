import 'server-only';
import QRCode from 'qrcode';
import sharp from 'sharp';
import {serviceDb} from '@/lib/supabase';

export type Style={fg:string;bg:string;logo:boolean};
const identifierGlyphs:Record<string,string[]>={
  A:['01110','10001','10001','11111','10001','10001','10001'],
  B:['11110','10001','10001','11110','10001','10001','11110'],
  C:['01111','10000','10000','10000','10000','10000','01111'],
  D:['11110','10001','10001','10001','10001','10001','11110'],
  E:['11111','10000','10000','11110','10000','10000','11111'],
  F:['11111','10000','10000','11110','10000','10000','10000'],
  G:['01111','10000','10000','10111','10001','10001','01111'],
  H:['10001','10001','10001','11111','10001','10001','10001'],
  I:['11111','00100','00100','00100','00100','00100','11111'],
  J:['00111','00010','00010','00010','10010','10010','01100'],
  K:['10001','10010','10100','11000','10100','10010','10001'],
  L:['10000','10000','10000','10000','10000','10000','11111'],
  M:['10001','11011','10101','10101','10001','10001','10001'],
  N:['10001','11001','10101','10011','10001','10001','10001'],
  O:['01110','10001','10001','10001','10001','10001','01110'],
  P:['11110','10001','10001','11110','10000','10000','10000'],
  Q:['01110','10001','10001','10001','10101','10010','01101'],
  R:['11110','10001','10001','11110','10100','10010','10001'],
  S:['01111','10000','10000','01110','00001','00001','11110'],
  T:['11111','00100','00100','00100','00100','00100','00100'],
  U:['10001','10001','10001','10001','10001','10001','01110'],
  V:['10001','10001','10001','10001','10001','01010','00100'],
  W:['10001','10001','10001','10101','10101','10101','01010'],
  X:['10001','10001','01010','00100','01010','10001','10001'],
  Y:['10001','10001','01010','00100','00100','00100','00100'],
  Z:['11111','00001','00010','00100','01000','10000','11111'],
  0:['01110','10001','10011','10101','11001','10001','01110'],
  1:['00100','01100','00100','00100','00100','00100','01110'],
  2:['01110','10001','00001','00010','00100','01000','11111'],
  3:['11110','00001','00001','01110','00001','00001','11110'],
  4:['00010','00110','01010','10010','11111','00010','00010'],
  5:['11111','10000','10000','11110','00001','00001','11110'],
  6:['01110','10000','10000','11110','10001','10001','01110'],
  7:['11111','00001','00010','00100','01000','01000','01000'],
  8:['01110','10001','10001','01110','10001','10001','01110'],
  9:['01110','10001','10001','01111','00001','00001','01110'],
  '-':['00000','00000','00000','11111','00000','00000','00000'],
  '_':['00000','00000','00000','00000','00000','00000','11111']
};
function identifierLabelSvg(identifier:string,width:number,height:number,color:string,background:string,fontSize:number):string {
  const characters=Array.from(identifier.toUpperCase());
  const glyphs=characters.map(character=>{
    const glyph=identifierGlyphs[character];
    if(!glyph) throw new Error('Unsupported QR identifier character.');
    return glyph;
  });

  const unit=Math.min(fontSize/7,width*.92/(characters.length*6-1));
  const textWidth=(characters.length*6-1)*unit;
  const left=(width-textWidth)/2;
  const top=(height-unit*7)/2;
  const marks:string[]=[];
  glyphs.forEach((glyph,charIndex)=>{
    glyph.forEach((row,rowIndex)=>{
      for(let column=0;column<5;column++){
        if(row[column]==='1'){
          const x=left+(charIndex*6+column)*unit;
          const y=top+rowIndex*unit;
          marks.push(`<rect x="${x}" y="${y}" width="${unit}" height="${unit}" fill="${color}"/>`);
        }
      }
    });
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${background}"/>${marks.join('')}</svg>`;
}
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

  const label=identifierLabelSvg(identifier,width,footerHeight,style.fg,style.bg,fontSize);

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
        input: Buffer.from(label),
        left: 0,
        top: width
      }
    ])
    .png()
    .toBuffer();
}