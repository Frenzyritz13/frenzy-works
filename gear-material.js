// Cache each photographic face and edge so moving the cogs only composites sprites.
function createGearMaterialRenderer(redraw) {
  const stock = new Image();
  const sprites = new Map();
  const atlasSources = ['assets/cog-materials.jpg', 'assets/cog-materials-studio.jpg', 'assets/cog-materials-workshop.jpg'];
  const atlases = atlasSources.map(() => new Image());
  const textures = [[stock, 'assets/turned-steel.jpg'], ...atlases.map((image, i) => [image, atlasSources[i]])];
  for (const [image, source] of textures) {
    image.onload = () => { sprites.clear(); redraw(); };
    image.src = source;
  }
  const turn = Math.PI * 2;

  function surface(size) {
    const el = document.createElement('canvas');
    el.width = el.height = size;
    return el;
  }

  function disc(path, x, y, r) {
    path.moveTo(x + r, y);
    path.arc(x, y, r, 0, turn);
    path.closePath();
  }

  function roundedOutline(path, points, rounding) {
    const between = (a,b,t) => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    for(let i=0;i<points.length;i++){
      const current=points[i],prev=points[(i+points.length-1)%points.length],next=points[(i+1)%points.length];
      const a=between(current,prev,rounding),b=between(current,next,rounding);
      if(!i)path.moveTo(...a);else path.lineTo(...a);
      path.quadraticCurveTo(...current,...b);
    }
    path.closePath();
  }

  function profile(wheel,r,finish) {
    const path=new Path2D(), points=[];
    for(let i=0;i<wheel.teeth;i++){
      for(const [f,h] of [[-.5,-.56],[-.33,-.56],[-.235,.09],[-.16,.52],[.16,.52],[.235,.09],[.33,-.56]]){
        const angle=wheel.phase+(i+f)*turn/wheel.teeth;
        const radius=r*(1+2*h/wheel.teeth);
        points.push([Math.cos(angle)*radius,Math.sin(angle)*radius]);
      }
    }
    roundedOutline(path,points,finish.rounding);
    if(wheel.pattern==='compass'){
      const star=Array.from({length:8},(_,i)=>{
        const a=i*turn/8-Math.PI/2+.34, length=r*(i%2?.205:[.79,.6,.62,.6][i/2]);
        return [Math.cos(a)*length,Math.sin(a)*length];
      });
      roundedOutline(path,star,.025);
    }else if(wheel.pattern==='ring'){
      disc(path,0,0,r*.22);
      for(let i=0;i<3;i++){
        const a=i*turn/3;
        disc(path,r*.58*Math.cos(a),r*.58*Math.sin(a),r*.068);
      }
    }else if(wheel.pattern==='punch'){
      for(let i=0;i<5;i++)disc(path,r*.53*Math.cos(i*turn/5),r*.53*Math.sin(i*turn/5),r*.164);
    }else{
      const count=wheel.pattern==='spokes'?5:3;
      for(let i=0;i<count;i++){
        const start=i*turn/count+.17,end=(i+1)*turn/count-.17;
        path.moveTo(r*.68*Math.cos(start),r*.68*Math.sin(start));
        path.arc(0,0,r*.68,start,end);
        path.arc(0,0,r*.35,end,start,true);
        path.closePath();
      }
    }
    return path;
  }

  function radialMetal(c,x,y,r,colors) {
    const gradient=c.createConicGradient(-2.32,x,y);
    colors.forEach(([position,color])=>gradient.addColorStop(position,color));
    c.fillStyle=gradient;c.beginPath();c.arc(x,y,r,0,turn);c.fill();
  }

  const steel=[[0,'#dddcd2'],[.11,'#98988e'],[.25,'#575950'],[.43,'#cbc8bb'],[.54,'#f3f1e5'],[.71,'#858478'],[.83,'#464840'],[1,'#dddcd2']];
  const brass=[[0,'#e6d3a1'],[.21,'#a38f60'],[.41,'#827047'],[.57,'#d9c397'],[.76,'#a28e60'],[1,'#e6d3a1']];
  function disk(c,x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,turn);c.fill();
  }
  function axle(c,r,isCompass,slotAngle) {
    const size=r*(isCompass?.133:.208);
    disk(c,1,1.8,size*1.28,'#28271fc7');
    radialMetal(c,0,0,size*1.25,steel);
    disk(c,0,0,size*1.08,'#47463e');
    radialMetal(c,0,0,size,isCompass?brass:steel);
    const slot=size*.67;
    c.save();c.rotate(slotAngle);c.lineCap='round';
    for(const [offset,color] of [[.7,'#dddacd'],[0,'#34342e']]){
      c.strokeStyle=color;c.lineWidth=Math.max(.9,size*.16);c.beginPath();c.moveTo(-slot,offset);c.lineTo(slot,offset);c.stroke();
    }
    c.restore();
  }

  const materials = {
    steel:      { colors: ['#555b5b','#8e9492','#303634'], height: .055, rounding: .14, gloss: .9 },
    clay:       { colors: ['#ae6748','#d48b63','#754231'], height: .145, rounding: .29, gloss: .1, tile: 0 },
    watercolor: { colors: ['#7999ab','#dbded1','#a6a59b'], height: .018, rounding: .17, gloss: 0, tile: 1 },
    acrylic:    { colors: ['#c29b52','#e8d1a0','#88734f'], height: .045, rounding: .17, gloss: .25, tile: 2 },
    printed:    { colors: ['#527b79','#759795','#2e4746'], height: .135, rounding: .15, gloss: .25, tile: 3 },
    circuit:    { colors: ['#234437','#b59753','#455745'], height: .034, rounding: .075, gloss: .39, tile: 4 },
    glass:      { colors: ['#86a793','#fff1bb','#517868'], height: .08, rounding: .24, gloss: .8, tile: 5 },
    stoneware:  { colors: ['#bfad91','#e3d2af','#a08b6f'], height: .17, rounding: .31, gloss: .12, tile: 6 },
    glazed:     { colors: ['#2b5b7f','#84b3c4','#203c65'], height: .145, rounding: .30, gloss: .85, tile: 7 },
    apricot:    { colors: ['#db885e','#f8ad7d','#92583c'], height: .15, rounding: .17, gloss: .32, tile: 8 },
    lavender:   { colors: ['#9286af','#c0b4d2','#6a617e'], height: .12, rounding: .16, gloss: .24, tile: 9 },
    linocut:    { colors: ['#313a48','#ded5b7','#a99276'], height: .033, rounding: .16, gloss: 0, tile: 10 },
    dyed:       { colors: ['#344777','#7693b3','#293957'], height: .031, rounding: .29, gloss: .05, tile: 11 },
    oak:        { colors: ['#c49a62','#edd19b','#815834'], height: .115, rounding: .18, gloss: .18, tile: 12 },
    walnut:     { colors: ['#76503a','#c3976e','#3f2a1d'], height: .125, rounding: .18, gloss: .22, tile: 13 },
    brass:      { colors: ['#bf974b','#f7df98','#795927'], height: .046, rounding: .12, gloss: 1, tile: 14 }
  };

  function build(wheel) {
    const r=150, extent=202, size=extent*2;
    const resolution=Math.min(1,Math.max(.25,wheel.r*(devicePixelRatio||1)/r));
    const layer=()=>surface(Math.ceil(size*resolution));
    const art=layer(), c=art.getContext('2d');
    c.scale(art.width/size,art.height/size);
    const material=materials[wheel.material], path=profile(wheel,r,material);
    const [base,light,dark]=material.colors;
    c.translate(extent,extent);c.save();c.clip(path,'evenodd');
    c.fillStyle=base;c.fillRect(-extent,-extent,size,size);
    const atlas=atlases[Math.floor(material.tile/6)];
    if(atlas?.naturalWidth){
      const cell=material.tile%6;
      const tileW=atlas.naturalWidth/3, tileH=atlas.naturalHeight/2;
      c.drawImage(atlas,(cell%3)*tileW+2,Math.floor(cell/3)*tileH+2,tileW-4,tileH-4,-extent,-extent,size,size);
    }else if(wheel.material==='steel' && stock.naturalWidth){
      c.globalCompositeOperation='soft-light';
      c.drawImage(stock,-extent,-extent,size,size);
      c.globalCompositeOperation='source-over';
    }
    c.globalAlpha=material.gloss;
    const sheen=c.createConicGradient(-2.34,0,0);
    for(const [p,v] of [[0,'#ffffff2e'],[.14,'#ffffff00'],[.28,'#111b181c'],[.46,'#ffffff00'],[.55,'#fff7e21e'],[.8,'#161b1b22'],[1,'#ffffff2e']])sheen.addColorStop(p,v);
    c.fillStyle=sheen;c.fillRect(-extent,-extent,size,size);
    c.globalAlpha=1;
    if(wheel.material==='steel'){
      for(const f of [.753,.766,.835,.842]){
        c.strokeStyle=f===.766||f===.842?'#fff9e944':'#292d283e';
        c.lineWidth=.8;c.beginPath();c.arc(0,0,r*f,0,turn);c.stroke();
      }
    }
    if(wheel.material==='brass'){
      // A broad highlight along the turned shoulder survives at small display sizes.
      const shoulder=c.createLinearGradient(-r,-r,r,r);
      shoulder.addColorStop(0,'#fff0bcb3');
      shoulder.addColorStop(.5,'#fff2ca23');
      shoulder.addColorStop(1,'#59401d9c');
      c.strokeStyle=shoulder;
      c.lineWidth=2.4;
      c.beginPath();c.arc(0,0,r*.82,0,turn);c.stroke();
    }
    const bevel=c.createLinearGradient(-r*.7,-r,r*.7,r);
    bevel.addColorStop(0,light);
    bevel.addColorStop(.52,'#ffffff25');
    bevel.addColorStop(1,dark);
    c.lineJoin='round';c.lineWidth=material.height>.1?7:4;c.strokeStyle=bevel;c.stroke(path);
    c.lineWidth=1.1;
    c.strokeStyle=wheel.material==='circuit'?'#d2b06c99':wheel.material==='brass'?'#fff3cbad':'#f8f6e86e';
    c.stroke(path);c.restore();
    const side=layer(), sideCtx=side.getContext('2d');
    sideCtx.scale(side.width/size,side.height/size);
    sideCtx.translate(extent,extent);sideCtx.fillStyle=dark;sideCtx.fill(path,'evenodd');
    sideCtx.lineWidth=1;sideCtx.strokeStyle='#302e2988';sideCtx.stroke(path);
    const shadow=layer(),sc=shadow.getContext('2d');
    sc.scale(shadow.width/size,shadow.height/size);
    sc.translate(extent,extent);sc.filter='blur('+6*resolution+'px)';sc.fillStyle='#241e1957';sc.fill(path,'evenodd');
    return {art,side,shadow,extent,r};
  }

  function circuitLights(ctx,wheel,spin,on) {
    ctx.save();
    ctx.translate(wheel.x,wheel.y);
    ctx.rotate(spin);
    const r=wheel.r, size=Math.max(1.8,r*.063);
    const leds=[
      [-.37,-.43,'#6eff84','#ddffd5','#376749'],
      [.43,-.23,'#ffe26d','#fff6b6','#806b3a'],
      [-.20,.51,'#75e4ff','#def9ff','#426675']
    ];
    for(const [u,v,glow,lens,unlit] of leds){
      const x=r*u,y=r*v;
      ctx.fillStyle='#c19c50';
      ctx.fillRect(x-size*1.63,y-size*.46,size*3.26,size*.92);
      ctx.fillStyle='#172a24';
      ctx.fillRect(x-size*1.07,y-size*.93,size*2.14,size*1.86);
      if(on){
        const light=ctx.createRadialGradient(x,y,0,x,y,size*3.6);
        light.addColorStop(0,glow+'d0');light.addColorStop(1,glow+'00');
        disk(ctx,x,y,size*3.6,light);
      }
      disk(ctx,x,y,size*.66,on?lens:unlit);
      disk(ctx,x-size*.15,y-size*.2,size*.23,on?'#fffff5':'#ffffff66');
    }
    ctx.restore();
  }

  function render(ctx,wheel,spin,lifted,lightsOn) {
    const key=[wheel.teeth,wheel.pattern,wheel.material,wheel.phase].join('/');
    let sprite=sprites.get(key);
    if(!sprite){sprite=build(wheel);sprites.set(key,sprite)}
    const half=sprite.extent*wheel.r/sprite.r;
    function stamp(image,dx,dy){
      ctx.save();ctx.translate(wheel.x+dx,wheel.y+dy);ctx.rotate(spin);
      ctx.drawImage(image,-half,-half,half*2,half*2);ctx.restore();
    }
    const thickness=Math.max(.8,wheel.r*materials[wheel.material].height);
    const lift=lifted?8:0;
    stamp(sprite.shadow,thickness*.8+lift,thickness*1.45+lift);
    for(let d=1;d>0;d-=.2)stamp(sprite.side,thickness*d*.45,thickness*d);
    stamp(sprite.art,0,0);
    if(wheel.material==='circuit')circuitLights(ctx,wheel,spin,lightsOn);
    if(wheel.material==='steel' && wheel.pattern==='compass'){
      ctx.save();ctx.translate(wheel.x,wheel.y);axle(ctx,wheel.r,true,-.68);ctx.restore();
    }
  }
  render.clearCache=()=>sprites.clear();
  return render;
}
