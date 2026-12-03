import {strToU8,zipSync} from 'fflate'

const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const pkg='http://schemas.openxmlformats.org/package/2006/relationships'
const doc='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const escapeText=v=>Array.from(String(v??'')).filter(c=>c>=' '||['\t','\n','\r'].includes(c)).join('').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')

// The report tables have at most six columns. Inline strings preserve Unicode and
// prevent names or cargo descriptions from being interpreted as formula cells.
export function spreadsheet(rows){
  const data=rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((v,j)=>{
    const id=String.fromCharCode(65+j)+(i+1)
    return typeof v==='number'?'<c r="'+id+'"><v>'+v+'</v></c>':'<c r="'+id+'" t="inlineStr"><is><t xml:space="preserve">'+escapeText(v)+'</t></is></c>'
  }).join('')+'</row>').join('')
  const files={
    '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels':'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+doc+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+doc+'"><sheets><sheet name="TRUCKORA" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+doc+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+ns+'"><sheetData>'+data+'</sheetData></worksheet>',
  }
  return Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([k,v])=>[k,strToU8(v)]))))
}
