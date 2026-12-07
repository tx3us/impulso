(() => {
'use strict';
const $=id=>document.getElementById(id);
const readings=[
 ['Provérbios 24:16','Mesmo após cair, é possível levantar-se novamente.','Um dia difícil não apaga sua história. Escolha um passo que caiba no presente.'],
 ['Filipenses 4:13','A força que vem de Cristo sustenta a caminhada.','Não exija de si perfeição. Procure força para a próxima ação possível.'],
 ['Gálatas 6:9','Não se canse de praticar o bem; a colheita tem seu tempo.','O esforço discreto de hoje também conta, mesmo quando ninguém vê.'],
 ['Salmos 46:10','Aquietar-se e reconhecer a presença de Deus.','Antes de agir por impulso, respire e escolha com intenção.'],
 ['Mateus 6:34','Cada dia tem seus próprios desafios.','Não carregue todos os problemas do amanhã ao mesmo tempo.'],
 ['2 Timóteo 1:7','Cultivar poder, amor e equilíbrio em vez de medo.','Disciplina e cuidado podem caminhar juntos.'],
 ['Lamentações 3:22–23','A misericórdia se renova a cada manhã.','O dia de hoje é uma nova oportunidade, não uma cobrança pelo passado.'],
 ['Tiago 1:5','Pedir sabedoria quando ela nos falta.','Identifique uma dificuldade e busque ajuda concreta.'],
 ['1 Coríntios 10:13','Na tentação, procurar uma saída possível.','Mude o ambiente, escolha uma alternativa e não enfrente tudo sozinho.'],
 ['Salmos 37:5','Entregar o caminho a Deus e confiar.','Faça a parte que está ao seu alcance hoje.']
];
let lastIndex=null;
function render(){
 const d=new Date(),index=Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000)%readings.length;
 if(lastIndex===index)return;lastIndex=index;const [ref,verse,thought]=readings[index];$('reflection-verse').textContent=verse;$('reflection-ref').textContent=ref+' · reflexão baseada no texto bíblico';$('reflection-thought').textContent=thought;
}
render();window.addEventListener('focus',render);window.impulsoClock.every(()=>{if(!document.hidden)render();},60000);
})();