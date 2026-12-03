import { randomBytes } from 'node:crypto'
import uz from './marketing/uz.js'
import en from './marketing/en.js'
import ru from './marketing/ru.js'

const copies = {uz, en, ru}
const keys = Object.keys(uz.pages)
const pathFor = (lang, key) => '/public/' + (lang === 'uz' ? '' : lang + '/') + (key === 'home' ? '' : key)
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]))
const schemaData = value => JSON.stringify(value).replace(/</g, '\\u003c')

function configuredOrigin() {
  const value = process.env.PUBLIC_ORIGIN?.trim()
  if (!value) return null
  const url = new URL(value)
  const loopback = ['localhost','127.0.0.1','[::1]'].includes(url.hostname)
  if ((url.protocol !== 'https:' && !(loopback && url.protocol === 'http:')) || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw Error('PUBLIC_ORIGIN must be an HTTPS origin, or an HTTP loopback origin for testing.')
  }
  return url.origin
}

function navigation(copy, key, origin) {
  const link = k => '<a href="' + pathFor(copy.lang,k) + '"' + (k === key ? ' aria-current="page"' : '') + '>' + escape(copy.pages[k][0]) + '</a>'
  const localeLinks = Object.keys(copies).map(lang => '<a href="' + pathFor(lang,key) + '" hreflang="' + lang + '" lang="' + lang + '"' + (lang === copy.lang ? ' aria-current="true"' : '') + '>' + lang.toUpperCase() + '</a>').join('')
  return {
    head:'<header class="mast"><div class="frame mast-row"><a class="brand" href="' + pathFor(copy.lang,'home') + '"><img src="/favicon.svg" width="32" height="32" alt="">TRUCKORA<span>.</span></a><nav class="top-links" aria-label="' + escape(copy.nav) + '">' + ['how-it-works','drivers','business','pricing'].map(link).join('') + '</nav><div class="languages" aria-label="' + escape(copy.langLabel) + '">' + localeLinks + '</div><a class="enter" href="/">' + escape(copy.signIn) + ' <span aria-hidden="true">↗</span></a></div></header>',
    foot:'<footer><div class="frame foot-grid"><div><a class="brand" href="' + pathFor(copy.lang,'home') + '">TRUCKORA<span>.</span></a><p>' + escape(copy.brand) + ' · ' + escape(copy.market) + '</p></div>' + [
      [copy.solutions,['drivers','owners','business','services']], [copy.learn,['about','how-it-works','pricing','faq']], [copy.conditions,['contact','privacy','terms']]
    ].map(([title,links]) => '<div><h2>' + escape(title) + '</h2>' + links.map(link).join('') + '</div>').join('') + '</div></footer>',
    alternates:Object.keys(copies).map(lang => '<link rel="alternate" hreflang="' + lang + '" href="' + escape(origin + pathFor(lang,key)) + '">').join('') + '<link rel="alternate" hreflang="x-default" href="' + escape(origin + pathFor('uz',key)) + '">'
  }
}

function render(copy,key,origin,indexable,nonce) {
  const [label, heading, intro, items] = copy.pages[key]
  const home = key === 'home'
  const title = (home ? copy.brand : label) + ' · TRUCKORA'
  const url = origin + pathFor(copy.lang,key)
  const nav = navigation(copy,key,origin)
  const metadata = {'@context':'https://schema.org','@type':key === 'faq' ? 'FAQPage' : 'WebPage',name:heading,description:intro,url,inLanguage:copy.lang,isPartOf:{'@type':'WebSite',name:'TRUCKORA',url:origin + pathFor(copy.lang,'home')}}
  if (key === 'faq') metadata.mainEntity = items.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))
  const textSections = items.map(([title,detail])=>'<article><h2>' + escape(title) + '</h2><p>' + escape(detail) + '</p></article>').join('')
  const verification = process.env.GOOGLE_SITE_VERIFICATION
  const email = process.env.PUBLIC_CONTACT_EMAIL?.trim()
  const emailLink = key === 'contact' && /^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email || '') ? '<a class="alt" href="mailto:'+escape(email)+'">'+escape(email)+'</a>' : ''
  const callToAction = '<div class="actions"><a class="primary" href="' + (key === 'contact' ? '/#/profil' : '/') + '">' + escape(key === 'contact' ? copy.support : copy.signIn) + ' <span aria-hidden="true">↗</span></a>' + (home ? '<a class="alt" href="' + pathFor(copy.lang,'how-it-works') + '">' + escape(copy.pages['how-it-works'][0]) + ' <span aria-hidden="true">↓</span></a>' : emailLink) + '</div>'
  const media = '<div class="film" aria-hidden="true"><img src="/highway.jpg" alt="" fetchpriority="high"><video muted loop playsinline preload="none" poster="/highway.jpg"><source src="/truckora-highway.mp4" type="video/mp4"></video></div>'
  const roleCards = ['drivers','owners','business'].map(k=>'<a class="role" href="' + pathFor(copy.lang,k) + '"><h3>' + escape(copy.pages[k][0]) + '</h3><p>' + escape(copy.pages[k][2]) + '</p><span aria-hidden="true">↗</span></a>').join('')
  return '<!doctype html><html lang="'+copy.lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(title)+'</title><meta name="description" content="'+escape(intro)+'"><meta name="robots" content="'+(indexable?'index,follow':'noindex,follow')+'"><link rel="canonical" href="'+escape(url)+'">'+nav.alternates+
    '<meta property="og:type" content="website"><meta property="og:site_name" content="TRUCKORA"><meta property="og:locale" content="'+copy.socialLocale+'"><meta property="og:title" content="'+escape(title)+'"><meta property="og:description" content="'+escape(intro)+'"><meta property="og:url" content="'+escape(url)+'"><meta property="og:image" content="'+escape(origin)+'/highway.jpg"><meta property="og:image:alt" content="'+escape(copy.videoAlt)+'"><meta name="twitter:card" content="summary_large_image">'+
    (verification ? '<meta name="google-site-verification" content="'+escape(verification)+'">' : '')+
    '<meta name="theme-color" content="#0b1511"><link rel="icon" href="/favicon.svg"><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/marketing/icon-192.png"><link rel="stylesheet" href="/marketing/site.css"><link rel="stylesheet" href="/marketing/system.css"><script type="application/ld+json" nonce="'+nonce+'">'+schemaData(metadata)+'</script><script defer src="/marketing/site.js"></script><script defer src="/marketing/system.js"></script></head><body><a class="skip" href="#content">'+escape(copy.skip)+'</a>'+nav.head+
    '<main id="content"><section class="'+(home?'hero':'intro')+'">'+(home?media:'')+'<div class="frame"><div class="lead"><p class="kicker">'+escape(home ? copy.market+' / '+copy.brand : label)+'</p><h1>'+escape(heading)+'</h1><p class="intro-copy">'+escape(intro)+'</p>'+callToAction+'</div></div>'+
    (home?'<button hidden type="button" class="video-control" data-play="'+escape(copy.watch)+'" data-pause="'+escape(copy.pause)+'">'+escape(copy.watch)+'</button>':'')+'</section><div class="frame body-grid">'+textSections+'</div>'+
    (home ? '<section class="role-section"><div class="frame"><h2>'+escape(copy.roles)+'</h2><div class="roles">'+roleCards+'</div></div></section>' : '')+'</main>'+nav.foot+'</body></html>'
}

export function marketing(app) {
  const deployment = configuredOrigin()
  const fallback = 'http://127.0.0.1:' + (Number(process.env.FRONTEND_PORT) || Number(process.env.PORT) || 5173)
  const origin = deployment || fallback
  app.get('/robots.txt',(_req,res)=>res.type('text/plain').send('User-agent: *\nDisallow: /\nAllow: /public/\nAllow: /marketing/\nAllow: /highway.jpg\nAllow: /favicon.svg\nSitemap: '+origin+'/sitemap.xml\n'))
  app.get('/sitemap.xml',(_req,res)=>{
    const entries = Object.keys(copies).flatMap(lang=>keys.map(key=>'<url><loc>'+escape(origin+pathFor(lang,key))+'</loc>'+Object.keys(copies).map(l=>'<xhtml:link rel="alternate" hreflang="'+l+'" href="'+escape(origin+pathFor(l,key))+'"/>').join('')+'</url>')).join('')
    res.type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'+entries+'</urlset>')
  })
  app.use('/public',(req,res)=>{
    if (!['HEAD','GET'].includes(req.method)) return res.set('Allow','GET, HEAD').sendStatus(405)
    const parts = req.path.split('/').filter(Boolean)
    const lang = Object.hasOwn(copies,parts[0]) ? parts.shift() : 'uz'
    const key = parts.shift() || 'home'
    if (parts.length || !keys.includes(key)) return res.set('X-Robots-Tag','noindex').sendStatus(404)
    const canonical = pathFor(lang,key)
    if (req.originalUrl.split('?')[0] !== canonical) return res.redirect(308,canonical)
    const nonce = randomBytes(16).toString('base64')
    res.set({'Content-Security-Policy':"default-src 'self'; script-src 'self' 'nonce-"+nonce+"'; img-src 'self'; style-src 'self'; media-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",'Cache-Control':'no-cache'}).type('html').send(render(copies[lang],key,origin,!!deployment,nonce))
  })
  app.use((req,res,next)=>{
    if (req.path === '/' || req.path === '/index.html' || req.path.startsWith('/api/')) res.set('X-Robots-Tag','noindex, nofollow')
    next()
  })
}
