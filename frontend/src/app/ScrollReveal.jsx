import {useEffect} from 'react'
import {useLocation} from 'react-router-dom'
export function ScrollReveal(){
 const {pathname}=useLocation()
 useEffect(()=>{
  if(matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window))return
  const selector='.marketing h2,.marketing .section-kicker,.marketing .feature,.marketing .calculator,.marketing details,.marketing .route-panel,.corporate-band span,.final-cta,.site-footer .shell,.interior .page-heading,.interior .surface,.interior .empty,.interior .cargo-card,.interior .driver-card,.interior .map-frame,.interior .chart,.interior .filters'
  const seen=new Set()
  const observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.classList.add('reveal-visible');observer.unobserve(e.target)}},{threshold:0})
  const scan=()=>document.querySelectorAll(selector).forEach(n=>{if(!seen.has(n)){seen.add(n);observer.observe(n)}})
  scan();const changes=new MutationObserver(scan);changes.observe(document.body,{childList:true,subtree:true})
  return ()=>{changes.disconnect();observer.disconnect();seen.forEach(n=>n.classList.remove('reveal-visible'))}
 },[pathname]);return null
}
