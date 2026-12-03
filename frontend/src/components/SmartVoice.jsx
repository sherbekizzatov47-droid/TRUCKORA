import {useEffect,useRef,useState} from 'react'
import {Mic,Square} from 'lucide-react'

export function SmartVoice({onText,language,onLanguage}) {
  const [recording,setRecording]=useState(false),[message,setMessage]=useState('')
  const current=useRef(null)
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
  useEffect(()=>()=>{const r=current.current;current.current=null;r?.abort()},[])
  if(!Speech||!window.isSecureContext)return <small className="voice-note">Bu brauzerda ovozli kiritish mavjud emas. Matn kiriting.</small>
  function start(){
    if(current.current){current.current.abort();return}
    const r=new Speech()
    r.lang=language;r.continuous=false;r.interimResults=false
    r.onresult=e=>{if(current.current===r)onText(e.results[0][0].transcript)}
    r.onerror=e=>{if(current.current===r&&e.error!=='aborted')setMessage('Ovoz tanilmadi. Mikrofon ruxsati va brauzer tili sozlamalarini tekshiring yoki matn kiriting.')}
    r.onend=()=>{if(current.current===r){current.current=null;setRecording(false)}}
    try{current.current=r;r.start();setRecording(true);setMessage('')}catch{current.current=null;setMessage('Mikrofonni ishga tushirib bo‘lmadi.')}
  }
  return <div className="voice-row"><select aria-label="Ovoz tili" value={language} disabled={recording} onChange={e=>onLanguage(e.target.value)}><option value="uz-UZ">O‘zbekcha</option><option value="ru-RU">Русский</option><option value="en-US">English</option></select>
    <button className="button small" type="button" aria-pressed={recording} onClick={start}>{recording?<Square size={14}/>:<Mic size={14}/>} {recording?'Tinglanmoqda · bekor qilish':'Ovozli kiritish'}</button>
    <small className="voice-note">{message||'Ovoz brauzeringizning nutq xizmatida qayta ishlanishi mumkin.'}</small></div>
}
