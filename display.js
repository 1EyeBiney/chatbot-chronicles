function get(k,d=''){try{return localStorage.getItem('cc.'+k)??d}catch{return d}}
function put(k,v){try{localStorage.setItem('cc.'+k,v)}catch{}}
function display(){
 document.documentElement.dataset.theme=get('colors','night')
 document.documentElement.style.fontSize=get('size','100%')
}
display()
for(const k of ['colors','size']){
 const el=document.getElementById(k)
 if(el){el.value=get(k,el.value);el.onchange=()=>{put(k,el.value);display()}}
}
