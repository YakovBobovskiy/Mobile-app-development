const screens = [["Журнал упражнений",["Записать упражнение","График прогресса","Жим лёжа","28 нояб.  |  3 × 10 по 45 кг","Жим лёжа","26 нояб.  |  3 × 10 по 40 кг"]],["Новая запись",["Название упражнения","Дата (ГГГГ-ММ-ДД)","Подходы","Повторения за подход","Вес, кг","Сохранить запись"]],["Редактирование",["Жим лёжа","2026-11-28","3 подхода","10 повторений","45 кг","Сохранить запись","Удалить запись"]],["Прогресс",["Объём нагрузки по дням","Жим лёжа","26 нояб.  |  1200 кг","28 нояб.  |  1350 кг"]]];
const ink = {r:0.08,g:0.15,b:0.11};
const green = {r:0.14,g:0.37,b:0.26};
const white = {r:1,g:1,b:1};
const paint = color => [{type:"SOLID",color}];
function rect(frame,x,y,w,h,color) {
  const node=figma.createRectangle();
  frame.appendChild(node);
  node.resize(w,h); node.x=x; node.y=y; node.cornerRadius=10; node.fills=paint(color);
}
function text(frame,copy,x,y,size,style,color) {
  const node=figma.createText(); frame.appendChild(node);
  node.fontName={family:"Inter",style}; node.fontSize=size; node.characters=copy;
  node.x=x; node.y=y; node.fills=paint(color);
}
async function run(){
  for(const style of ["Regular","Bold"]) await figma.loadFontAsync({family:"Inter",style});
  const frames=screens.map(([title,items],i)=>{
    const frame=figma.createFrame(); frame.name=title; frame.resize(390,740); frame.x=i*430;
    frame.fills=paint({r:0.96,g:0.98,b:0.96});
    text(frame,title,24,34,24,"Bold",ink);
    items.forEach((line,j)=>{
      const active=line==="Записать упражнение" || line==="Сохранить запись";
      const y=97+j*57;
      rect(frame,22,y,346,47,active?green:white);
      text(frame,line,36,y+13,16,"Regular",active?white:ink);
    });
    if(i===3){
      rect(frame,80,500,70,95,green); rect(frame,210,488,70,107,green);
      text(frame,"26 нояб.",80,610,15,"Regular",ink); text(frame,"28 нояб.",210,610,15,"Regular",ink);
    }
    return frame;
  });
  figma.currentPage.selection=frames;
  figma.viewport.scrollAndZoomIntoView(frames);
}
run().then(()=>figma.closePlugin("Добавлены 4 макета"),e=>figma.closePlugin(e.message));