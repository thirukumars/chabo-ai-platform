const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const knowledge = require('./knowledge.json');
const { answer } = require('./retrieval.cjs');
const assets = {'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8']};
function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));}
function createServer(){return http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  res.setHeader('Cache-Control','no-store');
  const url = new URL(req.url,'http://localhost');
  if(req.method==='GET' && Object.hasOwn(assets,url.pathname)){const [file,type]=assets[url.pathname];res.writeHead(200,{'Content-Type':type});return res.end(fs.readFileSync(path.join(__dirname,'public',file)));}
  if(req.method==='GET' && url.pathname==='/api/workspaces')return json(res,200,Object.keys(knowledge));
  if(req.method==='POST' && url.pathname==='/api/chat'){
    try{let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>8192){json(res,413,{error:'Request too large'});return;}}
      const {workspace,question}=JSON.parse(body);
      if(typeof workspace!=='string'||!Object.hasOwn(knowledge,workspace)||typeof question!=='string'||!question.trim()||question.length>500)return json(res,400,{error:'Choose a workspace and enter a question (1–500 characters).'});
      return json(res,200,answer(knowledge[workspace],question));
    }catch{return json(res,400,{error:'Invalid request'});}
  }
  return json(res,404,{error:'Not found'});
});}
if(require.main===module)createServer().listen(3000,'127.0.0.1',()=>console.log('Chabo demo: http://127.0.0.1:3000'));
module.exports={createServer};
