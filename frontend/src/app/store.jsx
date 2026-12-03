import {createContext,useCallback,useContext,useEffect,useRef,useState} from 'react'
import {api} from './api'
const Context=createContext(null)
export const useStore=()=>useContext(Context)
export function Store({children}){
  const [data,setData]=useState(null),[error,setError]=useState(''),generation=useRef(0)
  const refresh=useCallback(async()=>{const version=++generation.current
    try{const d=await api('/workspace');if(version===generation.current){setData(d);setError('')}}
    catch(e){if(version===generation.current)setError(e.message)}
  },[])
  useEffect(()=>{refresh();const timer=setInterval(()=>{if(!document.hidden)refresh()},4000);window.addEventListener('focus',refresh);return()=>{clearInterval(timer);window.removeEventListener('focus',refresh);generation.current++}},[refresh])
  async function save(path,method,body){const result=await api(path,method,body);await refresh();return result}
  if(!data)return <main className="loading">{error?<><p role="alert">{error}</p><button className="button" onClick={refresh}>Qayta urinish</button></>:'Yuklanmoqda…'}</main>
  return <Context.Provider value={{data,save,refresh}}>{error&&<p role="alert" className="error"> {error}</p>}{children}</Context.Provider>
}
