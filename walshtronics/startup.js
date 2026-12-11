// All parts share one clock, including the leading edge of the ink.
function animateWordmark() {
    const get = id => document.getElementById(id);
    const boot = get('boot'), app = get('app');
    if (!boot.hidden) return;
    const w = get('jump-w'), dot = get('pop-dot'), motion = get('logo-motion');
    const strokes = Array.from(get('ribbons').children);
    const reveal = get('reveal').firstElementChild;
    const finished = get('finished'), gloss = get('gloss');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = still ? 700 : 5000;
    const clamp = x => Math.max(0, Math.min(1,x));
    const ease = x => x*x*(3-2*x);
    const set = (node, key, value) => node.setAttribute(key, value);
    function pose(node, x, y, angle, sx, sy, cx, cy) {
        set(node,'transform','translate('+(cx+x)+' '+(cy+y)+') rotate('+angle+') scale('+sx+' '+sy+') translate('+(-cx)+' '+(-cy)+')');
    }
    let frame, origin;
    function closeBoot() {
        cancelAnimationFrame(frame);
        boot.hidden = true;
        app.inert = false;
        boot.onclick = boot.onkeydown = null;
    }
    function draw(t) {
        const phase = (start, length) => clamp((t-start)/length);
        const smooth = (start, length) => ease(phase(start,length));
        boot.style.opacity = 1-smooth(duration-180,180);
        if (still || t >= 3650) {
            set(motion,'visibility','hidden');
            set(finished,'visibility','visible');
            set(gloss,'gradientTransform','translate('+(-142+580*(still ? 0 : smooth(3650,850)))+' 0)');
            return;
        }
        set(motion,'visibility','visible');
        set(finished,'visibility','hidden');
        const pull = smooth(360,625);
        let x = 158+9*smooth(195,165)-170*pull+3*smooth(985,150);
        let y = 0, angle = 0;
        let squash = .07*smooth(195,165)-.12*smooth(360,185)+.05*smooth(545,440);
        if (t < 1420) {
            const edge = 64+333*smooth(915,480);
            set(reveal,'width',edge);
            const strength = smooth(380,205)*(1-smooth(1170,235));
            set(get('ribbons'),'opacity',strength);
            strokes.forEach((path,i) => {
                // Tuck the round caps into the slanted leg of the moving W.
                const h = 22+11*i;
                const anchor = x+61-i*4.2;
                const start = anchor+Math.max(0,edge+2-anchor)*smooth(915,90);
                const end = Math.max(start,Math.min(399,233+161*smooth(630,625))- [17,0,30][i]*(1-smooth(1080,240)));
                set(path,'d','M'+start+' '+h+' H'+(start+(end-start)*strength));
            });
        } else {
            set(reveal,'width',395);
            set(get('ribbons'),'opacity',0);
        }
        const out = phase(1590,820), back = phase(2510,885);
        x += 274.5*(ease(out)-ease(back));
        y = -37.5*(out-back)-354*out*(1-out)-381*back*(1-back);
        angle = 9*(smooth(2220,190)-smooth(2510,185))+10*Math.sin(2*Math.PI*out)-12*Math.sin(2*Math.PI*back);
        squash += .20*smooth(1380,165)-.29*smooth(1545,135)+.09*smooth(1680,190)
            +.21*smooth(2410,64)-.29*smooth(2474,110)+.08*smooth(2584,165)
            +.16*smooth(3395,72)-.20*smooth(3467,86)+.04*smooth(3553,95);
        pose(w,x,y,angle,1+squash*.72,1-squash,47,59);
        const pop = phase(2510,525), bounce = phase(3035,272);
        const size = smooth(2510,105);
        const squish = .18*(smooth(3000,45)-smooth(3045,65));
        pose(dot,0,10*(1-pop)-131*pop*(1-pop)-24*bounce*(1-bounce),0,
            size*(1+squish),size*(1-squish),321.5,12.8);
    }
    function tick(now) {
        origin ??= now;
        const elapsed = now-origin;
        if (elapsed >= duration) return closeBoot();
        draw(elapsed);
        frame = requestAnimationFrame(tick);
    }
    draw(0);
    boot.hidden = false;
    app.inert = true;
    boot.onclick = closeBoot;
    boot.onkeydown = event => {
        if (['Enter',' ','Escape'].includes(event.key)) {
            event.preventDefault();
            closeBoot();
        }
    };
    frame = requestAnimationFrame(tick);
}
