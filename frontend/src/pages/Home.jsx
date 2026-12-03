import { TruckScene } from '../components/TruckScene'
import { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, useScroll, useTransform, useReducedMotion } from 'motion/react'
import { ArrowDown, Box, CirclePlay, Globe2, MapPinned, PackagePlus, Route, ShieldCheck, Truck } from 'lucide-react'

const steps = [
  [PackagePlus,'Yukni joylashtiring','Qayerdan olib ketish, qayerga yetkazish va yuk og‘irligini kiriting.'],
  [Route,'Mos safarni toping','Tizim sig‘im, vaqt va yo‘ldan chetlanishni hisoblab, mos variantlarni ko‘rsatadi.'],
  [ShieldCheck,'Buyurtmani tasdiqlang','Taklif yuboring, javob oling va yetkazish holatini kuzating.'],
]
function Calculator(){const [km,setKm]=useState(300),[rate,setRate]=useState(4500);return <div className="surface calculator"><label>Masofa (km)<input type="number" min="0" value={km} onChange={e=>setKm(e.target.value)}/></label><label>Taxminiy tarif (so‘m/km)<input type="number" min="0" value={rate} onChange={e=>setRate(e.target.value)}/></label><output>{(Math.max(0,Number(km))*Math.max(0,Number(rate))).toLocaleString('uz-UZ')} so‘m</output><p>Bu foydalanuvchi kiritgan tarif asosidagi hisob. Yakuniy narx kelishuvga bog‘liq.</p></div>}
export function Home() {
  const heroRef=useRef(null); const reduced=useReducedMotion(); const {scrollYProgress}=useScroll({target:heroRef,offset:["start start","end start"]}); const y=useTransform(scrollYProgress,[0,1],[0,35]);
  return <main id="main">
    <section ref={heroRef} className="cinematic-hero"><TruckScene/><div className="shell cinematic-copy"><div className="eyebrow">TRUCKORA / THE FUTURE OF LOGISTICS</div><h1 aria-label="Har bir kilometr — yangi daromad.">{['Har','bir','kilometr','—','yangi','daromad.'].map((word,i)=><motion.span aria-hidden="true" key={i} initial={reduced?false:{opacity:0,y:30}} animate={{opacity:1,y:0}} transition={{delay:reduced?0:.2+i*.16,duration:.55}}>{word} </motion.span>)}</h1><motion.p initial={reduced?false:{opacity:0}} animate={{opacity:1}} transition={{delay:reduced?0:1.1}}>Bo‘sh qaytmang. Aqlli logistika bilan oldinga harakatlaning.</motion.p><div className="button-row"><Link className="button primary" to="/yuklar">Yuk joylashtirish</Link><Link className="button" to="/haydovchilar">Yuk topish</Link></div></div><span className="scene-label">O‘ZBEKISTON · LOGISTIKA</span></section>
    <div className="corporate-band"><div className="shell"><span><Truck size={20}/> Qaytish safarlari</span><span><Route size={20}/> Aqlli moslashtirish</span><span><ShieldCheck size={20}/> Buyurtma nazorati</span></div></div><section id="qanday" className="shell marketing">
      <p className="section-kicker">QANDAY ISHLAYDI</p><h2>Yukdan yetkazishgacha.</h2>
      <div className="grid-three">{steps.map(([Icon,title,copy]) => <motion.article className="surface feature" key={title} initial={{opacity:0,y:24}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.15}} transition={{duration:.45}}><span className="feature-icon"><Icon size={21}/></span><h3>{title}</h3><p>{copy}</p></motion.article>)}</div>
    </section>
    <section className="shell marketing marketing-compact">
      <div className="grid-two">
        <article className="surface feature"><span className="feature-icon"><Truck size={21}/></span><h3>Haydovchilar uchun</h3><p>Bo‘sh kuzovga yo‘lingizdagi yukni oling. Takliflarda tushum, og‘irlik va qo‘shimcha masofani solishtiring.</p><Link className="button" to="/haydovchilar">Qaytish safarini kiriting</Link></article>
        <article className="surface feature"><span className="feature-icon"><Box size={21}/></span><h3>Yuk egalari uchun</h3><p>Yo‘nalishingizga mos transportni toping. Narx va yetkazish muddatini o‘zingiz belgilang.</p><Link className="button" to="/yuklar">Yuklar bozoriga o‘tish</Link></article>
      </div>
    </section>
    <section className="shell marketing marketing-compact">
      <div className="grid-two">
        <article className="surface feature"><span className="feature-icon"><MapPinned size={21}/></span><h3>Bir yo‘lda bir nechta yuk</h3><p>Samarqanddan Jizzaxga yuk qoldirib, Jizzaxdan Toshkentga ikkinchi yukni olish mumkin. Tizim har bir bekatda sig‘im va muddatni tekshiradi.</p><Link className="button" to="/xarita">Xaritani ochish</Link></article>
        <article className="surface feature"><span className="feature-icon"><Route size={21}/></span><h3>Komissiya modeli</h3><p>Hisoblagich yakunlangan tashuvlar qiymatidan komissiya tushumini va operatsion xarajatlardan keyingi foydani chiqaradi.</p><Link className="button" to="/intelligence">Hisoblagichni ochish</Link></article>
      </div>
    </section>
    <section className="shell marketing"><p className="section-kicker">YO‘NALISHLAR</p><h2>O‘zbekiston bo‘ylab yuk tashish</h2><Link className="button" to="/xarita">Xaritani ochish</Link></section>
    <section className="shell marketing"><p className="section-kicker">SMART PRICE</p><h2>Safar qiymatini hisoblang</h2><Calculator/></section>
    <section className="shell marketing faq"><p className="section-kicker">SAVOLLAR</p><h2>Ko‘p so‘raladigan savollar</h2><details><summary>Truckora qanday ishlaydi?</summary><p>Yuk egasi yuk joylashtiradi, haydovchi esa mos safarni tanlaydi.</p></details><details><summary>Narx qanday belgilanadi?</summary><p>Masofa, yuk hajmi va haydovchi bilan kelishuvga bog‘liq.</p></details><details><summary>Buyurtmalar qayerda saqlanadi?</summary><p>Buyurtmalar va tashuv voqealari serverdagi SQLite bazasida saqlanadi.</p></details></section>
    <section className="shell final-cta"><h2>Keyingi safarni rejalashtiring.</h2><Link className="button primary" to="/yuklar"><PackagePlus size={18}/> Yuk joylashtirish</Link></section>
  </main>
}
