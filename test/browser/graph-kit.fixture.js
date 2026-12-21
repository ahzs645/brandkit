import { browserRecipeDocx } from '../../src/recipes/browser.js'
import { loadBrandFonts } from '../../src/fonts/provider.js'

export async function draw({brand,files}) {
  const fonts = await loadBrandFonts(brand, async name => Uint8Array.from(atob(files[name]), x => x.charCodeAt(0)).buffer)
  const job = {schema:'brandkit/recipe/1', components:[], recipe:{kind:'recipe',id:'example',name:'Example',
    sections:[{parts:[{use:'figure',with:{image:{chart:'{{ plot }}',pixelWidth:640},width:320,height:130}}]}]},
    data:{plot:{kind:'xy',version:1,options:{view:'bar',categories:['Planning','Delivery'],yFormat:'percent',
      width:640,height:260,yMin:0,yMax:100,dataLabels:true,legend:'none'},series:[{name:'Time',points:[[0,40],[1,60]]}]}}}
  const bytes = await browserRecipeDocx({brand,fonts},job)
  let binary = ''
  for (let i=0; i<bytes.length; i+=16384) binary += String.fromCharCode(...bytes.slice(i,i+16384))
  return btoa(binary)
}
