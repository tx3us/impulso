(() => {
'use strict';
const format='impulso-encrypted-backup',iterations=600000,maxPlain=5*1024*1024,maxFile=7*1024*1024;
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const header=enc.encode(format+'|1|PBKDF2-SHA256|600000|AES-256-GCM');
const available=()=>Boolean(window.crypto?.subtle&&window.crypto?.getRandomValues);
function requireCrypto(){if(!available())throw Error('Criptografia indisponível neste navegador. Use um ambiente seguro atualizado.');}
function base64(bytes){let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(s);}
function bytes(s,max){if(typeof s!=='string'||s.length>Math.ceil(max/3)*4||s.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(s))throw Error('Arquivo criptografado inválido.');const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));if(b.length>max||base64(b)!==s)throw Error('Arquivo criptografado inválido.');return b;}
function passwordOK(p){return typeof p==='string'&&p.length>=12&&p.length<=256;}
async function derive(password,salt,usage){
 requireCrypto();
 if(typeof password!=='string'||!password.length||password.length>256)throw Error('Informe a senha do backup.');
 const raw=enc.encode(password);
 try{const material=await crypto.subtle.importKey('raw',raw,'PBKDF2',false,['deriveKey']);return await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,[usage]);}finally{raw.fill(0);}
}
async function encrypt(text,password,limit=maxPlain){
 if(!passwordOK(password))throw Error('Escolha uma senha de 12 a 256 caracteres.');
 requireCrypto();const plain=enc.encode(text);
 if(plain.length>limit){plain.fill(0);throw Error('Dados excedem o limite do arquivo.');}
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 try{const key=await derive(password,salt,'encrypt'),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:header,tagLength:128},key,plain);
 return JSON.stringify({format,version:1,kdf:'PBKDF2-SHA256',iterations,cipher:'AES-256-GCM',salt:base64(salt),iv:base64(iv),data:base64(new Uint8Array(cipher))});}finally{plain.fill(0);}
}
async function decrypt(doc,password){
 requireCrypto();
 if(!doc||doc.format!==format||doc.version!==1||doc.kdf!=='PBKDF2-SHA256'||doc.iterations!==iterations||doc.cipher!=='AES-256-GCM')throw Error('Formato criptografado incompatível.');
 const salt=bytes(doc.salt,16),iv=bytes(doc.iv,12),cipher=bytes(doc.data,maxPlain+16);
 if(salt.length!==16||iv.length!==12||cipher.length<16)throw Error('Arquivo criptografado inválido.');
 let plain;
 try{const key=await derive(password,salt,'decrypt');plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:header,tagLength:128},key,cipher));return dec.decode(plain);}
 catch{throw Error('Senha incorreta ou arquivo alterado. Nenhum dado foi restaurado.');}finally{plain?.fill(0);}
}
window.impulsoCrypto=Object.freeze({available,encrypt,decrypt,passwordOK,format,maxPlain,maxFile});
})();