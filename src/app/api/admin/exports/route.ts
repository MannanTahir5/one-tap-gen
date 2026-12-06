import {NextRequest} from 'next/server';
import {requireAdmin,serviceDb,baseUrl} from '@/lib/supabase';
import {parseStyle,logoBytes,qrImage,qrImageWithId} from '@/lib/qr-render';
import {decryptCode,noStoreHeaders} from '@/lib/core';
import {fail,errorResponse} from '@/lib/http';
import JSZip from 'jszip';
import PDFDocument from 'pdfkit';
export const runtime='nodejs';
export const maxDuration=60;
type Row={id:string;qr_identifier:string;activation_code_encrypted:string;status:string;destination_url:string|null};
async function loadRows(req:NextRequest):Promise<Row[]> {
  const p=req.nextUrl.searchParams;
  const batch=p.get('batch');
  const ids=p.get('ids');
  let query=serviceDb().from('qr_codes').select('id,qr_identifier,activation_code_encrypted,status,destination_url').order('created_at',{ascending:true}).limit(1001);
  if(batch&&/^[\da-f-]{36}$/i.test(batch)) query=query.eq('batch_id',batch);
  else if(ids) {
    const list=ids.split(',');
    if(list.length>1000||list.some(s=>!/^[\da-f-]{36}$/i.test(s))) throw new Error('Invalid selection.');
    query=query.in('id',list);
  }else throw new Error('Select a batch or QR codes for export.');
  const {data,error}=await query;
  if(error)throw error;
  if(!data?.length) throw new Error('No QR codes found.');
  if(data.length>1000) throw new Error('Export limit is 1000 codes at a time.');
  return data;
}
const headers=(name:string,type:string)=>({'Content-Type':type,'Content-Disposition':`attachment; filename="${name}"`,...noStoreHeaders});
const csvCell=(value:unknown)=>{
  let s=String(value??'');
  // Protect spreadsheet users from formula injection.
  if(/^[=+@\-\t\r]/.test(s))s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
};
async function qrPdfBuffer(rows:Row[],style:ReturnType<typeof parseStyle>,logo:Buffer|null){
  const doc=new PDFDocument({size:'A4',margin:0,compress:true,autoFirstPage:false});
  const chunks:Buffer[]=[];
  const done=new Promise<Buffer>((resolve,reject)=>{
    doc.on('data',(v:Buffer)=>chunks.push(v));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject);
  });
  const W=595.28,H=841.89,margin=25,gap=8,cols=3,rowsPerPage=4;
  const cellW=(W-2*margin-gap*(cols-1))/cols, cellH=(H-2*margin-gap*(rowsPerPage-1))/rowsPerPage;
  for(let i=0;i<rows.length;i++) {
    if(i%(cols*rowsPerPage)===0) doc.addPage();
    const col=i%cols,row=Math.floor((i%(cols*rowsPerPage))/cols);
    const x=margin+col*(cellW+gap), y=margin+row*(cellH+gap);
    doc.roundedRect(x,y,cellW,cellH,8).lineWidth(.5).strokeColor('#d9dfe9').stroke();
    const image=await qrImage(baseUrl()+'/r/'+rows[i].qr_identifier,style,600,logo);
    const imgSize=145;
    doc.image(image,x+(cellW-imgSize)/2,y+7,{width:imgSize});
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#111827')
      .text(rows[i].qr_identifier,x+3,y+cellH-23,{width:cellW-6,align:'center'});
  }
  doc.end();
  return done;
}
async function credentialsPdfBuffer(rows:Row[]){
  const doc=new PDFDocument({size:'A4',margin:0,compress:true,autoFirstPage:false});
  const chunks:Buffer[]=[];
  const done=new Promise<Buffer>((resolve,reject)=>{
    doc.on('data',(v:Buffer)=>chunks.push(v));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject);
  });
  const margin=40,tableWidth=515,rowHeight=22,rowsPerPage=30;
  const drawPage=(pageRows:Row[])=>{
    doc.addPage();
    doc.font('Helvetica-Bold').fontSize(18).fillColor('#111827')
      .text('QR Identifiers and Activation Codes',margin,32,{width:tableWidth,align:'center'});
    const headerY=65;
    doc.rect(margin,headerY,tableWidth,rowHeight).fill('#eaf0f8');
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#334155')
      .text('QR Identifier',margin+10,headerY+7,{width:230})
      .text('Activation Code',margin+270,headerY+7,{width:230});
    pageRows.forEach((item,index)=>{
      const y=headerY+rowHeight*(index+1);
      if(index%2===1) doc.rect(margin,y,tableWidth,rowHeight).fill('#f8fafc');
      doc.moveTo(margin,y+rowHeight).lineTo(margin+tableWidth,y+rowHeight).lineWidth(.3).strokeColor('#d9dfe9').stroke();
      doc.font('Helvetica').fontSize(9).fillColor('#475569')
        .text(item.qr_identifier,margin+10,y+7,{width:230});
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#111827')
        .text(decryptCode(item.activation_code_encrypted,process.env.ACTIVATION_ENCRYPTION_KEY!),margin+270,y+6,{width:230});
    });
  };
  for(let start=0;start<rows.length;start+=rowsPerPage){
    drawPage(rows.slice(start,start+rowsPerPage));
  }
  doc.end();
  return done;
}
export async function GET(req:NextRequest){
  try{
    await requireAdmin();
    const format=req.nextUrl.searchParams.get('format')||'pdf';
    if(!['pdf','credentials-pdf','zip','csv'].includes(format))return fail('Unsupported export format.');
    const rows=await loadRows(req);
    const stamp=new Date().toISOString().slice(0,10);
    if(format==='csv') {
      const content='\uFEFF'+[
        ['QR ID','Permanent URL','Activation Code','Status','Destination URL'].map(csvCell).join(','),
        ...rows.map(r=>[r.qr_identifier,baseUrl()+'/r/'+r.qr_identifier,decryptCode(r.activation_code_encrypted,process.env.ACTIVATION_ENCRYPTION_KEY!),r.status,r.destination_url].map(csvCell).join(','))
      ].join('\r\n');
      return new Response(content,{headers:headers(`ONETAPGEN-${stamp}.csv`,'text/csv; charset=utf-8')});
    }
    if(format==='credentials-pdf'){
      const output=await credentialsPdfBuffer(rows);
      return new Response(new Uint8Array(output),{headers:headers(`ONETAPGEN-identifiers-activation-codes-${stamp}.pdf`,'application/pdf')});
    }
    const style=parseStyle(req.nextUrl.searchParams),logo=await logoBytes(style);
    if(format==='pdf') {
      const output=await qrPdfBuffer(rows,style,logo);
      return new Response(new Uint8Array(output),{headers:headers(`ONETAPGEN-QR-codes-${stamp}.pdf`,'application/pdf')});
    }
    const archive=new JSZip();
    for(const r of rows){
      const png=await qrImageWithId(
  baseUrl()+'/r/'+r.qr_identifier,
  r.qr_identifier,
  style,
  1200,
  logo
);
      archive.file(`ONETAPGEN-${r.qr_identifier}.png`,png);
    }
    const buffer=await archive.generateAsync({type:'nodebuffer',compression:'DEFLATE',compressionOptions:{level:3}});
    return new Response(new Uint8Array(buffer),{headers:headers(`ONETAPGEN-PNG-${stamp}.zip`,'application/zip')});
  }catch(e){
    if(e instanceof Error && /^(Invalid selection|No QR codes|Export limit|Select a batch|Unsupported|Invalid QR colors|Choose a dark)/.test(e.message)) return fail(e.message);
    return errorResponse(e);
  }
}
