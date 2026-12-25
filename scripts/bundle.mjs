import {build} from 'esbuild';
import {readFileSync,writeFileSync,copyFileSync,mkdirSync} from 'node:fs';
const dest = 'build/Daybreak.app/Contents';
const assets = dest + '/Resources/';
mkdirSync(assets,{recursive:true});
const ui = path => readFileSync('ui/'+path,'utf8');
const embed = (path,type) => 'data:'+type+';base64,'+readFileSync('ui/'+path).toString('base64');
const safe = js => js.replace(/<\/script/gi,'<\\/script');
const js = await build({entryPoints:['ui/desktop.js'],bundle:true,format:'iife',target:'safari16',minify:true,legalComments:'none',loader:{'.vrm':'binary'},write:false});
let css = ui('styles.css');
for(const f of ['dm-sans.woff2','space-grotesk.woff2']) css=css.replaceAll('./'+f,embed(f,'font/woff2'));
for(const n of [0,1,2,3]) css=css.replace('./cast/'+n+'.webp',embed('cast/'+n+'.webp','image/webp'));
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
// Setup runs in Terminal so the owner sees each official installer and signs in
// with the provider directly. These files receive no arguments or user text.
import {chmodSync,rmSync} from 'node:fs';
const tools={
 'Claude Code':['claude','curl -fsSL https://claude.ai/install.sh | bash','claude auth status','claude auth login'],
 'Codex':['codex','curl -fsSL https://chatgpt.com/codex/install.sh | sh','codex login status','codex login'],
 'Grok Build':['grok','curl -fsSL https://x.ai/cli/install.sh | bash','[[ -s ${GROK_HOME:-$HOME/.grok}/auth.json ]]','grok login'],
 'Muse Code':['muse','curl -fsSL https://dev.meta.ai/install.sh | bash','muse usage','muse login'],
};
const setup=names=>`#!/bin/zsh -f
unset OPENAI_API_KEY ANTHROPIC_API_KEY XAI_API_KEY MODEL_API_KEY META_API_KEY GROK_DEPLOYMENT_KEY CLAUDECODE ANTHROPIC_AUTH_TOKEN OPENAI_BASE_URL ANTHROPIC_BASE_URL CODEX_API_KEY
find_tools(){ path=("$HOME/.local/bin" "$HOME/.volta/bin" "$HOME/.npm-global/bin" "$HOME/.bun/bin" "$HOME/.asdf/shims" "$HOME/.grok/bin" /opt/homebrew/bin /usr/local/bin "$HOME"/.nvm/versions/node/v*/bin(NOn) $start /Applications/Codex.app/Contents/Resources /Applications/ChatGPT.app/Contents/Resources); rehash }
start=($path); done_list=(); todo=()
connect(){
  echo; echo "== $1"
  find_tools
  if ! command -v "$2" >/dev/null; then
    echo "Not installed. The official installer is:"; echo "  $3"
    if ! read -q "?Install it now? (y/n) "; then echo; todo+=("$1"); return; fi
    echo; eval "$3"; find_tools
    if ! command -v "$2" >/dev/null; then echo "$1 did not install. Read the message above."; todo+=("$1"); return; fi
  fi
  if eval "$4" >/dev/null 2>&1; then
    \${single} && { echo "$1 is already signed in."; read -q "?Sign in again? (y/n) " && { echo; eval "$5"; }; echo; }
  else echo "Sign in with your own account. Your browser may open."; eval "$5"; fi
  if eval "$4" >/dev/null 2>&1; then echo "$1 is signed in."; done_list+=("$1"); else echo "$1 is not signed in yet."; todo+=("$1"); fi
}
single=${names.length===1}
echo "Daybreak setup. Sign-ins stay with each provider's tool on this Mac."
${names.map(n=>"connect "+[n,...tools[n]].map(v=>"'"+v+"'").join(' ')).join('\n')}
echo; echo "Ready: \${(j:, :)done_list:-none}"
(( \${#todo} )) && echo "Still to do: \${(j:, :)todo}"
echo "Go back to Daybreak. It updates by itself."
`;
for(const old of ['Claude','Codex'])rmSync(assets+old+' Login.command',{force:true});
const helpers=Object.fromEntries(Object.keys(tools).map(n=>[n,[n]]));
// Muse Code needs its own paid plan, so the default helper skips it.
helpers.Everyone=['Claude Code','Codex','Grok Build'];
// Opt-in only, when the user explicitly chooses the paid Muse Code route.
helpers.Four=[...helpers.Everyone,'Muse Code'];
for(const [name,names] of Object.entries(helpers)){
 const path=assets+'Connect '+name+'.command';
 writeFileSync(path,setup(names));chmodSync(path,0o755);
}
