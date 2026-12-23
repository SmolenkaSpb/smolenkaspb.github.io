(() => {
  const canvas = document.querySelector('#river'), c = canvas.getContext('2d');
  const dig = document.querySelector('#dig'), hint = document.querySelector('#hint');
  const replay=document.querySelector('#replay');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const backdrop = document.createElement('canvas');
  let w,h,x,y,u,ratio,seed,frame,last=0,time=0,elapsed=0,risk=.36,state='idle',particles=[];
  const random = () => (seed=seed*16807%2147483647)/2147483647;
  function rect(color,...args) { c.fillStyle=color; c.fillRect(...args); }
  function path(color,...points) {
    polygon(c,color,points);
  }
  function polygon(c,color,points){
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
  // Pre-render the glow once per colour, keeping the twinkle dynamic.
  const lights=bulbs.map(color=>{
    const lamp=document.createElement('canvas');
    lamp.width=lamp.height=48;
    const ctx=lamp.getContext('2d');
    ctx.shadowBlur=16;
    ctx.shadowColor=ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(24,24,4.3,0,2*Math.PI);ctx.fill();
    return lamp;
  });
  function light(a,b,i){
    c.save();
    c.globalAlpha=reduced.matches?1:.8+.2*Math.sin(time*2+i);
    c.drawImage(lights[i%4],a-12,b-12,24,24);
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
  let visible=true, mobile, nextFrame=0, lastWater=-1;
  // Measure delivered frames, independent of browser, screen width and device model.
  const profiles=[
    {scale:1,    waterHz:15, band:3,   flakes:.17, ripples:.26, sparks:20},
    {scale:1.25, waterHz:30, band:2,   flakes:.25, ripples:.35, sparks:32},
    {scale:1.5,  waterHz:60, band:1.5, flakes:.35, ripples:.44, sparks:46}
  ];
  let quality=profiles.length-1;
  let sampleMs=0, samples=0, slow=0, fast=0, recovery=6;
  function resetSamples(){
    sampleMs=samples=slow=fast=0;
  }
  function adapt(ms){
    if(ms<=0||ms>250){resetSamples();return}
    sampleMs+=ms;
    samples++;
    if(sampleMs<1000)return;
    const fps=1000*samples/sampleMs;
    sampleMs=samples=0;
    slow=fps<47?slow+1:0;
    fast=fps>=56?fast+1:0;
    // Require sustained slowdowns. Back off if a higher setting proves too costly.
    if(slow>=2&&quality>0){
      quality--;
      recovery=Math.min(48,recovery*2);
    }else if(fast>=recovery&&quality<profiles.length-1){
      quality++;
    }else{
      if(fast>=60)recovery=6;
      return;
    }
    resetSamples();
    if(ratio!==Math.min(devicePixelRatio,profiles[quality].scale))build();
  }
  const lamps=[];
  function petersburg(){
    const line=Math.round(y-28);
    const s=Math.min(u,mobile ? .78:1.4);
    const gold=()=>gradient(-120,-54,'#ffdf9e','#ce8b50','#805046');
    const stoneBlue='#495674';
    // The cathedral drum and gilded dome above the roofs.
    c.save();c.translate(w*(mobile ? .925:.89),line);c.scale(s,s);
    rect(stoneBlue,-38,-57,76,49);
    for(let sign of [-1,1]){
      rect('#354564',sign*32-5,-68,10,17);
      c.fillStyle='#d39c60';c.beginPath();c.arc(sign*32,-68,5,Math.PI,2*Math.PI);c.fill();
      rect('#f7cb81',sign*32,-78,1,6);
    }
    rect('#283757',-20,-80,40,27);
    for(let i=-18;i<=18;i+=6){
      rect('#ae9683',i-1,-80,3,25);
      rect('#ffca86',i+2,-74,1.5,13);
    }
    rect('#d8c8b0',-23,-82,46,4);
    rect('#c7b4a5',-25,-58,50,3);
    c.fillStyle=gold();c.beginPath();c.ellipse(0,-82,21,24,0,Math.PI,2*Math.PI);c.fill();
    for(let i=-16;i<=16;i+=8){
      c.beginPath();c.moveTo(i,-82);c.quadraticCurveTo(i,-100,0,-106);c.strokeStyle='#f9d99599';c.stroke();
    }
    rect('#8d634c',-4,-113,8,8);rect('#ffdc8a',-2,-112,4,6);
    path('#ffd889',-5,-113,0,-119,5,-113);
    rect('#ffe4a3',-.8,-126,1.6,10);rect('#ffe4a3',-3,-123,6,1);
    path('#dfb584',-29,-46,0,-59,29,-46);
    rect('#233552',-27,-46,54,24);
    for(let i=-24;i<=24;i+=6)rect('#b7a597',i,-46,3,23);
    c.restore();

    c.save();c.translate(w*(w<1050 ? .063:.235),line);c.scale(s,s);
    rect(stoneBlue,-13,-71,26,60);
    rect('#e4bc8f',-10,-90,20,34);
    for(let i=-7;i<=7;i+=6)rect('#343f5e',i,-85,3,15);
    for(let a of [-91,-69,-55])rect('#384365',-14,a,28,4);
    path('#344861',-12,-91,-5,-103,0,-109,5,-103,12,-91);
    rect('#fcd58a',-4,-115,8,13);
    path('#f3c57f',-5,-114,0,-188,5,-114);
    rect('#ffe8ab',0,-188,1,73);
    path('#ffe8ab',0,-185,-6,-192,1,-189,6,-194,3,-185);
    c.restore();

    for(let i=-10;i<w;){
      const width=40+random()*42,top=line-27-random()*18;
      rect(['#656481','#806f7b','#526483'][Math.floor(random()*3)],i,top,width,line-top);
      path('#394565',i,top,i+8,top-8,i+width-7,top-8,i+width,top);
      rect('#3e4a68',i+10,top-12,4,8);
      rect('#c2cadb',i,top,width,2);
      for(let j=i+5;j<i+width-5;j+=9)for(let k=top+5;k<line-10;k+=11){
        rect('#263b56',j,k,5,8);
        if(random()<.55)rect('#ffd399',j+1,k+1,3,6);
      }
      i+=width;
    }
    rect('#34405b',0,line-12,w,12);rect('#b9cce2',0,line-12,w,2);
    lamps.length=0;
    for(let a=w-18;a>0;a-=mobile?47:76){
      rect('#212e48',a,line-30,2,20);
      rect('#ffdfa4',a-2,line-34,6,7);
      glow(a,line-31,17);
      if(a>x)lamps.push(a);
    }
  }
  const riverLayer=document.createElement('canvas');
  function water(c){
    const line=Math.round(y-28), t=reduced.matches?0:time;
    const depth=h-line;
    c.save();
    c.translate(0,line);c.scale(1,-1);
    // The reflected buildings stretch and break up toward the foreground.
    for(let d=0;d<depth;){
      const band=profiles[quality].band;
      const f=d/depth;
      const shift=(Math.sin(d*.91+t*1.7)+Math.sin(d*.35-t*2.1)+Math.sin(d*1.79+t))*(1.3+f*8);
      c.globalAlpha=.62*(1-f)*(1-f);
      c.drawImage(reflection,0,(line-(d+band)*.84)*ratio,w*ratio,band*.84*ratio,shift,-d-band,w,band+.4);
      d+=band;
    }
    c.restore();
    seed=783;
    for(let i=0;i<Math.min(380,w*profiles[quality].ripples);i++){
      const f=random(),a=x-65*u+random()*(w-x+65*u),b=line+f*depth;
      const wave=Math.sin(i+t*1.4);
      const len=(4+random()*35)*(f+.22);
      const center=a+wave*6;
      polygon(c,i%3?'#a9d6f930':'#071e4180',[center-len,b,center,b-1-f,center+len,b+wave,center,b+.6]);
    }
    seed=337;
    for(const lamp of lamps){
      for(let i=0;i<38;i++){
        const f=random()**1.6;
        const a=lamp+(random()-.5)*(5+f*34)+Math.sin(t*2+i)*4;
        const b=line+f*depth*.85;
        const r=(2+random()*10)*(.4+f);
        c.globalAlpha=(1-f)*(.5+.36*Math.sin(i+t*2));
        polygon(c,'#ffcb80',[a-r,b,a,b-1,a+r,b,a,b+1.2]);
      }
    }
    c.globalAlpha=1;
  }
  function stone(a,b,r,color){
    path(color,a-r,b,a-r*.56,b-r*.8,a+r*.45,b-r,a+r,b,a+r*.6,b+r*.42,a-r*.6,b+r*.34);
    path('#ffcf934d',a-r,b,a-r*.56,b-r*.8,a+r*.45,b-r,a,b-r*.4);
  }
  const soil=['#51362e','#a86a43','#774732','#c88a56','#664234'];
  const rocks=[];
  function bank(){
    c.save();c.translate(x,y);c.scale(u,u);
    const edge=61-risk*79;
    const span=x/u;
    const slope=((h-y)/u-30)/span;
    const contour=a=>-5+Math.max(0,-a)*slope+1.7*Math.sin(a*.052)+.9*Math.cos(a*.14);
    // All strata share the same shoreline, including the eroding tip.
    const bands=['#10233675','#413039','#644038','#895039','#b77b4e','#cbe3f6','#ecf7ff'];
    const depths=[49,42,31,21,10,9,4];
    path('#cbe3f6',-72,4,-51,-5,-34,7,-53,19,-72,19);
    const lines=[];
    for(let k=0;k<bands.length;k++){
      const depth=depths[k];
      const end=k<5?edge+depth*.52: -46-(k-5)*12;
      const points=[];
      seed=445+k;
      for(let a=-span;a<end;a+=10){
        points.push(a,contour(a)+depth+random()*3);
      }
      points.push(end,contour(end)+depth);
      lines.push(points);
    }
    for(let k=0;k<lines.length;k++){
      const lower=lines[k], upper=lines[k+1];
      const points=lower.slice();
      if(k===4)points.push(edge,contour(edge),-20,-9,-49,-12,-62,13);
      if(upper){
        for(let i=upper.length-2;i>=0;i-=2)points.push(upper[i],upper[i+1]-1);
      }else points.push(-34,6,-19,-11,-43,-20,-58,-8,-span,16);
      path(bands[k],...points);
    }
    for(const rock of rocks){
      if(rock.a<edge+rock.depth*.52-4){
        stone(rock.a,contour(rock.a)+rock.depth,rock.radius,rock.color);
      }
    }
    c.restore();
  }
  const flightTime=.35;
  function flyingSoil(){
    c.save();c.translate(x,y);c.scale(u,u);
    for(const shot of particles){
      const t=(time-shot.start)/flightTime;
      if(t<0||t>1)continue;
      // Convert viewport fractions to the bank's local coordinates.
      const sx=shot.origin?(shot.origin.x*w-x)/u:-72;
      const sy=shot.origin?(shot.origin.y*h-y)/u:7;
      const arc=4*t*(1-t);
      seed=582;
      for(let i=0;i<14;i++){
        const end=shot.target+random()*25-12;
        const lift=Math.min(30+random()*34,Math.max(8,sy+y/u-6));
        const spread=(random()-.5)*32;
        stone(sx+(end-sx)*t+spread*arc,sy+(11-sy)*t-lift*arc,2+random()*3,soil[i%5]);
      }
    }
    c.restore();
  }
  function build(){
    if(!canvas.clientWidth||!canvas.clientHeight)return;
    w=canvas.clientWidth;h=canvas.clientHeight;mobile=w<760;ratio=Math.min(devicePixelRatio,profiles[quality].scale);
    canvas.width=w*ratio;canvas.height=h*ratio;
    c.scale(ratio,ratio);
    seed=53;u=Math.min(w/425,h/405);x=w*.72;y=h*(w<661?.645:.70);
    // Generate once per layout so erosion only changes visibility.
    rocks.length=0;
    seed=356;
    for(let i=0;i<(mobile?65:135);i++){
      rocks.push({a:-x/u+random()*(x/u+62),depth:15+random()*24,
        radius:1+random()*3,color:soil[i%5]});
    }
    seed=53;
    rect(gradient(0,y,'#091b34','#345479','#938fa9','#ffbd94'),0,0,w,h);
    for(let i=0;i<w/6;i++)rect('#fff8',random()*w,random()*y*.73,1,1);
    petersburg();
    reflection.width=canvas.width;reflection.height=canvas.height;
    reflection.getContext('2d').drawImage(canvas,0,0);
    rect(gradient(y-28,h,'#567a9a','#1b4367','#071e38'),0,y-28,w,h-y+28);
    const pole=Math.min(x-152*u,w*.18);
    for(let i=pole;w>=1050&&i>-260;i-=260){
      const top=y-153*u;
      rect('#172c4a',i,top,5,158*u);
      for(let j of [0,9]){
        c.beginPath();c.moveTo(i,top+j);c.quadraticCurveTo(i-125,top+61+j,i-260,top+j-5);
        c.strokeStyle='#152a48';c.stroke();
      }
      rect('#1a2b43',i,top+8,32,4);rect('#fff9d5',i+18,top+12,14,5);glow(i+25,top+16,49);
    }
    path('#adcae5',0,y-15,x,y-16,x-54*u,y+3*u,0,h-36*u);
    for(let i=1;x-i*106*u>-80;i++){
      garage(x-i*106*u,y-7*u,u,['#52647b','#31616b','#5d7190','#875754'][i%4]);
    }
    path('#e4f1ff',0,y-11*u,x-54*u,y-10*u,x-49*u,y-4*u,0,y+27*u);
    for(let i=0;i<60;i++)rect('#7694b74d',random()*(x-60*u),y+random()*12,random()*27,2);
    for(let i=1;x-i*106*u>-80;i++){
      c.save();c.translate(x-i*106*u,y-7*u);c.scale(u,u);garland();c.restore();
    }
    riverLayer.width=canvas.width;
    riverLayer.height=Math.ceil((h-y+30)*ratio);
    lastWater=-1;
    backdrop.width=canvas.width;backdrop.height=canvas.height;
    backdrop.getContext('2d').drawImage(canvas,0,0);
    schedule();
  }
  function celebration(age){
    const still=reduced.matches;
    c.save();
    c.lineCap='round';
    const colors=['#ffcf70','#77ffe0','#ff8195','#fff4bd'];
    for(let burst=0;burst<(still?2:8);burst++){
      const t=still ? .46:age-burst*.48;
      if(t<0||t>1.55)continue;
      const cx=w*(burst%2 ? .84:.16)+Math.sin(burst*4)*w*.055;
      const cy=h*(.26+.07*(burst%3));
      seed=713+burst;
      for(let i=0;i<profiles[quality].sparks;i++){
        const angle=i*2.4, radius=Math.min(w*.19,h*.21)*(.55+random()*.5);
        const trail=Math.max(0,t-.13);
        c.strokeStyle=colors[(burst+(i%5===0?3:0))%4];
        c.globalAlpha=Math.max(0,1-Math.pow(t/1.55,2));
        c.lineWidth=1.8;
        c.beginPath();
        for(const v of [trail,t]){
          const r=radius*(1-Math.exp(-2.6*v));
          c.lineTo(cx+Math.cos(angle)*r,cy+Math.sin(angle)*r+36*v*v);
        }
        c.stroke();
      }
    }
    c.restore();

    // A smiling garage owner in an ushanka.
    const scale=Math.min(w/390,h/490,1.3);
    const rise=still?1:1-Math.pow(1-Math.min(1,age/.42),3);
    if(!rise)return;
    c.save();
    c.translate(w*.47,h-(w<420?99:80));
    c.scale(scale*rise,scale*rise);
    c.lineJoin='round';c.lineCap='round';
    const ink='#202b40', skin='#ffbf90', fur='#fff4da';
    function shape(fill,d,line=3){
      const p=new Path2D(d);
      c.fillStyle=fill;c.fill(p);
      if(line){c.strokeStyle=ink;c.lineWidth=line;c.stroke(p)}
    }
    function oval(fill,a,b,rx,ry){
      c.fillStyle=fill;c.beginPath();c.ellipse(a,b,rx,ry,0,0,Math.PI*2);c.fill();
    }
    oval('#10213855',6,0,75,7);
    // Овчинный полушубок и клетчатый шарф.
    shape('#a46137','M-71 -5 Q-71 -47 -33 -55 L31 -55 Q51 -56 62 -35 L73 -48 96 -26 Q83 3 41 -4Z');
    shape('#73402c','M-53 -5 L-47 -34 -43 -5 M42 -5 L42 -32 51 -5',0);
    shape('#f0d7a6','M-29 -61 Q-50 -62 -58 -41 L-36 -38 -43 -30 -9 -4 10 -4 46 -33 38 -38 54 -44 Q47 -61 28 -63Z');
    shape('#b42d29','M-34 -58 L34 -58 27 -36 -3 -23 -7 -6 -30 -6 -23 -35Z',2);
    shape('#f1aa60','M-27 -19 L-6 -15 -7 -11 -28 -15 M-21 -37 L-17 -33 -22 -6 -26 -6 M-10 -36 L-6 -32 -11 -6 -15 -6',0);
    for(const yy of [-22,-10])oval(ink,19,yy,3,3);
    // Лицо, седые бакенбарды и усы.
    shape(skin,'M-40 -128 L40 -128 42 -91 Q46 -68 26 -56 Q19 -42 0 -42 Q-19 -42 -26 -56 Q-46 -68 -42 -91Z');
    shape('#e5986d','M-33 -67 Q-12 -49 9 -54 L27 -58 Q19 -43 0 -44 Q-19 -43 -33 -67',0);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      shape('#e2ddd2','M34 -122 L45 -117 41 -84 35 -89 32 -99 35 -96Z',1);
      oval('#f28d70',28,-87,10,8);
      shape(fur,'M7 -110 Q13 -122 28 -115 L33 -111 25 -112 29 -109 Q19 -112 12 -106Z',1.4);
      oval('#fff7df',18,-100,7.5,7);
      oval('#395060',17,-100,4.8,6);
      oval(ink,17,-100,3,4);
      oval('white',15,-102,1.6,1.6);
      shape(ink,'M10 -100 Q16 -111 26 -102 Q17 -108 10 -100',1);
      shape('#aa5847','M27 -98 L32 -99 M26 -95 L30 -93',1);
      c.restore();
    }
    shape('#82352e','M-21 -75 Q0 -65 21 -75 Q16 -56 0 -56 Q-16 -56 -21 -75Z',2);
    oval('#ee7466',0,-60,8,3);
    shape('#fff','M-17 -74 L17 -74 Q0 -58 -17 -74',0);
    shape('#fffae7','M0 -88 C-13 -95 -21 -78 -34 -79 Q-31 -70 -19 -69 L-22 -66 Q-8 -65 0 -75 Q8 -65 22 -66 L19 -69 Q31 -70 34 -79 C21 -78 13 -95 0 -88Z',2);
    oval('#d7694c',0,-90,12,9);oval('#ff9973',-1,-92,10,7);oval('#ffd4aa',-4,-94,4,2);
    // Серая ушанка с отворотом.
    shape('#465465','M-49 -119 Q-55 -164 -32 -170 Q0 -180 32 -170 Q55 -164 49 -119Z');
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      shape('#697581','M39 -149 Q59 -150 56 -124 L54 -90 Q54 -76 42 -82 L38 -115Z');
      shape('#a5b0b7','M49 -122 L52 -135 51 -94 48 -89Z',0);
      c.restore();
    }
    shape('#8b98a3','M-45 -120 Q-54 -149 -40 -155 Q-2 -165 40 -155 Q54 -149 45 -120 Q0 -126 -45 -120Z');
    shape('#d2dbe0','M-45 -144 Q-45 -156 -19 -155 L-24 -153 Q0 -159 26 -155 L21 -153 42 -151 Q-8 -154 -45 -144',0);
    c.save();
    c.translate(71,-39);
    if(!still)c.rotate(.14*Math.sin(age*9)*Math.exp(-age*.78));
    shape('#f0d7a6','M-17 1 L-8 -27 14 -21 6 9Z');
    shape(skin,'M-12 -28 L-14 -47 Q-5 -54 -6 -69 Q-6 -77 1 -75 Q13 -72 7 -51 L29 -51 Q38 -49 33 -40 Q39 -35 32 -29 Q35 -22 28 -19 Q27 -9 12 -14 L-8 -19Z');
    shape(ink,'M33 -40 L19 -41 M32 -29 L18 -31 M28 -19 L16 -22',2);
    c.restore();c.restore();
  }
  function draw(){
    c.drawImage(backdrop,0,0,w,h);
    c.save();c.beginPath();
    c.moveTo(x-35*u,y-28);c.lineTo(w,y-28);c.lineTo(w,h);
    c.lineTo(0,h);c.lineTo(0,h-30*u);c.lineTo(x-35*u,y+4*u);c.closePath();c.clip();
    // Reuse the same ripples between frames. Snow and gameplay stay at display rate.
    if(time-lastWater>=1/profiles[quality].waterHz-.001){
      const ctx=riverLayer.getContext('2d');
      ctx.setTransform(ratio,0,0,ratio,0,(30-y)*ratio);
      ctx.clearRect(0,y-30,w,h-y+31);
      water(ctx);
      lastWater=time;
    }
    c.drawImage(riverLayer,0,y-30,w,riverLayer.height/ratio);
    c.restore();
    bank();
    fir();
    const fall=state==='lost'?Math.min(1,(time-elapsed)/.85):0;
    c.save();c.beginPath();c.rect(0,0,w,y+36*u);c.clip();
    c.translate(x+36*u*fall,y+u*(154*fall*fall-6));
    c.rotate(risk*.46+fall+(state==="idle"&&!reduced.matches ? .026*Math.sin(time*1.6):0));garage(0,0,u,'#bf503b');c.scale(u,u);garland();c.restore();
    if(fall>.35)for(let i=0;i<24;i++)rect('#eefaff',x+u*(40+random()*102*fall),y+36*u-160*u*(fall-.35)*(1-fall)*random(),5,3);
    flyingSoil();
    seed=31;
    c.beginPath();
    for(let i=0;i<Math.min(280,w*profiles[quality].flakes);i++){
      const size=random()*1.9+.5,speed=reduced.matches?0:time*size;
      const a=(random()*w+speed*9)%w,b=(random()*h+speed*23)%h;
      c.moveTo(a+size*.72,b);c.arc(a,b,size*.72,0,Math.PI*2);
    }
    c.fillStyle='#ffffffac';c.fill();
    if(state==='won')celebration(time-elapsed);
  }
  function schedule(){
    if(visible&&!frame)frame=requestAnimationFrame(tick);
  }
  function tick(now){
    frame=0;
    if(!visible||!w)return;
    if(now+1<nextFrame){schedule();return}
    const interval=1000/60;
    nextFrame=Math.max(now-interval,nextFrame)+interval;
    const dt=last?Math.min(.25,(now-last)/1000):0;
    adapt(last?now-last:0);
    last=now;time+=dt;
    if(state==='playing'){
      elapsed+=dt;risk+=dt*(.16+.012*elapsed);
      particles=particles.filter(shot=>{
        if(time-shot.start<flightTime)return true;
        risk=Math.max(0,risk-.16);
        return false;
      });
      const message='Удержите гараж ещё '+Math.max(0,Math.ceil(20-elapsed))+' с';
      if(hint.textContent!==message)hint.textContent=message;
      if(risk>=1||elapsed>=20){
        state=risk>=1?'lost':'won';
        hint.textContent=state==='lost'?'Гараж уплыл!':'Гараж спасён!';
        elapsed=time;particles=[];
        dig.disabled=true;
        replay.hidden=false;
        // Let the final taps land before accepting a restart.
        replay.disabled=true;
        setTimeout(()=>{replay.disabled=false},900);
        if(state==='won')risk=0;
      }
    }
    draw();
    if(!reduced.matches||state==='playing'||(state==='lost'&&time-elapsed<1))schedule();
  }
  dig.onclick=event=>{
    if(state==='won'||state==='lost')return;
    if(state==='idle'){
      state='playing';elapsed=0;risk=.39;particles=[];
    }
    // Use a completed tap so scrolling across the scene never throws soil.
    const bounds=canvas.getBoundingClientRect();
    const origin=event.detail||event.clientX||event.clientY ? {
      x:(event.clientX-bounds.left)/bounds.width,
      y:(event.clientY-bounds.top)/bounds.height
    } : null;
    particles.push({start:time,target:50-70*risk,origin});
    schedule();
  };
  replay.onclick=()=>{
    if(replay.disabled||(state!=='won'&&state!=='lost'))return;
    replay.hidden=true;
    dig.disabled=false;
    state='idle';
    last=0;
    dig.focus({preventScroll:true});
    dig.click();
  };
  let onscreen=true;
  function visibility(){
    visible=onscreen&&!document.hidden;
    resetSamples();
    last=nextFrame=0;
    if(visible)schedule();
  }
  new IntersectionObserver(([entry])=>{
    onscreen=entry.isIntersecting;visibility();
  }).observe(canvas);
  new ResizeObserver(build).observe(canvas);
  reduced.addEventListener('change',schedule);
  document.addEventListener('visibilitychange',visibility);
})();
