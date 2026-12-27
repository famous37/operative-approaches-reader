/* Search one small group at a time, off the reader's rendering thread. */
const normal=t=>t.normalize('NFKC').replace(/[‐‑–—−]/g,'-').toLocaleLowerCase('uk').replace(/\u00ad/g,'').replace(/[’ʼ]/g,"'").trim().replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu,'');
async function block(i){
 const r=await fetch('text-'+i+'.bin',{cache:'force-cache'});
 if(!r.ok)throw Error('index '+r.status);
 return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
}
onmessage=async({data:{patterns,total}})=>{
 try{
  const size=patterns.length;
  let pending=block(0);
  for(let start=0;start<total;start+=128){
   const entries=await pending, hits=[];
   if(start+128<total)pending=block(start/128+1);
   entries.forEach((row,i)=>{
    const words=row.map(w=>normal(w[0]));
    let first=-1;const boxes=[],marked=new Set();
    for(let j=0;j<=row.length-size;j++){
     const matches=(keys,k)=>keys.some(key=>words[j+k].includes(key));
     if(!patterns.every(matches)&&!(size===2&&matches(patterns[1],0)&&matches(patterns[0],1)))continue;
     if(first<0)first=j;
     for(let k=j;k<j+size;k++){
      if(marked.has(k))continue;
      marked.add(k);
      for(let idx=1;idx<row[k].length;idx+=4)boxes.push(row[k].slice(idx,idx+4));
     }
    }
    if(first<0)return;
    const a=Math.max(0,first-5),b=Math.min(row.length,first+size+10);
    const fragment=row.slice(a,b).map((word,k)=>[word[0],marked.has(k+a)]);
    if(a)fragment.unshift(['…',false]);
    if(b<row.length)fragment.push(['…',false]);
    hits.push([start+i+1,fragment,boxes]);
   });
   postMessage({hits,end:start+entries.length});
  }
 }catch(e){postMessage({error:true})}
};
