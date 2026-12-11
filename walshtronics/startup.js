// A short rising fifth with a soft pulse-wave edge and a bright octave.
function coinChime(audio) {
    if (audio?.state !== 'running' || document.hidden) return;
    const start = audio.currentTime + .005;
    const bus = audio.createGain();
    bus.connect(audio.destination);
    for (const [delay, pitch, length] of [[0, 784, .12], [.095, 1174.66, .37]]) {
        const at = start + delay;
        for (const [type, multiple, volume] of [
            ['triangle', 1, .105], ['square', 1, .025], ['sine', 2, .032]
        ]) {
            const osc = audio.createOscillator(), env = audio.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(pitch * multiple, at);
            env.gain.setValueAtTime(0, at);
            env.gain.linearRampToValueAtTime(volume, at+.004);
            env.gain.exponentialRampToValueAtTime(volume*.48, at+.047);
            env.gain.exponentialRampToValueAtTime(.0001, at+length);
            osc.connect(env).connect(bus);
            osc.start(at);
            osc.stop(at+length+.005);
        }
    }
    return () => bus.gain.setTargetAtTime(0, audio.currentTime, .005);
}

// Cast the header artwork once. The canvas paints a single complete frame
// per refresh, with no DOM layout or SVG attribute changes during motion.
function animateWordmark(sound) {
    const get = id => document.getElementById(id);
    const boot = get('boot'), app = get('app');
    if (!boot.hidden) return;
    const canvas = boot.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = new Path2D(get('brand-w').getAttribute('d'));
    const letters = new Path2D();
    for (const node of get('brand-letters').children) {
        const source = node.matches('use') ? document.querySelector(node.getAttribute('href')) : node;
        const offset = Number(node.getAttribute('x'));
        letters.addPath(new Path2D(source.getAttribute('d')),new DOMMatrix().translate(offset,0));
    }
    const dot = new Path2D();
    dot.arc(321.5,12.8,6.9,0,Math.PI*2);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = still ? 700 : 2800;
    const tempo = 1.32;
    const chimeAt = still ? 90 : 1440 * tempo;
    const colors = ['#f6bacd','#7189c9','#ffde99'];
    const clamp = x => Math.max(0,Math.min(1,x));
    const ease = u => u*u*(3-2*u);
    const mix = (a,b,u) => a+(b-a)*u;

    // Time, horizontal offset, tilt, width, height. Each contact is pinned
    // to the W's right foot, so the compression never pushes it through the i.
    const poses = [
        [0,158,0,1,1], [70,158,0,1,1], [146,168,0,1.075,.89],
        [230,84,0,1.24,.84], [320,-7,0,.90,1.09],
        [390,1,0,1.03,.97], [442,0,0,1,1],
        [518,-6,-5,1.18,.75], [575,0,-3,.88,1.16],
        [697,0,6,1.035,.97], [808,0,9,.94,1.08],
        [840,0,8,1,1], [874,0,8,1.2,.72],
        [925,0,7,.90,1.14], [1068,0,-5,1.03,.98],
        [1180,0,-3,.94,1.08], [1220,0,0,1,1],
        [1256,-5,0,1.16,.8], [1315,0,0,.95,1.06],
        [1360,0,0,1.02,.98], [1400,0,0,1,1]
    ];
    function pose(t) {
        let i = 1;
        while (i < poses.length-1 && poses[i][0] < t) i++;
        const a = poses[i-1], b = poses[i];
        const u = clamp((t-a[0])/(b[0]-a[0]));
        // Continuous velocity through the fastest part of the dash.
        const speed = row => row[0] === 230 ? -1.65 : 0;
        const x = mix(a[1],b[1],ease(u)) + (b[0]-a[0])*u*(1-u)*
            ((1-u)*speed(a)-u*speed(b));
        return [x,...[2,3,4].map(j=>mix(a[j],b[j],ease(u)))];
    }
    // A few pixel-sized glints echo the plus and minus on the app icon.
    function glint(x,y,unit,ink,plus) {
        ctx.fillStyle = ink;
        ctx.fillRect(x-2.5*unit,y-unit/2,5*unit,unit);
        if (plus) ctx.fillRect(x-unit/2,y-2.5*unit,unit,5*unit);
    }
    function draw(time) {
        const t = still ? 1900 : time / tempo;
        const phase = (start,end) => clamp((t-start)/(end-start));
        const soft = (a,b) => ease(phase(a,b));
        ctx.clearRect(-19,-150,433,366);
        ctx.fillStyle = '#000';
        if (t >= 1400) {
            if (t < 1810) {
                const left = mix(-127,415,phase(1400,1810));
                const shine = ctx.createLinearGradient(left,0,left+108,32);
                ['#000','#242d55',colors[1],colors[1],colors[2],'#fff9e6',
                    colors[2],colors[0],colors[0],'#622f52','#000'].forEach((color,i)=>shine.addColorStop(i/10,color));
                ctx.fillStyle = shine;
            }
            ctx.fill(w); ctx.fill(letters,'evenodd'); ctx.fill(dot);
            if (t > 1650 && t < 1850) {
                const flash = soft(1650,1710)*(1-soft(1710,1850));
                glint(332,-2,3.9*flash,colors[2],true);
                glint(345,7,1.95*flash,colors[0],true);
            }
            return;
        }
        let [x,angle,sx,sy] = pose(t);
        const edge = 64+333*soft(309,492);
        if (t > 147 && t < 497) {
            const fade = soft(147,206)*(1-soft(441,497));
            ctx.save();
            ctx.globalAlpha = fade;
            ctx.lineWidth = 11.5;
            ctx.lineCap = 'butt';
            colors.forEach((color,i)=>{
                const h = 22+i*11;
                const inner = x+47+(21-(52+(h-59)/sy)*21/52)*sx;
                const start = mix(inner,Math.max(inner,edge+2),soft(309,352));
                const end = 244+150*soft(199,421)-[19,0,34][i]*(1-soft(375,480));
                ctx.beginPath(); ctx.moveTo(start,h);
                ctx.lineTo(start+Math.max(0,end-start)*fade,h);
                ctx.strokeStyle = color; ctx.stroke();
                ctx.fillStyle = color;
                ctx.fillRect(end-.4,h-3.5,4,7);
                if (end-start > 38) ctx.fillRect(end+8,h-2,4,4);
            });
            ctx.restore();
        }
        ctx.save();
        ctx.beginPath(); ctx.rect(0,0,edge,68); ctx.clip();
        ctx.fill(letters,'evenodd'); ctx.restore();

        // The jumps follow parabolas. The return travels a little farther
        // vertically, so it gets a longer fall and a small rebound.
        const out = phase(533,840), back = phase(889,1220);
        const travel = u => .16*u+.84*ease(u);
        const arc = (u,height) => 4*height*u*(1-u);
        x += 274.5*(travel(out)-travel(back));
        const y = -37.5*(out-back)-arc(out,72)-arc(back,81)-arc(phase(1270,1350),4);
        ctx.save();
        ctx.translate(47+x,59+y); ctx.rotate(angle*Math.PI/180);
        ctx.scale(sx,sy); ctx.translate(-47,-59);
        ctx.fill(w); ctx.restore();
        if (t > 952 && t < 1192) {
            const spread = 1-Math.pow(1-phase(952,1192),3);
            const size = soft(952,1006)*(1-soft(1064,1192));
            ctx.save();
            glint(331+24*spread,10-27*spread,3.2*size,colors[2],true);
            glint(332+34*spread,12-10*spread,2.6*size,colors[0],false);
            glint(318-16*spread,5-32*spread,2.1*size,colors[1],true);
            ctx.restore();
        }
        if (t > 925) {
            const lift = phase(925,1128);
            const rise = arc(lift,28)+arc(phase(1128,1220),6)+arc(phase(1220,1270),1.5);
            const squash = .24*(soft(1108,1128)-soft(1128,1160))-.18*(soft(925,960)-soft(960,1010));
            const size = soft(925,968);
            ctx.save();
            ctx.translate(321.5,19.7+8*(1-lift)-rise);
            ctx.scale(size*(1+squash),size*(1-squash));
            ctx.translate(-321.5,-19.7); ctx.fill(dot); ctx.restore();
        }
    }
    let frame, origin, settled = still, chimed = false, quiet;
    function closeBoot() {
        cancelAnimationFrame(frame);
        quiet?.();
        boot.hidden = true;
        app.inert = false;
        boot.onclick = boot.onkeydown = null;
    }
    function tick(now) {
        origin ??= now;
        const elapsed = now-origin;
        if (elapsed >= duration) return closeBoot();
        if (!settled) { draw(elapsed); settled = elapsed >= 1850 * tempo; }
        if (!chimed && elapsed >= chimeAt) {
            chimed = true;
            if (elapsed < chimeAt + 100) {
                try { quiet = coinChime(sound); } catch { /* Keep animating silently. */ }
            }
        }
        if (elapsed > duration-110) boot.style.opacity = ease((duration-elapsed)/110);
        frame = requestAnimationFrame(tick);
    }
    boot.style.opacity = 1;
    boot.hidden = false;
    app.inert = true;
    const scale = Math.min(4,canvas.getBoundingClientRect().width*devicePixelRatio/431);
    canvas.width = Math.ceil(431*scale);
    canvas.height = Math.ceil(364*scale);
    ctx.setTransform(scale,0,0,scale,18*scale,149*scale);
    draw(0);
    boot.onclick = closeBoot;
    boot.onkeydown = event => {
        if (['Enter',' ','Escape'].includes(event.key)) {
            event.preventDefault();
            closeBoot();
        }
    };
    frame = requestAnimationFrame(tick);
}
