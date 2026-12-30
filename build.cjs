const fs=require('node:fs')
const deps='node_modules/'
const modules=require('node:path').resolve(deps)
const esbuild=require(modules+'/esbuild')
const app=esbuild.buildSync({nodePaths:[modules],entryPoints:['app.js'],outfile:'viewer/map.js',bundle:true,format:'iife',minify:true,metafile:true,legalComments:'eof'})
fs.copyFileSync(deps+'@fontsource-variable/inter/files/inter-latin-wght-normal.woff2','viewer/inter.woff2')
fs.copyFileSync(deps+'@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2','viewer/plex.woff2')
const packages=new Set(['@fontsource-variable/inter','@fontsource/ibm-plex-mono'])
for(const f of Object.keys(app.metafile.inputs))if(f.includes('node_modules/'))packages.add(f.split('node_modules/').pop().split('/')[0])
let lines=[]
for(const p of packages){
 const dir=deps+p
 const name=fs.readdirSync(dir).find(s=>/^licen[cs]e(\.md|\.txt)?$/i.test(s))
 if(name)lines.push(p+'\n'+fs.readFileSync(dir+'/'+name,'utf8'))
 else console.log('Missing license',p)
}
fs.writeFileSync('viewer/licenses.txt',lines.join('\n\n'))
