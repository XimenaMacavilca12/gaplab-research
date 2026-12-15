import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {replaySessions,historyBars,revealBars} from '../dist/practice-data.mjs';
const assets={}, prices={};
for(const file of fs.readdirSync('dist',{recursive:true})){
 if(!/^[a-z0-9-]+(?:\/[a-z0-9-]+)?\.(?:html|css|mjs|csv|json)$/i.test(file)||file.startsWith('server/'))continue;
 assets['/'+file]=gzipSync(fs.readFileSync('dist/'+file)).toString('base64');
}
if(fs.existsSync('hosted')) for(const f of ['index.html','app.mjs','style.css'])assets['/'+f]=gzipSync(fs.readFileSync('hosted/'+f)).toString('base64');
for(const bars of replaySessions(fs.readFileSync('dist/time-study/mnq.csv','utf8'))){
 for(let i=historyBars-1;i<bars.length-revealBars;i++)prices[bars[i].t]=[bars[i].c,bars[i+revealBars].c];
}
if(!Object.keys(prices).length||!assets['/index.html'])throw Error('Missing replay data');
fs.mkdirSync('dist/server',{recursive:true});
fs.mkdirSync('dist/.openai',{recursive:true});
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
fs.writeFileSync('dist/server/index.js',fs.readFileSync('worker/server.mjs','utf8')+'\nconst assets='+JSON.stringify(assets)+';\nconst prices='+JSON.stringify(prices)+';');
