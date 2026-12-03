import {Globe} from 'lucide-react'
import {useSyncExternalStore} from 'react'
import {locales,currentLanguage,translate} from '../i18n/messages'
function subscribe(fn){window.addEventListener('truckora:lang',fn);window.addEventListener('storage',fn);return()=>{window.removeEventListener('truckora:lang',fn);window.removeEventListener('storage',fn)}}
export function useLocale(){
  const lang=useSyncExternalStore(subscribe,currentLanguage)
  return {lang,t:text=>translate(text,lang)}
}
export function LocalePicker({compact=false}){
  const {lang}=useLocale()
  return <label className={compact?"locale-picker compact-lang":"locale-picker"}>{compact?<><Globe size={17} aria-hidden="true"/>Til</>:<span lang={lang}>{({en:'Language',ru:'Язык',uz:'Til'})[lang]}</span>}<select aria-label="Til / Язык / Language" value={lang} onChange={e=>{
    localStorage.setItem('truckora.lang',e.target.value);document.documentElement.lang=e.target.value;window.dispatchEvent(new Event('truckora:lang'))
  }}>{Object.entries(locales).map(([value,text])=><option value={value} key={value}>{text}</option>)}</select></label>
}
