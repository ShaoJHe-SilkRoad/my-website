/* Locked drug cards (/drug-cards/all/). This repository is public, so only encrypted data belongs in it.
   node scripts/build-locked-cards.cjs keys             new key pair; prints the long key ONCE. Every device must enter it again.
   node scripts/build-locked-cards.cjs build <folder>   encrypt drugs.js and ysite.js from a folder OUTSIDE this repository, with this
                                                        repository's own app.css, search.js and app.js. Run it again after changing any of those.
   Updating the cards needs only the public half in key.json, so the long key is never needed here. Never commit the long key or the source folder. */
const c=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..'),dir=root+'/drug-cards/all',b64=b=>Buffer.from(b).toString('base64'),ITER=600000;
const seal=(key,data)=>{const iv=c.randomBytes(12),x=c.createCipheriv('aes-256-gcm',key,iv);return{iv:b64(iv),data:b64(Buffer.concat([x.update(data),x.final(),x.getAuthTag()]))}};
const[,,cmd,src]=process.argv;
if(cmd==='keys'){
  const A='0123456789abcdefghjkmnpqrstvwxyz',raw=Array.from({length:20},()=>A[c.randomInt(32)]).join(''),salt=c.randomBytes(16);
  const{publicKey,privateKey}=c.generateKeyPairSync('rsa',{modulusLength:3072});
  const k=c.pbkdf2Sync(raw,salt,ITER,32,'sha256');
  fs.writeFileSync(dir+'/key.json',JSON.stringify({v:1,iter:ITER,salt:b64(salt),pub:b64(publicKey.export({type:'spki',format:'der'})),priv:seal(k,privateKey.export({type:'pkcs8',format:'der'}))})+'\n');
  console.log(raw.match(/.{4}/g).join('-'));
}else if(cmd==='build'&&src){
  const from=path.resolve(src);if((from+path.sep).startsWith(root+path.sep))throw Error('Keep the readable cards outside this repository.');
  const pub=f=>fs.readFileSync(root+'/drug-cards/'+f,'utf8'),own=f=>fs.readFileSync(from+'/'+f,'utf8');let h=pub('index.html'); /* the public page's own shell, with the private facts */
  const put=(a,b)=>{const n=h.split(a).length-1;if(n!==1)throw Error('expected once: '+a);h=h.replace(a,()=>b)},tag=f=>(h.match(new RegExp('<(?:script src|link rel="stylesheet" href)="'+f.replace('.','\\.')+'[^>]*>(?:</script>)?'))||[])[0]||f;
  const js=t=>{if(/<\/script/i.test(t))throw Error('script end tag in a script');return'<script>'+t+'</script>'};
  put(tag('app.css'),'<style>'+pub('app.css').replace('url(geist','url(/drug-cards/geist')+'</style>');
  put(tag('drugs.js'),js(own('drugs.js')));put(tag('search.js'),js(pub('search.js'))+js(own('ysite.js')));put(tag('app.js'),js(pub('app.js')));
  put('<title>ICU drug cards | Shaoting He</title>','<title>Drug Cards</title>');h=h.replace(/<meta name="description"[^>]*>\n<link rel="canonical"[^>]*>\n/,'');
  put('<a href="/drug-cards/all/" aria-label="Full set, locked">🔒</a>','<button type="button" data-tab="ysite">Y-site</button>');
  /* lock again after 15 minutes in the background */
  put('</body>','<script>{let t=0;document.addEventListener("visibilitychange",()=>{if(document.hidden)t=Date.now();else if(t&&Date.now()-t>9e5)location.reload()})}</script></body>');
  let z=zlib.gzipSync(Buffer.from(h),{level:9});const len=Buffer.alloc(4);len.writeUInt32BE(z.length);z=Buffer.concat([len,z]);z=Buffer.concat([z,Buffer.alloc(65536-z.length%65536)]); /* padded so the size says little */
  const key=c.randomBytes(32),pk=c.createPublicKey({key:Buffer.from(JSON.parse(fs.readFileSync(dir+'/key.json')).pub,'base64'),type:'spki',format:'der'});
  fs.writeFileSync(dir+'/cards.json',JSON.stringify({v:1,key:b64(c.publicEncrypt({key:pk,padding:c.constants.RSA_PKCS1_OAEP_PADDING,oaepHash:'sha256'},key)),...seal(key,z)})+'\n');
  console.log('encrypted',fs.statSync(dir+'/cards.json').size,'bytes');
}else{console.error('usage: keys | build <folder>');process.exit(1)}
