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
  const reflection=document.createElement('canvas');
  let visible=true, swing=-1, mobile, nextFrame=0;
  function water(){
    const line=Math.round(y-28), t=reduced.matches?0:time;
    const left=0;
    const width=w-left;
    c.save();
    c.translate(left,line);c.scale(1,-1);
    c.globalAlpha=.36;
    for(let d=0;d<h-line;){
      const band=(mobile?3:2)+Math.floor(d/45);
      const shift=-16+(Math.sin(d*1.43+t*2)+Math.sin(d*.37-t*1.6))*(2+d*.065);
      c.drawImage(reflection,(left+shift)*ratio,(line-(d+band)*.64)*ratio,width*ratio,band*.64*ratio,0,-d-band,width,band+.6);
      d+=band;
    }
    c.restore();
    seed=783;
    for(let i=0;i<(mobile?95:260);i++){
      const d=random(), a=left+random()*width, b=line+d*(h-line);
      const wave=Math.sin(i+t*1.8);
      const len=(3+random()*32)*(d+.35);
      path(i%8===0?'#ffe0b966':i%3?'#b1d6f646':'#0d284985',a+wave*6,b,a+len,b+wave,a+len*.45,b+1.6);
    }
  }
  function stone(a,b,r,color){
    path(color,a-r,b,a-r*.56,b-r*.8,a+r*.45,b-r,a+r,b,a+r*.6,b+r*.42,a-r*.6,b+r*.34);
    path('#ffcf934d',a-r,b,a-r*.56,b-r*.8,a+r*.45,b-r,a,b-r*.4);
  }
  const soil=['#51362e','#a86a43','#774732','#c88a56','#664234'];
  function bank(){
    c.save();c.translate(x,y);c.scale(u,u);
    const edge=61-risk*79;
    seed=445;
    path('#10233699',-88,14,edge+16,30,edge+27,39,-87,61);
    for(let k=0;k<4;k++){
      const top=-6+k*10;
      const side=edge+k*4;
      const points=[-83+k*6,top+10];
      for(let i=1;i<=18;i++)points.push(-83+k*6+(side+83-k*6)*i/18,top+random()*4);
      path(['#bb8053','#925634','#684032','#433138'][k],...points,side+6,top+11,-76+k*6,top+26);
      for(let j=0;j<20;j++){
        const f=random();
        stone(-80+k*6+f*(side+80-k*6),top+5+random()*7+(1-f)*9,1+random()*4,soil[j%5]);
      }
    }
    path('#dceeff',-92,-10,-55,-10,-42,0,-61,3,-76,14,-92,14);
    for(let i=0;i<9;i++)stone(-82+i*5,15-Math.sin(i*.36)*7,5,soil[i%5]);
    c.restore();
  }
  function shovel(){
    c.save();c.translate(x,y);c.scale(u,u);
    const phase=Math.max(0,Math.min(1,(time-swing)/.32));
    const lift=Math.sin(Math.PI*phase);
    c.save();c.translate(-62+20*lift,14-24*lift);c.rotate(-.74+lift*.88);
    rect('#292335',-3,-68,6,57);rect('#efb46a',-2,-68,3,57);
    path('#492536',-11,-79,11,-79,10,-69,3,-62,-3,-62,-10,-69);
    rect('#ff783b',-10,-78,20,5);rect('#bbddf2',-6,-72,12,4);
    path('#203046',-14,-19,14,-19,13,-1,0,7,-13,-1);
    path('#a3c1d4',-12,-17,12,-17,11,-2,0,5,-11,-2);
    path('#edf7fe',-12,-17,-4,-17,0,5,-11,-2);
    if(phase<.44||phase>.9)stone(0,-5,9,soil[1]);
    c.restore();
    for(const shot of particles){
      const t=(time-shot.start-.12)/.29;
      if(t<0||t>1)continue;
      seed=582;
      for(let i=0;i<14;i++){
        const end=shot.target+random()*25-12;
        stone(-42+(end+42)*t,-13+23*t-(110+random()*90)*t*(1-t),2+random()*3,soil[i%5]);
      }
    }
    c.restore();
  }
  function build(){
    w=canvas.clientWidth;h=canvas.clientHeight;mobile=w<760;ratio=mobile?1:Math.min(devicePixelRatio,1.5);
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
    reflection.width=canvas.width;reflection.height=canvas.height;
    reflection.getContext('2d').drawImage(canvas,0,0);
    rect(gradient(y-28,h,'#7da1bb','#254765','#091e39'),0,y-28,w,h-y+28);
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
    for(let k=0;k<4;k++){
      const coast=[0,h+56,x-60*u,y+54*u];
      for(let i=0;i<=80;i++){
        const f=i/80;
        coast.push((x-60*u)*(1-f),y+u*(12+k*9)+f*(h-y-54)+random()*6);
      }
      path(['#49323a','#67443b','#895439','#ad7754'][3-k],...coast);
    }
    path('#adcae5',0,y-15,x,y-16,x-54*u,y+20*u,0,h-30);
    for(let i=1;x-i*106*u>-80;i++){
      garage(x-i*106*u,y-7*u,u,['#52647b','#31616b','#5d7190','#875754'][i%4]);
    }
    path('#e4f1ff',0,y-11*u,x-54*u,y-10*u,x-32*u,y+4*u,0,y+27*u);
    for(let i=0;i<60;i++)rect('#7694b74d',random()*(x-60*u),y+random()*12,random()*27,2);
    for(let i=1;x-i*106*u>-80;i++){
      c.save();c.translate(x-i*106*u,y-7*u);c.scale(u,u);garland();c.restore();
    }
    fir();
    backdrop.width=canvas.width;backdrop.height=canvas.height;
    backdrop.getContext('2d').drawImage(canvas,0,0);
    schedule();
  }
  function draw(){
    c.drawImage(backdrop,0,0,w,h);
    c.save();c.beginPath();
    c.moveTo(x+58*u,y-28);c.lineTo(w,y-28);c.lineTo(w,h);
    c.lineTo(0,h+56);c.lineTo(x-60*u,y+54*u);c.closePath();c.clip();
    water();c.restore();
    bank();
    const fall=state==='lost'?Math.min(1,(time-elapsed)/.85):0;
    c.save();c.beginPath();c.rect(0,0,w,y+36*u);c.clip();
    c.translate(x+36*u*fall,y+u*(154*fall*fall-6));
    c.rotate(risk*.46+fall+(state==="idle"&&!reduced.matches ? .026*Math.sin(time*1.6):0));garage(0,0,u,'#bf503b');c.scale(u,u);garland();c.restore();
    if(fall>.35)for(let i=0;i<24;i++)rect('#eefaff',x+u*(40+random()*102*fall),y+36*u-160*u*(fall-.35)*(1-fall)*random(),5,3);
    shovel();
    seed=31;
    for(let i=0;i<Math.min(280,w*(mobile ? .22:.35));i++){
      const size=random()*1.9+.5,speed=reduced.matches?0:time*size;
      const a=(random()*w+speed*9)%w,b=(random()*h+speed*23)%h;
      c.beginPath();c.arc(a,b,size*.72,0,Math.PI*2);c.fillStyle='#ffffffac';c.fill();
    }
  }
  function schedule(){
    if(visible&&!frame)frame=requestAnimationFrame(tick);
  }
  function tick(now){
    frame=0;
    if(!visible||!w)return;
    if(now<nextFrame){schedule();return}
    const interval=1000/(mobile?24:40);
    nextFrame=Math.max(now-interval,nextFrame)+interval;
    const dt=last?Math.min(.25,(now-last)/1000):0;
    last=now;time+=dt;
    if(state==='playing'){
      elapsed+=dt;risk+=dt*(.16+.012*elapsed);
      particles=particles.filter(shot=>{
        if(time-shot.start<.41)return true;
        risk=Math.max(0,risk-.16);
        return false;
      });
      const message='Удержите гараж ещё '+Math.max(0,Math.ceil(20-elapsed))+' с';
      if(hint.textContent!==message)hint.textContent=message;
      if(risk>=1||elapsed>=20){
        state=risk>=1?'lost':'won';
        hint.textContent=state==='lost'?'Гараж уплыл!':'Гараж спасён!';
        hint.textContent+=' Нажмите для повтора';elapsed=time;particles=[];
        if(state==='won')risk=0;
      }
    }
    draw();
    if(!reduced.matches||state==='playing'||(state==='lost'&&time-elapsed<1))schedule();
  }
  dig.onclick=()=>{
    if(state!=='playing'){
      state='playing';elapsed=0;risk=.39;particles=[];
    }
    swing=time;
    particles.push({start:time,target:50-70*risk});
    schedule();
  };
  let onscreen=true;
  function visibility(){
    visible=onscreen&&!document.hidden;
    last=0;
    if(visible)schedule();
  }
  new IntersectionObserver(([entry])=>{
    onscreen=entry.isIntersecting;visibility();
  }).observe(canvas);
  new ResizeObserver(build).observe(canvas);
  reduced.addEventListener('change',schedule);
  document.addEventListener('visibilitychange',visibility);
})();
