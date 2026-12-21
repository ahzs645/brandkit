import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { unzipSync, strFromU8 } from 'fflate'
import { loadBrandFontsFromDisk } from '../src/fonts/node.js'
import { reportDocument } from '../src/recipes/report.js'
import { renderReport } from '../src/recipes/report-node.js'

const folder = new URL('../brands/northwind/',import.meta.url)
const brand = JSON.parse(await readFile(new URL('brand.json',folder),'utf8'))
const ctx = {brand, fonts:await loadBrandFontsFromDisk(brand,fileURLToPath(folder))}
const masters = {body:{page:{paper:'letter'}}, appendix:{page:{paper:'tabloid',orientation:'landscape'}}}
const source = pages => ({masters, parts:[
  {master:'body',body:[{type:'paragraph',content:[{type:'text',text:'Appendix '+(pages.data ?? '–'),link:'#data'}]}]},
  {master:'appendix',body:[{type:'heading',level:1,content:'Delivery data',bookmark:'data'},
    {type:'table',rows:[{role:'header',cells:['Task','Hours']},{cells:['Planning','12']}]}]}
]})

test('report keeps page formats, measured links, native tables and source content', async () => {
  const result = await renderReport(ctx,source,{indexPages:text=>({data:text.findIndex(s=>s.includes('Delivery data'))+1})})
  assert.deepEqual(result.pages,{data:2})
  assert.equal(result.pageCount,2)
  const xml = strFromU8(unzipSync(result.docx)['word/document.xml'])
  assert.match(xml, /Appendix 2/)
  assert.match(xml, /w:anchor="data"/)
  assert.match(xml, /<w:tblHeader/)
  assert.match(xml, /w:orient="landscape"/)
  assert.match(result.html,/Planning/)
  assert.equal(Buffer.from(result.pdf).subarray(0,4).toString(),'%PDF')
})

test('reports reject broken bookmarks, unresolved text and duplicate destinations', () => {
  const spec = source({})
  spec.parts[1].body[0].bookmark = 'moved'
  assert.throws(()=>reportDocument(ctx,spec),/Unknown report link/)
  spec.parts[1].body[0].bookmark = 'data'
  spec.parts[0].body[0].bookmark = 'data'
  assert.throws(()=>reportDocument(ctx,spec),/Duplicate report bookmark/)
  spec.parts[0].body[0] = {type:'paragraph',content:'{{ draft }}'}
  assert.throws(()=>reportDocument(ctx,spec),/Unresolved report placeholder/)
})
