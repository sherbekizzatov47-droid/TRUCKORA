import {useState} from 'react'
import {useReducedMotion} from 'motion/react'
export function TruckScene(){
  const reduced=useReducedMotion(),[failed,setFailed]=useState(false)
  return <div className="film"><img alt="" src="/highway.jpg"/>{!reduced&&!failed&&<video autoPlay muted loop playsInline poster="/highway.jpg" onError={()=>setFailed(true)} src="/truckora-highway.mp4"/>}</div>
}
