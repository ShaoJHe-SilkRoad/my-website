// Run after editing any file in drug-cards/: sets each ?v= in drug-cards/index.html to the file's own hash,
// so phones that keep a saved copy always pick up a changed card. --check only reports.
const fs=require('fs'),dir=require('path').resolve(__dirname,'..')+'/drug-cards/';
const was=fs.readFileSync(dir+'index.html','utf8');
const now=was.replace(/([\w.]+)\?v=\w+/g,(m,f)=>f+'?v='+require('crypto').createHash('sha256').update(fs.readFileSync(dir+f)).digest('hex').slice(0,10));
if(process.argv[2]==='--check'){if(now!==was){console.error('Out of date: run node scripts/stamp-drug-cards.cjs');process.exit(1)}console.log('PASS: every ?v= matches its file.')}
else{fs.writeFileSync(dir+'index.html',now);console.log(now===was?'already current':'stamped')}
