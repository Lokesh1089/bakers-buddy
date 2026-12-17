import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Camera, LoaderCircle, X } from 'lucide-react'
import type { Order } from '../types/database'
import { supabase } from '../lib/supabase'

interface Props { order:Order; onClose:()=>void; onUploadFinal:(file:File)=>Promise<void> }

export default function PhotoCompareModal({order,onClose,onUploadFinal}:Props){
 const [refs,setRefs]=useState<string[]>([]); const [final,setFinal]=useState<string|null>(null); const [uploading,setUploading]=useState(false)
 const finalPhotoInputRef=useRef<HTMLInputElement>(null)
 useEffect(()=>{let mounted=true;void Promise.all(order.reference_images.map(async(path)=>{const r=await supabase.storage.from('cake-photos').createSignedUrl(path,3600);return r.data?.signedUrl||''})).then(urls=>mounted&&setRefs(urls.filter(Boolean)));if(order.final_image_url)void supabase.storage.from('cake-photos').createSignedUrl(order.final_image_url,3600).then(r=>mounted&&setFinal(r.data?.signedUrl||null));return()=>{mounted=false}},[order])
 const upload=async(e:ChangeEvent<HTMLInputElement>)=>{const file=e.target.files?.[0];if(!file)return;setUploading(true);try{await onUploadFinal(file)}finally{setUploading(false)}}
 return <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 sm:items-center" role="dialog" aria-modal="true"><div className="safe-bottom max-h-[94dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 sm:max-w-2xl sm:rounded-3xl"><div className="mb-4"><p className="text-sm font-bold text-orange-600">Photos</p><h2 className="text-xl font-black">{order.customer_name}</h2></div>
 <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><section><div className="mb-2 flex items-center justify-between"><h3 className="font-black">Reference</h3><button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-stone-100 text-stone-600" aria-label="Close photos"><X size={17}/></button></div><div className="grid grid-cols-2 gap-2">{refs.length?refs.map((url,i)=><img key={i} src={url} alt={`Reference ${i+1}`} className="aspect-square w-full rounded-xl object-cover"/>):<div className="col-span-2 grid aspect-square place-items-center rounded-xl bg-stone-100 text-sm font-bold text-stone-500">No references</div>}</div></section><section><h3 className="mb-2 font-black">Finished cake</h3>{final?<img src={final} alt="Finished cake" className="aspect-square w-full rounded-xl object-cover"/>:<label className="grid aspect-square cursor-pointer place-items-center rounded-xl border-2 border-dashed border-orange-300 bg-orange-50 text-orange-700"><span className="flex flex-col items-center gap-2 font-black">{uploading?<LoaderCircle className="animate-spin"/>:<Camera/>}{uploading?'Uploading…':'Upload final photo'}<input ref={finalPhotoInputRef} type="file" accept="image/*" className="hidden" onChange={upload}/></span></label>}</section></div>
 </div></div>
}
