 const worker=new Worker('reader-v16/lookup.js');
 function stop(){
   worker.terminate();
   clearInterval(watch);
   if(searchWorker===stop)searchWorker=null;
 }
 const watch=setInterval(()=>{if(token!==searchSeq)stop()},150);
 searchWorker=stop;
 function failed(){
    stop();
    if(token===searchSeq)note.textContent='Не вдалося завантажити покажчик. Повторіть пошук.';
 }
 worker.onerror=failed;
 worker.onmessage=({data})=>{
   if(token!==searchSeq){stop();return}
   if(data.error){failed();return}
   for(const [p,words,boxes] of data.hits){
     const fragment=document.createElement('span');
     for(const [word,marked] of words){
       if(marked){const mark=document.createElement('mark');mark.textContent=word;fragment.append(mark)}
       else fragment.append(word);
       fragment.append(' ');
     }
     findResults.add(group,p,fragment,boxes);count++;
   }
   if(data.end<m.pages.length){
     note.textContent='Знайдено сторінок — '+count+' · '+Math.floor(100*data.end/m.pages.length)+'%';
   }else{
     stop();
     note.textContent=count?'Знайдено сторінок — '+count:'Збігів немає. Спробуйте частину слова або номер рисунка.';
   }
 };
 worker.postMessage({patterns,total:m.pages.length});
}
