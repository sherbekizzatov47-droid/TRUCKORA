import { useState } from 'react'
import { Link } from 'react-router-dom'
import { RotateCcw } from 'lucide-react'
import { Dialog, Page } from '../components/ui/common'
import { useStore } from '../app/store'
import { demoData } from '../data/demo'
import { localDay } from '../data/places'

const steps = [
  ['Yukni joylashtiring','Samarqanddan Toshkentga bugun olinadigan 4 500 kg yuk kiriting. Tentli fura va ertangi yetkazish muddatini tanlang.','/yuklar?new=1','Yuk shaklini ochish'],
  ['Qaytish safarini kiriting','Samarqanddan Toshkentga bugungi safarni qo‘shing. Tentli fura, 8 500 kg bo‘sh sig‘im va 08:00–21:00 oralig‘ini kiriting.','/haydovchilar?new=1','Safar shaklini ochish'],
  ['Moslikni tekshiring','Haydovchi profilida tavsiyalarni oching. Moslik foizi yo‘nalish, sig‘im, vaqt va iqtisod bo‘yicha hisoblanadi.','/haydovchilar?driver=H1','Tavsiyalarni ochish'],
  ['Bir va ikki yukli safarni solishtiring','Aziz Karimov profilida Bitta yuk va Ikki yuk bo‘limlarini almashtiring. Jizzaxda yuk tushirish va keyingi yukni olish tartibini ko‘rsating. So‘ng so‘rov yarating.','/haydovchilar?driver=H1','Mos variantlarni solishtirish'],
  ['Buyurtmani qabul qiling','Yuk egasi rejimida so‘rov uchun taklif yuboring. Haydovchi rejimiga o‘ting, taklifni qabul qiling va yetkazish holatini yangilang.','/buyurtmalar','Buyurtmalarni ochish'],
  ['Komissiyani hisoblang','Kuniga 10 tashuv, 1 500 000 so‘m narx va 5% komissiyada oyiga 22 500 000 so‘m yalpi komissiya chiqadi. Xarajatni kiriting va sof foydani ko‘ring.','/intelligence','Hisoblagichni ochish'],
]
export function Demo() {
  const {data,update} = useStore()
  const [confirm,setConfirm] = useState(false)
  const [notice,setNotice] = useState('')
  const lastDriver = data.drivers.findLast(driver => !/^H\d+$/.test(driver.id))
  const outdated = data.drivers.some(d => d.id === 'H1' && d.departureDate !== localDay())
  return <Page title="Investor demosini ko‘rish" description="Mahalliy namunalar yordamida Truckora jarayonini olti qadamda ko‘rsating."
    action={<button className="button" onClick={() => setConfirm(true)}><RotateCcw size={17}/> Demo ma’lumotlarini tiklash</button>}>
    {notice && <p role="status" className="notice">{notice}</p>}
    {outdated && <p className="notice">Namuna safarlari boshqa kunga tegishli. Bugungi demo uchun ma’lumotlarni tiklang.</p>}
    <ol className="grid-two demo-steps">{steps.map(([title,copy,to,label],i) => <li className="surface feature" key={title}>
      <span className="feature-icon">{i+1}</span><h2>{title}</h2><p>{copy}</p><Link className="button" to={i === 2 && lastDriver ? '/haydovchilar?driver=' + lastDriver.id : to}>{label}</Link>
    </li>)}</ol>
    {confirm && <Dialog title="Demo ma’lumotlarini tiklash" onClose={() => setConfirm(false)}>
      <p>Brauzerdagi barcha yuklar, profillar va buyurtmalar namuna ma’lumotlari bilan almashtiriladi.</p>
      <div className="button-row space-top"><button className="button" onClick={() => setConfirm(false)}>Qaytish</button><button className="button danger" onClick={() => {
        update(() => demoData());setConfirm(false);setNotice('Demo ma’lumotlari tiklandi.')
      }}>Tiklash</button></div>
    </Dialog>}
  </Page>
}
