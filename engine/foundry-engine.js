(function(root){"use strict";
const VERSION="0.2.0";
class Vec2{constructor(x=0,y=0){this.x=x;this.y=y}set(x,y){this.x=x;this.y=y;return this}copy(){return new Vec2(this.x,this.y)}}
class Input{
 constructor(canvas,width=960,height=540){this.keys=new Set();this.pointer=new Vec2();this.pointerDown=false;this._handlers=[];this.width=width;this.height=height;
  const on=(t,n,f,o)=>{t.addEventListener(n,f,o);this._handlers.push(()=>t.removeEventListener(n,f,o))};
  on(root,"keydown",e=>{this.keys.add(e.code);if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code))e.preventDefault()});
  on(root,"keyup",e=>this.keys.delete(e.code));on(root,"blur",()=>{this.keys.clear();this.pointerDown=false});
  const pos=e=>{const r=canvas.getBoundingClientRect(),w=canvas.clientWidth||r.width,h=canvas.clientHeight||r.height;this.pointer.set((e.clientX-r.left-canvas.clientLeft)*this.width/Math.max(1,w),(e.clientY-r.top-canvas.clientTop)*this.height/Math.max(1,h))};
  on(canvas,"pointerdown",e=>{pos(e);this.pointerDown=true});
  on(canvas,"pointermove",pos);on(root,"pointerup",()=>this.pointerDown=false);on(root,"pointercancel",()=>this.pointerDown=false);
 }
 down(...codes){return codes.some(c=>this.keys.has(c)||this.keys.has("Key"+String(c).toUpperCase()))}
 destroy(){this._handlers.forEach(f=>f());this.keys.clear();this.pointerDown=false}
}
class Entity{
 constructor(o={}){this.id=o.id||("e-"+Math.random().toString(36).slice(2,10));this.x=Number.isFinite(o.x)?o.x:0;this.y=Number.isFinite(o.y)?o.y:0;this.width=o.width??32;this.height=o.height??32;this.color=o.color||"#54a8ff";this.shape=o.shape||"rect";this.visible=o.visible!==false;this.solid=!!o.solid;this.bodyType=o.bodyType==="dynamic"?"dynamic":"static";this.gravityScale=Number.isFinite(o.gravityScale)?o.gravityScale:1;this.grounded=false;this.layer=o.layer||0;this.vx=o.vx||0;this.vy=o.vy||0;this.data=o.data||{};this.sprite=o.sprite||null;this.animation=o.animation&&typeof o.animation==="object"?{...o.animation}:null;this.animationElapsed=0}
 bounds(){return{x:this.x,y:this.y,width:this.width,height:this.height}}
}
class Scene{
 constructor(name="Scene"){this.name=name;this.entities=[];this.background="#101a2b";this.camera=new Vec2()}
 add(o){const e=o instanceof Entity?o:new Entity(o);this.entities.push(e);return e}
 remove(id){this.entities=this.entities.filter(e=>e.id!==id)}
 find(id){return this.entities.find(e=>e.id===id)||null}
 clear(){this.entities=[]}
}
class Engine{
 constructor(canvas,o={}){if(!canvas||!canvas.getContext)throw Error("Foundry Engine requires a canvas.");this.canvas=canvas;this.ctx=canvas.getContext("2d");if(!this.ctx)throw Error("Canvas 2D unavailable.");this.width=o.width||960;this.height=o.height||540;this.pixelRatio=Math.min(root.devicePixelRatio||1,2);this.scene=new Scene();this.assets=new Map();this.tileSolids=[];this.physicsEnabled=!!o.physics;this.input=new Input(canvas,this.width,this.height);this.running=false;this.last=0;this.accumulator=0;this.step=1/60;this.maxFrame=.1;this._raf=0;this.onUpdate=o.onUpdate||null;this.onDraw=o.onDraw||null;this._resize=()=>this.resize();if(root.ResizeObserver){this.observer=new root.ResizeObserver(this._resize);this.observer.observe(canvas)}else root.addEventListener("resize",this._resize);this.resize()}
 resize(){const r=this.canvas.getBoundingClientRect(),cssW=Math.max(1,this.canvas.clientWidth||r.width||this.width),cssH=Math.max(1,this.canvas.clientHeight||r.height||this.height);this.canvas.width=Math.round(cssW*this.pixelRatio);this.canvas.height=Math.round(cssH*this.pixelRatio);this.scaleX=cssW/this.width;this.scaleY=cssH/this.height;this.ctx.setTransform(this.pixelRatio*this.scaleX,0,0,this.pixelRatio*this.scaleY,0,0);this.viewWidth=this.width;this.viewHeight=this.height}
 start(){if(this.running)return;this.running=true;this.last=0;this._raf=root.requestAnimationFrame(t=>this._frame(t))}
 stop(){this.running=false;if(this._raf)root.cancelAnimationFrame(this._raf);this._raf=0}
 _frame(t){if(!this.running)return;const now=t/1000;if(!this.last)this.last=now;const dt=Math.min(now-this.last,this.maxFrame);this.last=now;this.accumulator+=dt;while(this.accumulator>=this.step){this.update(this.step);this.accumulator-=this.step}this.render();this._raf=root.requestAnimationFrame(t=>this._frame(t))}
 loadImage(id,src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{this.assets.set(id,img);resolve(img)};img.onerror=()=>reject(new Error("Could not load image asset: "+id));img.src=src})}
 update(dt){if(this.onUpdate)this.onUpdate(dt,this);const all=this.scene.entities;for(const e of all){const a=e.animation;if(!a||a.playing===false)continue;const fps=Math.max(1,Math.min(60,Number(a.fps)||8)),count=Math.max(1,Number(a.frameCount)||1);e.animationElapsed=(e.animationElapsed||0)+dt;while(e.animationElapsed>=1/fps){e.animationElapsed-=1/fps;const frame=Math.max(0,Number(a.frame)||0)+1;if(frame>=count){if(a.loop!==false)a.frame=0;else{a.frame=count-1;a.playing=false;e.animationElapsed=0;break}}else a.frame=frame}}if(!this.physicsEnabled){for(const e of all){if(e.bodyType!=="dynamic"){e.x+=e.vx*dt;e.y+=e.vy*dt}}return}for(const e of all){if(e.bodyType!=="dynamic"){e.x+=e.vx*dt;e.y+=e.vy*dt;continue}e.grounded=false;e.vy+=980*e.gravityScale*dt;const others=all.filter(o=>o!==e&&o.solid).concat(this.tileSolids);e.x+=e.vx*dt;for(const o of others){if(this.collides(e,o)){if(e.vx>0)e.x=o.x-e.width;else if(e.vx<0)e.x=o.x+o.width;e.vx=0}}if(e.x<0){e.x=0;e.vx=0}if(e.x+e.width>this.width){e.x=this.width-e.width;e.vx=0}e.y+=e.vy*dt;for(const o of others){if(this.collides(e,o)){if(e.vy>0){e.y=o.y-e.height;e.grounded=true}else if(e.vy<0)e.y=o.y+o.height;e.vy=0}}if(e.y+e.height>this.height){e.y=this.height-e.height;e.vy=0;e.grounded=true}if(e.y<0){e.y=0;if(e.vy<0)e.vy=0}}}
 render(){const c=this.ctx,s=this.scene;c.clearRect(0,0,this.width,this.height);c.fillStyle=s.background;c.fillRect(0,0,this.width,this.height);c.save();c.translate(-s.camera.x,-s.camera.y);if(this.onBeforeDraw)this.onBeforeDraw(c,this);for(const e of s.entities.slice().sort((a,b)=>a.layer-b.layer)){if(!e.visible)continue;const img=e.sprite&&this.assets.get(e.sprite);if(img){const a=e.animation;if(a&&Number(a.frameWidth)>0&&Number(a.frameHeight)>0){const fw=Math.floor(a.frameWidth),fh=Math.floor(a.frameHeight),cols=Math.max(1,Math.floor(Number(a.columns)||Math.floor(img.width/fw)||1)),count=Math.max(1,Math.floor(Number(a.frameCount)||cols*Math.max(1,Math.floor(img.height/fh)||1))),frame=Math.min(count-1,Math.max(0,Math.floor(Number(a.frame)||0))),sx=(frame%cols)*fw,sy=Math.floor(frame/cols)*fh;if(sx+fw<=img.width&&sy+fh<=img.height)c.drawImage(img,sx,sy,fw,fh,e.x,e.y,e.width,e.height);else c.drawImage(img,e.x,e.y,e.width,e.height)}else c.drawImage(img,e.x,e.y,e.width,e.height);continue}c.fillStyle=e.color;if(e.shape==="circle"){c.beginPath();c.ellipse(e.x+e.width/2,e.y+e.height/2,e.width/2,e.height/2,0,0,Math.PI*2);c.fill()}else c.fillRect(e.x,e.y,e.width,e.height)}c.restore();if(this.onDraw)this.onDraw(c,this)}
 collides(a,b){return a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y}
 exportScene(){return{name:this.scene.name,background:this.scene.background,camera:{x:this.scene.camera.x,y:this.scene.camera.y},entities:this.scene.entities.map(e=>({...e}))}}
 loadScene(d){if(!d||!Array.isArray(d.entities))throw Error("Invalid scene data");this.scene=new Scene(d.name||"Scene");this.scene.background=d.background||"#101a2b";this.scene.camera.set(d.camera?.x||0,d.camera?.y||0);d.entities.forEach(e=>this.scene.add(e));return this.scene}
 destroy(){this.stop();this.input.destroy();this.assets.clear();this.observer?.disconnect();root.removeEventListener("resize",this._resize)}
}
root.FoundryEngine={VERSION,Vec2,Input,Entity,Scene,Engine,create:(canvas,o)=>new Engine(canvas,o)};
})(window);
