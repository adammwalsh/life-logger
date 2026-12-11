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
    const duration = still ? 700 : 2580;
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
    // Short, overlapping squeezes. A positive value compresses the letter
    // against the baseline and a negative value stretches it on takeoff.
    function draw(t) {
        const phase = (start, length) => clamp((t-start)/length);
        const smooth = (start, length) => ease(phase(start,length));
        const pulse = (a,peak,b) => smooth(a,peak-a)-smooth(peak,b-peak);
        boot.style.opacity = 1-smooth(duration-135,135);
        if (still || t >= 1830) {
            set(motion,'visibility','hidden');
            set(finished,'visibility','visible');
            const sweep = still ? 0 : phase(1830,405);
            set(gloss,'gradientTransform','translate('+(-142+580*sweep)+' 0)');
            return;
        }
        set(motion,'visibility','visible');
        set(finished,'visibility','hidden');

        // Wind up, dash and rebound. Keep the stripes inside the sloping
        // stroke even as its width changes under acceleration.
        const dash = smooth(204,267);
        let x = 158+13*smooth(82,122)-178*dash+7*smooth(471,110);
        let squash = .16*pulse(76,183,249)+.135*pulse(204,331,445)
            -.115*pulse(391,465,536)+.06*pulse(485,540,604);
        if (t < 690) {
            const edge = 64+333*smooth(450,225);
            set(reveal,'width',edge);
            const strength = smooth(209,87)*(1-smooth(587,94));
            set(get('ribbons'),'opacity',strength);
            strokes.forEach((path,i) => {
                const h = 22+11*i;
                const localY = 59+(h-59)/(1-squash);
                const anchor = x+47+(74-(localY-7)*21/52-6-47)*(1+squash*.83);
                const start = anchor+Math.max(0,edge+2-anchor)*smooth(450,53);
                const tip = 240+154*smooth(307,291)-[19,0,34][i]*(1-smooth(516,137));
                const end = start+Math.max(0,tip-start)*strength;
                set(path,'d','M'+start+' '+h+' H'+end);
            });
        } else {
            set(reveal,'width',395);
            set(get('ribbons'),'opacity',0);
        }

        // Faster through the middle of each arc, with some horizontal
        // speed left at impact. Pivot on the foot that taps the i.
        const out = phase(744,404), back = phase(1220,440);
        const travel = u => .32*u+.68*ease(u);
        x += 274.5*(travel(out)-travel(back))-5*pulse(594,716,812)
            -6*pulse(1640,1702,1750);
        const y = -37.5*(out-back)-297*out*(1-out)-324*back*(1-back)
            -5*pulse(1704,1747,1798);
        const angle = -6*pulse(600,718,816)+15*Math.sin(2*Math.PI*out)
            +10*pulse(1040,1148,1295)-15*Math.sin(2*Math.PI*back);
        squash += .29*pulse(600,722,792)-.19*pulse(746,799,924)
            +.29*pulse(1148,1190,1252)-.17*pulse(1215,1269,1378)
            +.24*pulse(1660,1702,1747)-.085*pulse(1704,1747,1795)
            +.035*pulse(1754,1796,1829);
        pose(w,x,y,angle,1+squash*.83,1-squash,47,59);

        // Wait for the W to clear the stem, then spring into two smaller hops.
        const pop = phase(1260,267), bounce = phase(1527,135), tap = phase(1662,82);
        const size = smooth(1260,47);
        const squish = -.27*pulse(1260,1308,1377)+.30*pulse(1503,1527,1565)
            +.13*pulse(1640,1662,1695);
        const height = 9*(1-pop)-129*pop*(1-pop)-35*bounce*(1-bounce)-9*tap*(1-tap);
        pose(dot,0,height+6.9*squish,0,size*(1+squish),size*(1-squish),321.5,12.8);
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
