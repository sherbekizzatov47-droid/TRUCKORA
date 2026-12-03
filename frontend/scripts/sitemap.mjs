import { writeFileSync } from 'node:fs'
const url=new URL(process.argv[2])
if(url.protocol!=='https:')throw Error('HTTPS URL required')
const xml=url.href.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
writeFileSync(new URL('../public/sitemap.xml',import.meta.url),`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${xml}</loc></url></urlset>\n`)
