import { createServer } from './server/index.js';
import { spawn } from 'node:child_process';
const {server}=createServer();
server.listen(0,'127.0.0.1',()=>{
  const url='http://127.0.0.1:'+server.address().port+'/?preview=real';
  console.log(url+'  ·  Ctrl+C เพื่อปิด');
  if(process.platform==='darwin') spawn('open',['-a','Google Chrome',url]);
});
