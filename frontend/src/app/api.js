export async function api(path,method='GET',body){
  let r
  try{r=await fetch('/api'+path,{method,credentials:'same-origin',cache:'no-store',headers:method==='GET'?{}:{'Content-Type':'application/json'},body:method==='GET'?undefined:JSON.stringify(body??{})})}
  catch{throw Error('Server bilan aloqa uzildi. Qayta urinib ko‘ring.')}
  const data=r.headers.get('content-type')?.includes('application/json')?await r.json():null
  if(!r.ok){
    if(r.status===401&&path!=='/login')window.dispatchEvent(new Event('truckora:expired'))
    throw Error(data?.error||'So‘rov bajarilmadi ('+r.status+').')
  }
  return data
}
