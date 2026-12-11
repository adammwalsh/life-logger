// All positions use the coordinates of the approved 395 × 67 wordmark.
async function animateWordmark() {
    const boot = document.getElementById('boot');
    const app = document.getElementById('app');
    const find = name => boot.querySelector('[data-part="' + name + '"]');
    boot.hidden = false;
    app.inert = true;
    boot.classList.remove('ready');
    const running = [];
    let skipped = false;
    function skip() {
        skipped = true;
        for (const motion of running) motion.finish();
        boot.hidden = true;
        app.inert = false;
    }
    boot.onclick = skip;
    boot.onkeydown = event => {
        if (['Enter',' ','Escape'].includes(event.key)) {
            event.preventDefault();
            skip();
        }
    };
    function animate(element, frames, duration, delay = 0, easing = 'linear') {
        const motion = element.animate(frames, { duration, delay, easing, fill: 'both' });
        running.push(motion);
        return motion.finished;
    }
    function flight(element, from, to, height, duration, delay, lean) {
        const frames = Array.from({length: 41}, (_, i) => {
            const t = i / 40;
            const ease = t * t * (3 - 2 * t);
            const x = from[0] + (to[0] - from[0]) * ease;
            const y = from[1] + (to[1] - from[1]) * t - 4 * height * t * (1 - t);
            const angle = lean * Math.sin(2 * Math.PI * t);
            return { transform: `translate(${x}px, ${y}px) rotate(${angle}deg)` };
        });
        return animate(element, frames, duration, delay);
    }
    const move = find('flight'), body = find('body'), dot = find('dot');
    try {
        await Promise.all(Array.from(boot.querySelectorAll('image')).map(img => {
            const asset = new Image();
            asset.src = img.getAttribute('href');
            return asset.decode().catch(() => {});
        }));
        if (skipped) return;
        boot.classList.add('ready');
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
            await animate(boot, [{opacity:1},{opacity:1}], 700);
        } else {
            const curtain = find('curtain'), gleam = find('gleam'), trail = find('trail');
            // Start on the right. The letters emerge behind the trailing edge of the W.
            const sweep = 'cubic-bezier(.55,.015,.15,1)';
            // The clip edge and the trails track the same eased flight as the ink.
            const track = (offset) => [
                {transform:`translateX(${157 + offset}px)`, easing:'ease-out'},
                {transform:`translateX(${163 + offset}px)`, offset:.22, easing:sweep},
                {transform:`translateX(${offset - 3}px)`, offset:.87, easing:'ease-out'},
                {transform:`translateX(${offset}px)`}
            ];
            animate(move, track(0), 970, 260);
            animate(curtain, [{transform:'translateX(395px)'},{transform:'translateX(64px)'}],750,450,'ease-in-out');
            animate(trail, track(0), 970, 260);
            animate(trail,[{opacity:0},{opacity:.95,offset:.36},{opacity:.85,offset:.70},{opacity:0}],750,450);
            // Keep the landing shoe aligned with the top of the i stem (x322, y22).
            flight(find('outbound'),[0,0],[273,-36],85,740,1680,13);
            flight(find('return'),[0,0],[-273,36],92,870,2530,-15);
            animate(body,[
                {transform:'scale(1,1)'},
                {transform:'scale(1.13,.77)',offset:.12},
                {transform:'scale(.92,1.12)',offset:.23},
                {transform:'scale(1,1)',offset:.62},
                {transform:'scale(1,1)',offset:.81},
                {transform:'scale(1.19,.69)',offset:.87},
                {transform:'scale(.94,1.1)',offset:.97},
                {transform:'scale(1,1)'}
            ],1040,1500);
            animate(find('settle'),[{transform:'scale(1,1)'},{transform:'scale(1.13,.85)',offset:.3},{transform:'scale(.98,1.04)',offset:.7},{transform:'scale(1,1)'} ],240,3400);
            animate(dot,[{opacity:0,transform:'translateY(12px) scale(.35)'},{opacity:1,offset:.10},
                {transform:'translateY(-29px) scale(1.04)',offset:.43},{transform:'translateY(1px) scale(1,.87)',offset:.78},
                {transform:'translateY(-4px)',offset:.91},{opacity:1,transform:'none'}],980,2420,'ease-out');
            animate(gleam,[{transform:'translateX(-100px)'},{transform:'translateX(460px)'}],830,3650,'ease-in-out');
            await animate(boot,[{opacity:1},{opacity:0}],180,4820);
        }
    } finally {
        boot.hidden = true;
        app.inert = false;
        boot.onclick = boot.onkeydown = null;
        running.forEach(motion => motion.cancel());
    }
}
