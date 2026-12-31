(() => {
  'use strict';

  const rail = document.querySelector('.gear-rail');
  const canvas = rail.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const targets = rail.querySelector('.gear-targets');
  const dock = document.querySelector('.gear-dock');
  const toggle = dock.querySelector('.gear-toggle');
  const addButton = dock.querySelector('.gear-add');
  const addPicker = dock.querySelector('.add-picker');
  const materialPicker = addPicker.elements.namedItem('cog-material');
  const sizePicker = addPicker.elements.namedItem('cog-size');
  const addPreview = addPicker.querySelector('.add-preview').getContext('2d');
  const addError = addPicker.querySelector('.add-error');
  const notice = dock.querySelector('.action-status');
  const panel = dock.querySelector('.gear-panel');
  const picker = dock.querySelector('[data-material]');
  const spin = dock.querySelector('[data-drive]');
  const led = dock.querySelector('[data-led]');
  const motion = dock.querySelector('[data-motion]');
  const readout = dock.querySelector('.gear-status');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const simpleScroll = () => preference.matches || root.dataset.scrollMode === 'simple';
  const turn = Math.PI * 2;
  const materials = [
    ['Oak compass','oak',13,'compass'],
    ['Terracotta clay','clay',10,'spokes'],
    ['Watercolor paper','watercolor',8,'ring'],
    ['Machined brass','brass',7,'ring'],
    ['Circuit board','circuit',14,'ring'],
    ['Cobalt glazed clay','glazed',8,'punch'],
    ['Apricot 3D print','apricot',11,'spokes'],
    ['Walnut','walnut',10,'spokes'],
    ['Freckled stoneware','stoneware',12,'ring'],
    ['Stained glass','glass',7,'punch'],
    ['Indigo-dyed cotton','dyed',11,'slots'],
    ['Linocut on paper','linocut',8,'ring'],
    ['Lavender 3D print','lavender',7,'spokes'],
    ['Ochre acrylic','acrylic',10,'ring'],
    ['Teal 3D print','printed',9,'spokes']
  ];
  materials.forEach(([label],index)=>materialPicker.add(new Option(label,String(index))));

  let width=0,height=0,unit=0,viewHeight=0;
  let gears=[],driver,selected,drag,train,lastAdded;
  let frame=0,lastTime=0,leds=false,active=false;
  let animationRequested=true,animation=!simpleScroll(),lastScrollY=scrollY;
  let noticeTimer=0;
  let markerColor,markerBackground;
  const renderGear = createGearMaterialRenderer(()=>{
    schedule();
    paintAddPreview();
  });

  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const clamp = (n,low,high) => Math.max(low,Math.min(high,n));
  function padding(gear) { return gear.r+unit+7; }
  function bound(gear,x,y) {
    const edge=padding(gear);
    return {x:clamp(x,edge,width-edge),y:clamp(y,edge,height-edge)};
  }
  function radiallyClear(gear,point) {
    const edge=padding(gear);
    return point.x>=edge-.01&&point.x<=width-edge+.01&&point.y>=edge-.01&&point.y<=height-edge+.01 &&
      gears.every(other=>other===gear||distance(point,other)>=gear.r+other.r-1.2);
  }
  function contacts(gear) {
    return gears.filter(other=>other!==gear&&Math.abs(distance(gear,other)-gear.r-other.r)<1.55);
  }
  function align(gear,mate) {
    const axis=Math.atan2(gear.y-mate.y,gear.x-mate.x);
    const target=axis+Math.PI-(.5-(axis-mate.phase-mate.angle)*mate.teeth/turn)*turn/gear.teeth;
    const pitch=turn/gear.teeth;
    const delta=target-gear.phase-gear.angle;
    gear.angle+=delta-Math.round(delta/pitch)*pitch;
  }
  function gearFrom(spec,x=0,y=0) {
    const [label,material,teeth,pattern]=spec;
    return {label,material,teeth,pattern,x,y,r:teeth*unit,phase:.09,angle:0,spec};
  }

  // The backbone runs to the footer. A few parked cogs can be pulled into mesh.
  function buildRail() {
    const centers=[.44,.64,.51,.35,.56,.69,.57,.36,.53,.62,.47,.34,.59,.65,.42];
    const loose=new Set([4,9,14,20,27]);
    gears=[];
    for(let i=0;i<Math.ceil(height/(unit*7));i++){
      const gear=gearFrom(materials[i%materials.length]), previous=gears.at(-1);
      const target=bound(gear,width*centers[i%centers.length],padding(gear));
      gear.x=target.x;gear.y=padding(gear)+11;
      if(previous){
        const gap=loose.has(i)?Math.max(8,unit*2):0;
        const span=previous.r+gear.r+gap;
        const dx=clamp(gear.x-previous.x,-span*.74,span*.74);
        gear.x=previous.x+dx;
        gear.y=previous.y+Math.sqrt(span**2-dx**2);
      }
      if(gear.y+padding(gear)>height)break;
      if(previous&&!loose.has(i))align(gear,previous);
      gears.push(gear);
    }

    for(const [label,material,teeth] of [['Clay offcut','clay',7],['Paper offcut','watercolor',6]]){
      const parent=gears.at(-1);
      const offcut=gearFrom([label,material,teeth,'ring']);
      const span=parent.r+offcut.r;
      const slope=parent.x<width/2?.57:-.57;
      const point={x:parent.x+span*Math.sin(slope),y:parent.y+span*Math.cos(slope)};
      if(!radiallyClear(offcut,point))continue;
      Object.assign(offcut,point);align(offcut,parent);gears.push(offcut);
    }

    if(width>=155){
      const backboneLength=gears.length;
      for(let i=1;i<backboneLength;i+=3){
        const parent=gears[i];
        if(!parent)continue;
        const material=materials[(i+10)%materials.length];
        const extra=gearFrom([material[0],material[1],i%2?6:8,material[3]]);
        const side=parent.x<width/2?1:-1;
        const span=parent.r+extra.r+2.3*unit;
        for(const tilt of [.06,-.46,.46,-.72,.72]){
          const point={x:parent.x+side*span*Math.cos(tilt),y:parent.y+span*Math.sin(tilt)};
          if(!radiallyClear(extra,point))continue;
          Object.assign(extra,point);gears.push(extra);break;
        }
      }
    }

    // Preserve the order users encounter the cogs while scrolling and tabbing.
    gears.sort((a,b)=>a.y-b.y);
    const labels=new Map();
    for(const gear of gears){
      const count=(labels.get(gear.label)||0)+1;labels.set(gear.label,count);
      if(count>1)gear.label+=' '+count;
    }
    driver=selected=gears[0];
    targets.replaceChildren();
    picker.replaceChildren();
    gears.forEach(mountGear);
    updateControls();
  }

  function mountGear(gear,index) {
    const button=document.createElement('button');
    button.type='button';button.className='gear-target';
    button.setAttribute('aria-label',gear.label);
    button.setAttribute('aria-describedby','gear-help');
    gear.button=button;gear.index=index;
    setTarget(gear);bindGear(gear);
    targets.append(button);
    picker.add(new Option(gear.label,String(index)));
  }

  // Prefer a visible parking space. Leave enough clearance for a separate,
  // unmeshed cog so the visitor can decide how it joins the train.
  function findVacancy(gear,from,to,anchor) {
    const edge=padding(gear), left=edge, right=width-edge;
    const low=Math.max(edge,from), high=Math.min(height-edge,to);
    if(high<low||right<left)return null;
    const spacing=Math.max(4,unit*1.65), safety=Math.max(3,unit*1.55);
    let best=null,bestScore=Infinity;
    for(let y=low;y<=high;y+=spacing){
      if(Math.abs(y-anchor.y)>bestScore)continue;
      for(let x=left;x<=right;x+=spacing){
        const score=Math.hypot((x-anchor.x)*.62,y-anchor.y);
        if(score>=bestScore)continue;
        const point={x,y};
        if(gears.some(other=>distance(point,other)<gear.r+other.r+safety))continue;
        best=point;bestScore=score;
      }
    }
    return best;
  }

  function placeNewGear(spec,point) {
    const gear=gearFrom(spec,point.x,point.y);
    let suffix=2;
    while(gears.some(other=>other.label===gear.label)){
      gear.label=spec[0]+' '+suffix++;
    }
    gear.added=true;
    gears.push(gear);
    mountGear(gear,gears.length-1);
    return gear;
  }

  function tell(text) {
    clearTimeout(noticeTimer);
    notice.hidden=false;
    notice.textContent=text;
    noticeTimer=setTimeout(()=>{
      notice.hidden=true;
      lastAdded=null;
      schedule();
    },3100);
  }

  function addSpec() {
    const [label,material,,pattern]=materials[Number(materialPicker.value)];
    return [label,material,Number(sizePicker.value),pattern];
  }

  function paintAddPreview() {
    if(addPicker.hidden||!addPreview)return;
    const size=144;
    const gear=gearFrom(addSpec(),size/2,size/2);
    gear.r=gear.teeth*3.9;
    addPreview.clearRect(0,0,size,size);
    renderGear(addPreview,gear,-.16,false,false);
  }

  function addGear(event) {
    event.preventDefault();
    if(drag)return;
    const top=-rail.getBoundingClientRect().top;
    const from=top+36, to=top+innerHeight-48;
    const anchor={x:width*.71,y:clamp(top+innerHeight*.45,0,height)};
    const spec=addSpec(),candidate=gearFrom(spec);
    const free=findVacancy(candidate,from,to,anchor)||findVacancy(candidate,0,height,anchor);
    if(!free){
      addError.textContent='No room for this size. Try a smaller size or move a few cogs apart.';
      return;
    }
    selected=lastAdded=placeNewGear(spec,free);
    showAddPicker(false,true);
    updateControls();revealSelected();schedule();
    tell(selected.label+' added');
  }

  function setTarget(gear) {
    const hit=Math.max(matchMedia('(pointer: coarse)').matches?39:26,2*(gear.r+unit));
    Object.assign(gear.button.style,{left:gear.x+'px',top:gear.y+'px',width:hit+'px',height:hit+'px'});
  }

  function resize() {
    const rect=rail.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    if(!gears.length||Math.abs(rect.width-width)>.5||Math.abs(rect.height-height)>.5){
      const saved=gears.filter(gear=>gear.added).map(gear=>({spec:gear.spec,x:gear.x/width,y:gear.y/height}));
      active=false;drag=null;lastAdded=null;
      width=rect.width;height=rect.height;unit=Math.min(3.9,width/55);
      buildRail();
      for(const gear of saved){
        const anchor={x:gear.x*width,y:gear.y*height};
        const free=findVacancy(gearFrom(gear.spec),0,height,anchor);
        if(free)placeNewGear(gear.spec,free);
      }
      updateControls();
      renderGear.clearCache();
    }
    viewHeight=Math.min(height,innerHeight+220);
    const pixelRatio=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(width*pixelRatio);canvas.height=Math.round(viewHeight*pixelRatio);
    canvas.style.height=viewHeight+'px';
    schedule();
  }

  function ring(gear,offset) {
    ctx.beginPath();ctx.arc(gear.x,gear.y,gear.r+offset,0,turn);
    ctx.lineWidth=4;ctx.strokeStyle=markerBackground;ctx.stroke();
    ctx.lineWidth=2;ctx.strokeStyle=markerColor;ctx.stroke();
  }

  function updateMarkerColors() {
    markerColor=getComputedStyle(dock).color;
    markerBackground=getComputedStyle(document.documentElement).backgroundColor;
    schedule();
  }
  function paint() {
    if(!gears.length)return;
    const camera=clamp(-rail.getBoundingClientRect().top-100,0,Math.max(0,height-viewHeight));
    canvas.style.transform='translateY('+camera+'px)';
    const scaleX=canvas.width/width,scaleY=canvas.height/viewHeight;
    ctx.setTransform(scaleX,0,0,scaleY,0,-camera*scaleY);
    ctx.clearRect(0,camera,width,viewHeight);
    if(drag?.moved&&drag.drop?.mate){
      ctx.setLineDash([3,4]);
      ring(drag.drop.mate,unit+6);ctx.setLineDash([]);
    }
    for(const gear of gears){
      if(gear===drag?.gear&&drag.moved)continue;
      if(gear.y+gear.r+30<camera||gear.y-gear.r-30>camera+viewHeight)continue;
      renderGear(ctx,gear,gear.angle,false,leds);
    }
    if(drag?.moved)renderGear(ctx,drag.gear,drag.gear.angle,true,leds);
    const highlighted=panel.hidden?lastAdded:selected;
    if(highlighted&&!drag?.moved){
      ctx.setLineDash([3,4]);
      ring(highlighted,unit+5);ctx.setLineDash([]);
    }
  }

  function getTrain(gear) {
    const directions=new Map([[gear,1]]), queue=[gear];
    let jammed=false;
    for(const wheel of queue){
      const direction=directions.get(wheel);
      for(const neighbor of contacts(wheel)){
        if(directions.get(neighbor)===direction)jammed=true;
        if(!directions.has(neighbor)){directions.set(neighbor,-direction);queue.push(neighbor);}
      }
    }
    return {directions,jammed};
  }
  function updateControls() {
    train=getTrain(driver);
    if(train.jammed)active=false;
    const n=contacts(selected).length;
    const status=train.jammed?'Jammed. Move a cog out of the loop.':n+' '+(n===1?'connection':'connections')+' · '+train.directions.size+' driven';
    if(readout.textContent!==status)readout.textContent=status;
    spin.textContent=animation?(active&&selected===driver?'Stop train':'Spin selected'):'Turn one step';
    motion.setAttribute('aria-pressed',String(animation));
    picker.value=String(selected.index);
    gears.forEach(gear=>gear.button.setAttribute('aria-pressed',String(gear===selected)));
  }

  function rotate(amount) {
    if(train.jammed)return;
    for(const [gear,direction] of train.directions){
      gear.angle=(gear.angle+amount*driver.teeth/gear.teeth*direction)%turn;
    }
  }

  function turnOnScroll() {
    const delta=clamp(scrollY-lastScrollY,-45,45);
    lastScrollY=scrollY;
    if(!delta||drag||!animation||root.dataset.scrollMode!=='clockwork')return;
    const intensity=Number(root.style.getPropertyValue('--scroll-intensity'))||.5;
    const movement=delta*intensity*.004;
    const rotated=new Set();
    for(const cog of gears){
      if(rotated.has(cog))continue;
      const group=getTrain(cog);
      for(const [gear,direction] of group.directions){
        rotated.add(gear);
        if(!group.jammed)gear.angle=(gear.angle+movement*direction*10/gear.teeth)%turn;
      }
    }
  }
  function scrollSpeed() {
    if(!drag?.moved)return 0;
    const edge=55,y=drag.clientY;
    if(y<edge&&scrollY>0)return -Math.min(24,(edge-y)*.31);
    if(y>innerHeight-edge&&scrollY+innerHeight<document.documentElement.scrollHeight-1)return Math.min(24,(y-innerHeight+edge)*.31);
    return 0;
  }
  function schedule() {
    if(!frame&&!document.hidden)frame=requestAnimationFrame(tick);
  }
  function tick(now) {
    frame=0;
    const delta=lastTime?Math.min(now-lastTime,34):16;
    const speed=scrollSpeed();
    if(speed){window.scrollBy({top:speed,behavior:'instant'});moveToPointer();}
    turnOnScroll();
    const railRect=rail.getBoundingClientRect();
    const visible=railRect.top<innerHeight&&railRect.bottom>0;
    if(active&&visible)rotate(delta*.00105);
    paint();
    if((active&&visible)||speed){lastTime=now;schedule();}
    else lastTime=0;
  }
  function activate(gear) {
    lastAdded=null;
    const stop=active&&gear===driver;
    active=false;
    driver=selected=gear;
    updateControls();
    if(!stop&&!train.jammed){
      if(animation)active=true;
      else rotate(turn/driver.teeth);
    }
    updateControls();schedule();
  }

  function proposedPosition(gear,x,y,ignore=[]) {
    const position=bound(gear,x,y);
    let match;
    for(const mate of gears){
      if(mate===gear||ignore.includes(mate))continue;
      const gap=distance(position,mate),span=gear.r+mate.r,error=Math.abs(gap-span);
      if(!gap||error>Math.max(10,unit*2.2)||(match&&error>=match.error))continue;
      const point={x:mate.x+(position.x-mate.x)*span/gap,y:mate.y+(position.y-mate.y)*span/gap};
      if(radiallyClear(gear,point))match={...point,mate,error};
    }
    return match||(radiallyClear(gear,position)?position:null);
  }
  function put(gear,point) {
    gear.x=point.x;gear.y=point.y;
    const mate=point.mate||contacts(gear)[0];
    if(mate)align(gear,mate);
    setTarget(gear);
  }
  function startDrag(event,gear) {
    if(drag||event.button!==0)return;
    gear.button.setPointerCapture(event.pointerId);
    drag={gear,id:event.pointerId,startX:event.clientX,startY:event.clientY,
      clientX:event.clientX,clientY:event.clientY,x:gear.x,y:gear.y,scroll:scrollY};
  }
  function moveToPointer() {
    const {gear,clientX,clientY,startX,startY,x,y,scroll}=drag;
    const raw=bound(gear,x+clientX-startX,y+clientY-startY+(scrollY-scroll));
    drag.drop=proposedPosition(gear,raw.x,raw.y);
    Object.assign(gear,drag.drop?{x:drag.drop.x,y:drag.drop.y}:raw);
    setTarget(gear);
  }
  function moveDrag(event) {
    if(!drag||drag.id!==event.pointerId)return;
    drag.clientX=event.clientX;drag.clientY=event.clientY;
    if(!drag.moved){
      if(Math.hypot(drag.clientX-drag.startX,drag.clientY-drag.startY)<4)return;
      drag.moved=true;drag.resume=active;
      active=false;selected=drag.gear;lastAdded=null;updateControls();
    }
    moveToPointer();schedule();
  }
  function releaseDrag(event) {
    if(!drag||drag.id!==event.pointerId)return;
    const {gear,x,y,drop,moved,resume}=drag;
    drag=null;
    const released=event.type==='pointerup';
    if(!moved&&released){activate(gear);return;}
    if(moved&&released&&drop)put(gear,drop);
    else{gear.x=x;gear.y=y;setTarget(gear);}
    if(resume&&animation)active=true;
    updateControls();schedule();
  }

  function nudge(gear,dx,dy,amount) {
    const point={x:gear.x+dx*amount,y:gear.y+dy*amount};
    const away=contacts(gear).filter(mate=>distance(point,mate)>distance(gear,mate)+2);
    const destination=proposedPosition(gear,point.x,point.y,away);
    if(destination)put(gear,destination);
    updateControls();schedule();
  }
  function revealSelected() {
    const rect=selected.button.getBoundingClientRect();
    if(rect.top<55||rect.bottom>innerHeight-55){
      selected.button.scrollIntoView({block:'center',behavior:'instant'});
    }
  }
  const keys={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  function bindGear(gear) {
    const button=gear.button;
    button.addEventListener('pointerdown',event=>startDrag(event,gear));
    button.addEventListener('pointermove',moveDrag);
    for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,releaseDrag);
    button.addEventListener('click',event=>{if(event.detail===0)activate(gear);});
    button.addEventListener('keydown',event=>{
      const shift=keys[event.key];
      if(!shift)return;
      event.preventDefault();selected=gear;
      nudge(gear,...shift,event.shiftKey?Math.max(17,unit*3):Math.max(7,unit*1.5));
      revealSelected();
    });
  }

  function showControls(open,focus=false) {
    if(open&&!addPicker.hidden)showAddPicker(false);
    panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));
    if(focus)(open?picker:toggle).focus();
    schedule();
  }
  function showAddPicker(open,focus=false) {
    if(open&&!panel.hidden)showControls(false);
    addPicker.hidden=!open;
    addButton.setAttribute('aria-expanded',String(open));
    if(open){
      addError.textContent='';
      paintAddPreview();
      materialPicker.focus();
    }else if(focus)addButton.focus();
  }
  addButton.addEventListener('click',()=>showAddPicker(addPicker.hidden));
  addPicker.querySelector('[data-close-add]').addEventListener('click',()=>showAddPicker(false,true));
  addPicker.addEventListener('change',()=>{
    addError.textContent='';
    paintAddPreview();
  });
  addPicker.addEventListener('submit',addGear);
  document.addEventListener('pointerdown',event=>{
    if(!addPicker.hidden&&!dock.contains(event.target))showAddPicker(false);
  });
  toggle.addEventListener('click',()=>showControls(panel.hidden));
  dock.querySelector('.close-gear').addEventListener('click',()=>showControls(false,true));
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    if(!addPicker.hidden){
      showAddPicker(false,true);
    }else if(!panel.hidden){
      showControls(false,dock.contains(document.activeElement));
    }
  });
  picker.addEventListener('change',()=>{
    selected=gears[Number(picker.value)];revealSelected();updateControls();schedule();
  });
  spin.addEventListener('click',()=>{activate(selected);revealSelected();});
  dock.querySelectorAll('[data-nudge]').forEach(button=>button.addEventListener('click',()=>{
    nudge(selected,...button.dataset.nudge.split(',').map(Number),Math.max(8,unit*1.7));
    revealSelected();
  }));
  function toggleLights(on) {
    leds=on;led.setAttribute('aria-pressed',String(on));
    led.querySelector('[data-led-state]').textContent=on?'on':'off';
    schedule();
  }
  led.addEventListener('click',()=>toggleLights(!leds));
  function syncAnimation() {
    const next=animationRequested&&!simpleScroll();
    if(animation!==next)active=false;
    animation=next;
    motion.disabled=simpleScroll();
    lastScrollY=scrollY;
    updateControls();schedule();
  }
  motion.addEventListener('click',()=>{
    animationRequested=!animationRequested;
    syncAnimation();
  });
  preference.addEventListener('change',syncAnimation);
  window.addEventListener('frenzy:motionchange',syncAnimation);
  dock.querySelector('[data-reset]').addEventListener('click',()=>{
    active=false;drag=null;lastAdded=null;notice.hidden=true;
    toggleLights(false);buildRail();renderGear.clearCache();schedule();
  });
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',resize,{passive:true});
  document.addEventListener('visibilitychange',()=>{lastTime=0;schedule();});
  document.documentElement.addEventListener('themechange',updateMarkerColors);
  matchMedia('(forced-colors: active)').addEventListener('change',updateMarkerColors);
  updateMarkerColors();
  resize();
  syncAnimation();
  new ResizeObserver(resize).observe(rail);
  dock.hidden=false;
  document.querySelector('#gear-help').hidden=false;
})();
