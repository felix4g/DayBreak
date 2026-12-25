import {build} from 'esbuild';
import {readFileSync,writeFileSync,copyFileSync,mkdirSync} from 'node:fs';
const dest = 'build/Daybreak.app/Contents';
const assets = dest + '/Resources/';
mkdirSync(assets,{recursive:true});
const ui = path => readFileSync('ui/'+path,'utf8');
const embed = (path,type) => 'data:'+type+';base64,'+readFileSync('ui/'+path).toString('base64');
const safe = js => js.replace(/<\/script/gi,'<\\/script');
const js = await build({entryPoints:['ui/desktop.js'],bundle:true,format:'iife',target:'safari16',minify:true,legalComments:'none',write:false});
let css = ui('styles.css');
for(const f of ['dm-sans.woff2','space-grotesk.woff2']) css=css.replaceAll('./'+f,embed(f,'font/woff2'));
const policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; object-src 'none'; form-action 'none'";
const html = ui('index.html')
  .replace('<link rel="stylesheet" href="./styles.css" />',()=>'<meta http-equiv="Content-Security-Policy" content="'+policy+'"><style>'+css+'</style>')
  .replace(/"(?:\.\/)?mark\.svg"/g,()=>'"'+embed('mark.svg','image/svg+xml')+'"')
  .replace('<script src="./icons.js"></script>',()=>'<script>'+safe(ui('icons.js').split('//# sourceMappingURL')[0])+'\n</script>')
  .replace('<script type="module" src="app.js"></script>',()=>'<script>'+safe(js.outputFiles[0].text)+'</script>');
if(html.split('</script>').length!==3 || /<script src=|Daybreak\.command|\/desk\/session/.test(html)) throw Error('Incomplete bundle');
writeFileSync(assets+'Office.html',html);
copyFileSync('ui/credits.txt',assets+'Acknowledgments.txt');
copyFileSync('macos/Daybreak.icns',assets+'Daybreak.icns');
copyFileSync('macos/Info.plist',dest+'/Info.plist');
writeFileSync(dest+'/PkgInfo','APPL????');
// Native sign-in is an explicit first-run action. These files receive no
// arguments or user text. The normal app never needs to launch Terminal.
import {chmodSync} from 'node:fs';
for(const [name,cmd] of [['Claude','claude auth login'],['Codex','codex login']]){
 const path=assets+name+' Login.command';
 writeFileSync(path, '#!/bin/zsh -f\nunset OPENAI_API_KEY ANTHROPIC_API_KEY XAI_API_KEY MODEL_API_KEY CLAUDECODE ANTHROPIC_AUTH_TOKEN OPENAI_BASE_URL ANTHROPIC_BASE_URL CODEX_API_KEY\npath=("$HOME/.local/bin" "$HOME/.volta/bin" "$HOME/.npm-global/bin" "$HOME/.bun/bin" "$HOME/.asdf/shims" /opt/homebrew/bin /usr/local/bin "$HOME"/.nvm/versions/node/v*/bin(NOn) $path)\n'+cmd+' && echo "Return to Daybreak and click Check connections."\n');
 chmodSync(path,0o755);
}
