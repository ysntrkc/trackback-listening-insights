import React, { useEffect, useRef } from 'react';
import '../styles/ViewportDebug.css';

const px = (value) => Number(value.toFixed(2));

function ViewportDebug({ showNav }) {
  const readout = useRef(null);
  const dynamicProbe = useRef(null);
  const smallProbe = useRef(null);

  useEffect(() => {
    const vv = window.visualViewport;
    const panel = readout.current;
    const dynamic = dynamicProbe.current;
    const small = smallProbe.current;
    const nav = showNav ? document.querySelector('.nav-links') : null;
    let frame;

    function update() {
      frame = undefined;
      const layout = document.documentElement.clientHeight;
      const visualBottom = vv ? vv.height + vv.offsetTop : null;
      const tabs = nav?.getBoundingClientRect();
      panel.textContent = [
        'Viewport (CSS px)',
        `innerHeight: ${window.innerHeight}`,
        `clientHeight: ${layout}`,
        vv
          ? `visualViewport: ${px(vv.height)} + ${px(vv.offsetTop)} = ${px(visualBottom)}`
          : 'visualViewport: unavailable',
        `scale: ${vv ? px(vv.scale) : '—'}`,
        `100dvh: ${dynamic ? px(dynamic.getBoundingClientRect().height) : 'unsupported'}`,
        `100svh: ${small ? px(small.getBoundingClientRect().height) : 'unsupported'}`,
        `layout − visual bottom: ${vv ? px(layout - visualBottom) : '—'}`,
        tabs ? `nav top/bottom: ${px(tabs.top)} / ${px(tabs.bottom)}` : 'nav: —',
      ].join('\n');
    }

    function schedule() {
      if (frame === undefined) frame = window.requestAnimationFrame(update);
    }

    update();
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, { passive: true });
    vv?.addEventListener('resize', schedule);
    vv?.addEventListener('scroll', schedule);
    // The CSS viewport units can change independently of a window resize.
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
    for (const target of [dynamic, small, nav]) {
      if (target) observer?.observe(target);
    }

    return () => {
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule);
      vv?.removeEventListener('resize', schedule);
      vv?.removeEventListener('scroll', schedule);
      observer?.disconnect();
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, [showNav]);

  return (
    <>
      <pre className="viewport-debug" ref={readout} aria-hidden="true" />
      {window.CSS?.supports('height', '100dvh') && (
        <span className="viewport-debug-probe" ref={dynamicProbe} style={{ height: '100dvh' }} aria-hidden="true" />
      )}
      {window.CSS?.supports('height', '100svh') && (
        <span className="viewport-debug-probe" ref={smallProbe} style={{ height: '100svh' }} aria-hidden="true" />
      )}
    </>
  );
}

export default ViewportDebug;
