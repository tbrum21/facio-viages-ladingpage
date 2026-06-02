/* ============================================================
   FACIO VIAGENS — scroll engine
   Two scroll-scrubbed photographic sequences (real video frames):
     • hero  : janela/   — cabin -> approach window -> out into the clouds
     • aisle : corredor/ — walking forward down the aisle
   Plus nav solidify, content reveals, floating WhatsApp.
   ============================================================ */
(function(){
  "use strict";
  var clamp = function(v,a,b){return v<a?a:v>b?b:v;};
  var lerp  = function(a,b,t){return a+(b-a)*t;};
  var easeOut = function(t){return 1-Math.pow(1-t,3);};

  // ---- reusable scroll-scrubbed frame sequence drawn to a canvas ----
  function makeSequence(opts){
    var canvas = document.getElementById(opts.canvasId);
    var ctx = canvas ? canvas.getContext('2d') : null;
    var count = opts.count, dir = opts.dir;
    var loader = opts.loaderId ? document.getElementById(opts.loaderId) : null;
    var frames = new Array(count), loaded = 0, lastDrawn = -1;

    function pad3(n){ return ('000'+n).slice(-3); }
    function isReady(i){ var im=frames[i]; return im && im.complete && im.naturalWidth>0; }
    function nearest(idx){
      if(isReady(idx)) return idx;
      for(var d=1; d<count; d++){
        if(idx-d>=0 && isReady(idx-d)) return idx-d;
        if(idx+d<count && isReady(idx+d)) return idx+d;
      }
      return -1;
    }
    function drawIndex(idx, force){
      if(!ctx) return;
      if(idx===lastDrawn && !force) return;
      var use = nearest(idx);
      if(use<0) return;
      var im = frames[use];
      var cw=canvas.width, ch=canvas.height, iw=im.naturalWidth, ih=im.naturalHeight;
      var s=Math.max(cw/iw, ch/ih);
      var w=iw*s, h=ih*s;
      ctx.drawImage(im, (cw-w)/2, (ch-h)/2, w, h);
      lastDrawn = idx;
    }
    function draw(p){ drawIndex(Math.round(clamp(p,0,1)*(count-1)), false); }
    function size(){
      if(!canvas) return;
      var dpr = Math.min(window.devicePixelRatio||1, 2);
      canvas.width  = Math.round(canvas.clientWidth*dpr);
      canvas.height = Math.round(canvas.clientHeight*dpr);
      if(lastDrawn>=0) drawIndex(lastDrawn, true);
    }
    function preload(){
      for(var i=0;i<count;i++){
        (function(i){
          var im = new Image();
          im.onload = function(){
            loaded++;
            if(loader){
              var bar = loader.querySelector('i');
              if(bar) bar.style.width = Math.round(loaded/count*100)+'%';
              if(loaded>=count) loader.style.opacity = '0';
            }
            if(lastDrawn<0) drawIndex(0, true);
          };
          im.src = dir + pad3(i+1) + '.jpg';
          frames[i] = im;
        })(i);
      }
    }
    return { ready:function(){return !!(canvas&&ctx);}, draw:draw, size:size, preload:preload };
  }

  // ---- progress of a pinned section ----
  function sectionProgress(sec){
    var rect = sec.getBoundingClientRect();
    var total = sec.offsetHeight - window.innerHeight;
    if(total<=0) return 0;
    return clamp(-rect.top/total,0,1);
  }

  // ---- elements ----
  var hero = document.querySelector('.hero');
  var heroCopy = document.querySelector('.hero-copy');
  var scrollCue = document.querySelector('.scroll-cue');

  var aisle = document.querySelector('.aisle');
  var aisleLines = [].slice.call(document.querySelectorAll('.aisle-copy .line'));

  var nav = document.querySelector('.nav');
  var waFloat = document.querySelector('.wa-float');

  var heroSeq  = makeSequence({canvasId:'heroCanvas',  dir:'janela/frame-',   count:240, loaderId:'heroLoader'});
  var aisleSeq = makeSequence({canvasId:'aisleCanvas', dir:'corredor/frame-', count:240, loaderId:'aisleLoader'});

  var heroS = 0, aisleS = 0;

  function applyHero(p){
    heroSeq.draw(p);
    if(heroCopy){
      var hc = clamp(p/0.32,0,1);
      heroCopy.style.opacity = (1-hc).toFixed(3);
      heroCopy.style.transform = 'scale('+lerp(1,1.12,hc)+')';
    }
    if(scrollCue){ scrollCue.style.opacity = (1-clamp(p/0.1,0,1)).toFixed(3); }
  }

  function applyAisle(p){
    aisleSeq.draw(p);
    // three captions cross-fade in sequence as we walk forward
    aisleLines.forEach(function(line,i){
      var start = i*0.26 + 0.06;
      var seg = clamp((p-start)/0.18,0,1);
      var out = clamp((p-(start+0.20))/0.12,0,1);
      line.style.opacity = (seg*(1-out)).toFixed(3);
      line.style.transform = 'translateY('+lerp(26,0,easeOut(seg))+'px)';
    });
  }

  function frame(){
    if(!window.__frozen){
      if(hero){
        var hp = sectionProgress(hero);
        heroS = lerp(heroS, hp, 0.2);
        if(Math.abs(heroS-hp)<0.0004) heroS=hp;
        applyHero(heroS);
      }
      if(aisle){
        var ap = sectionProgress(aisle);
        aisleS = lerp(aisleS, ap, 0.2);
        if(Math.abs(aisleS-ap)<0.0004) aisleS=ap;
        applyAisle(aisleS);
      }
    }
    requestAnimationFrame(frame);
  }

  // debug seek hooks (freeze rAF, apply a given progress)
  window.__seekHero  = function(p){ window.__frozen=true; applyHero(p); };
  window.__seekAisle = function(p){ window.__frozen=true; applyAisle(p); };
  window.__unfreeze  = function(){ window.__frozen=false; };

  // nav + floating WhatsApp appear after the hero
  function onScroll(){
    var y = window.scrollY||window.pageYOffset;
    if(nav) nav.classList.toggle('solid', y > window.innerHeight*0.7);
    if(waFloat) waFloat.classList.toggle('show', y > window.innerHeight*1.2);
  }

  // content reveals
  function initReveals(){
    var els=[].slice.call(document.querySelectorAll('.reveal'));
    if(!('IntersectionObserver' in window)){els.forEach(function(e){e.classList.add('in');});return;}
    var io=new IntersectionObserver(function(ents){
      ents.forEach(function(en){ if(en.isIntersecting){en.target.classList.add('in'); io.unobserve(en.target);} });
    },{threshold:0.16});
    els.forEach(function(e){io.observe(e);});
  }

  // ---- init ----
  if(heroSeq.ready()){ heroSeq.size(); heroSeq.preload(); }
  if(aisleSeq.ready()){ aisleSeq.size(); aisleSeq.preload(); }
  window.addEventListener('resize', function(){ heroSeq.size(); aisleSeq.size(); });
  initReveals();
  window.addEventListener('scroll', onScroll, {passive:true});
  onScroll();
  requestAnimationFrame(frame);
})();
