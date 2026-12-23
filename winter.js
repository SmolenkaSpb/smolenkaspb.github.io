(() => {
  const canvas = document.querySelector('#river'), c = canvas.getContext('2d');
  const dig = document.querySelector('#dig'), hint = document.querySelector('#hint');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const backdrop = document.createElement('canvas');
  let w,h,x,y,u,ratio,seed,frame,last=0,time=0,elapsed=0,risk=.36,state='idle',particles=[];
  const random = () => (seed=seed*16807%2147483647)/2147483647;
  function rect(color,...args) { c.fillStyle=color; c.fillRect(...args); }
  function path(color,...points) {
    c.beginPath();
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.fillStyle=color;c.fill();
  }
  function gradient(a,b,...colors){
    const g=c.createLinearGradient(0,a,0,b);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  }
  function glow(a,b,r){
    const g=c.createRadialGradient(a,b,0,a,b,r);
    g.addColorStop(0,'#ffd493cd');g.addColorStop(.3,'#ffae565e');g.addColorStop(1,'#ff914300');
    rect(g,a-r,b-r,2*r,2*r);
  }
  const bulbs=['#ff595b','#ffd574','#57edc6','#9ccaff'];
  function light(a,b,i){
    c.save();
    c.fillStyle=bulbs[i%4];
    c.shadowColor=c.fillStyle;
    c.shadowBlur=8*ratio;
    c.globalAlpha=reduced.matches?1:.8+.2*Math.sin(time*2+i);
    c.beginPath();c.arc(a,b,2.15,0,Math.PI*2);c.fill();
    c.restore();
  }
  function garland(){
    c.beginPath();c.moveTo(-49,-77);c.quadraticCurveTo(0,-51,49,-77);
    c.strokeStyle='#162e37';c.lineWidth=1.35;c.stroke();
    for(let i=0;i<10;i++){
      const t=(i+.5)/10;
      light(98*t-49,-75+52*t*(1-t),i);
    }
  }
  function fir(){
    c.save();c.translate(w*.14,y+24*u);c.scale(u,u);
    c.fillStyle='#597db277';c.beginPath();c.ellipse(0,0,55,6,0,0,Math.PI*2);c.fill();
    rect('#513b3d',-6,-26,12,26);
    for(let k=3;k>=0;k--){
      const a=21+k*10,b=-161+k*30;
      path(k%2?'#114044':'#155352',0,b,-a,b+59,-a*.6,b+54,-a*.7,b+62,0,b+54,a*.7,b+62,a*.6,b+54,a,b+59);
      path('#dcefff',0,b,-a*.83,b+43,-a*.4,b+35,-a*.52,b+43,0,b+31,a*.63,b+43,a*.38,b+34,a*.76,b+39);
      for(let j=0;j<5+k*2;j++){
        const t=j/(4+k*2);
        light((t-.5)*a*1.4,b+42+40*t*(1-t),j+k);
      }
    }
    glow(0,-161,29);
    const star=[];
    for(let j=0;j<10;j++){
      const r=j%2?5:12;
      star.push(r*Math.sin(j*Math.PI/5),-161-r*Math.cos(j*Math.PI/5));
    }
    path('#ffe787',...star);
    c.restore();
  }
  function garage(a,b,s,color){
    c.save();c.translate(a,b);c.scale(s,s);
    path('#162844',-68,-70,-48,-80,-48,0,-68,-5);
    rect('#253854',-49,-80,98,80);
    rect(color,-44,-68,88,65);
    for(let i=-42;i<44;i+=5)rect('#091c3936',i,-67,1.5,63);
    rect('#122440',-1,-68,2,66);
    for(const i of [-44,39])for(const j of [-56,-18])rect('#1a293b',i,j,6,4);
    rect('#172336',-6,-35,12,5);
    rect('#ead5b9',-2,-34,4,6);
    path('#92afcf',-74,-73,-52,-88,51,-88,54,-78,-52,-78);
    path('#eff8ff',-55,-78,-53,-88,-36,-92,-12,-89,10,-91,47,-89,54,-85,54,-78,31,-79,28,-71,26,-79,-20,-78,-23,-69,-25,-78);
    rect('#fff6be',-7,-75,14,4);glow(0,-72,38);
    c.restore();
  }
  function build(){
    w=canvas.clientWidth;h=canvas.clientHeight;ratio=Math.min(devicePixelRatio,2);
    canvas.width=w*ratio;canvas.height=h*ratio;
    c.scale(ratio,ratio);
    seed=53;u=Math.min(w/425,h/405);x=w*.72;y=h*(w<661?.645:.70);
    rect(gradient(0,y,'#091b34','#345479','#938fa9','#ffbd94'),0,0,w,h);
    for(let i=0;i<w/6;i++)rect('#fff8',random()*w,random()*y*.73,1,1);
    for(let layer=0;layer<2;layer++){
      for(let i=-10;i<w;){
        const width=28+random()*66,top=y-(.12+random()*.16-layer*.07)*h;
        const shade=layer?'#3d5271':'#687593';
        rect(shade,i,top,width,y-top);rect(shade,i+9,top-6,width*.4,7);
        for(let j=i+5;j<i+width-5;j+=8)for(let k=top+6;k<y;k+=11)
          rect(random()<.23?'#ffd39dc9':'#26395952',j,k,4,5);
        i+=width+random()*8;
      }
    }
    rect(gradient(y-30,h,'#6283a2','#203f63','#081d36'),0,y-30,w,h-y+30);
    for(let i=0;i<w*1.3;i++){
      const a=random()*w,b=y-26+random()*(h-y+26);
      rect(Math.abs(a-x)<random()*55?'#ffd49877':'#a3ceff45',a,b,random()*24,1);
    }
    const pole=Math.min(x-152*u,w*.18);
    for(let i=pole;i>-260;i-=260){
      const top=y-153*u;
      rect('#172c4a',i,top,5,158*u);
      for(let j of [0,9]){
        c.beginPath();c.moveTo(i,top+j);c.quadraticCurveTo(i-125,top+61+j,i-260,top+j-5);
        c.strokeStyle='#152a48';c.stroke();
      }
      rect('#1a2b43',i,top+8,32,4);rect('#fff9d5',i+18,top+12,14,5);glow(i+25,top+16,49);
    }
    path('#273950',0,y-12,x,y-12,x-16,y+32,0,h+70);
    path('#adcae5',0,y-15,x,y-16,x-14,y+12,0,h-36);
    for(let i=1;x-i*106*u>-80;i++){
      garage(x-i*106*u,y-7*u,u,['#52647b','#31616b','#5d7190','#875754'][i%4]);
    }
    path('#e4f1ff',0,y-11*u,x-54*u,y-10*u,x-32*u,y+4*u,0,y+27*u);
    for(let i=0;i<60;i++)rect('#7694b74d',random()*(x-60*u),y+random()*12,random()*27,2);
    backdrop.width=canvas.width;backdrop.height=canvas.height;
    backdrop.getContext('2d').drawImage(canvas,0,0);
    schedule();
  }
  function draw(){
    c.drawImage(backdrop,0,0,w,h);
    for(let i=1;x-i*106*u>-80;i++){
      c.save();c.translate(x-i*106*u,y-7*u);c.scale(u,u);garland();c.restore();
    }
    fir();
    seed=31;
    for(let i=0;i<55;i++){
      const a=random()*w,b=y+random()*(h-y);
      if(a>x||b>h-25)rect('#b3dbff70',a+9*Math.sin(time+i),b,random()*23,1);
    }
    const fall=state==='lost'?Math.min(1,(time-elapsed)/.85):0;
    const edge=x+(64-70*risk)*u;
    path('#865842',x-67*u,y-9*u,edge,y-6*u,edge+9*u,y+18*u,x-30*u,y+28*u);
    for(let i=0;i<40;i++)rect('#492d2388',x-35*u+random()*(edge-x+35*u),y+random()*19*u,4*u,3*u);
    c.save();c.beginPath();c.rect(0,0,w,y+36*u);c.clip();
    c.translate(x+36*u*fall,y+u*(154*fall*fall-6));
    c.rotate(risk*.46+fall+(state==="idle"&&!reduced.matches ? .026*Math.sin(time*1.6):0));garage(0,0,u,'#bf503b');c.scale(u,u);garland();c.restore();
    if(fall>.35)for(let i=0;i<24;i++)rect('#eefaff',x+u*(40+random()*102*fall),y+36*u-160*u*(fall-.35)*(1-fall)*random(),5,3);
    for(const p of particles){
      const t=(time-p.start)/.38;
      if(t<1)rect('#ba8256',x+u*(p.dx+42*t),y+u*(12-116*t*(1-t)),5,5);
    }
    for(let i=0;i<w*.38;i++){
      const size=random()*1.9+.5,speed=reduced.matches?0:time*size;
      const a=(random()*w+speed*9)%w,b=(random()*h+speed*23)%h;
      c.beginPath();c.arc(a,b,size*.72,0,Math.PI*2);c.fillStyle='#ffffffac';c.fill();
    }
  }
  function schedule(){
    if(!frame)frame=requestAnimationFrame(tick);
  }
  function tick(now){
    frame=0;
    const dt=Math.min(.1,(now-last)/1000);last=now;time+=dt;
    if(state==='playing'){
      elapsed+=dt;risk+=dt*(.16+.012*elapsed);
      const message='Удержите гараж ещё '+Math.max(0,Math.ceil(20-elapsed))+' с';
      if(hint.textContent!==message)hint.textContent=message;
      if(risk>=1||elapsed>=20){
        state=risk>=1?'lost':'won';
        hint.textContent=state==='lost'?'Гараж уплыл!':'Гараж спасён!';
        dig.textContent='Ещё раз';elapsed=time;
        if(state==='won')risk=0;
      }
    }
    draw();
    if(!reduced.matches||state==='playing'||(state==='lost'&&time-elapsed<1))schedule();
  }
  dig.onclick=()=>{
    if(state!=='playing'){
      state='playing';elapsed=0;risk=.32;dig.textContent='Подсыпать землю';
    }else{
      risk=Math.max(0,risk-.13);
      particles=Array.from({length:16},()=>({start:time,dx:Math.random()*35-12}));
    }
    schedule();
  };
  new ResizeObserver(build).observe(canvas);
  reduced.addEventListener('change',schedule);
  document.addEventListener('visibilitychange',()=>{last=performance.now()});
})();
