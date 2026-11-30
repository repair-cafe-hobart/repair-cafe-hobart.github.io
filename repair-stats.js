(function () {
  'use strict';
  const container = document.getElementById('repair-statistics');
  if (!container) return;
  const status = document.getElementById('repair-stats-status');
  let busy = false;
  function period() {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone:'Australia/Hobart', year:'numeric',month:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));
    return {month:parts.year+'-'+parts.month,year:parts.year};
  }
  function unavailable() {
    container.querySelectorAll('[data-repair-stat]').forEach(el=>{el.textContent='—';});
    status.textContent='Statistics are temporarily unavailable. Please check back shortly.';
  }
  async function refresh() {
    if (busy) return;
    busy = true;
    let script, timer;
    try {
      const response = await fetch('repair-stats-config.json', {cache:'no-store',signal:AbortSignal.timeout(15000)});
      if (!response.ok) throw Error('Configuration unavailable');
      const config = await response.json();
      const url = new URL(config.url);
      if (url.protocol !== 'https:' || url.hostname !== 'script.google.com' || !/^\/macros\/s\/[^/]+\/exec$/.test(url.pathname)) throw Error('Invalid feed URL');
      const data = await new Promise((resolve,reject)=>{
        window.rchStatsReceive = resolve;
        script = document.createElement('script');
        url.searchParams.set('callback','rchStatsReceive');
        url.searchParams.set('_',Date.now());
        script.src=url.href;
        script.onerror=()=>reject(Error('Feed unavailable'));
        timer=setTimeout(()=>reject(Error('Feed timeout')),25000);
        document.head.append(script);
      });
      const current = period();
      if (!data || data.error || data.yearKey!==current.year ||
          !['year','all'].every(key=>Number.isSafeInteger(data[key])&&data[key]>=0) ||
          data.year>data.all || !/^\\d{4}-\\d{2}-\\d{2}$/.test(data.asOf||'')) throw Error('Invalid totals');
      container.querySelector('[data-repair-stat="year"]').textContent=data.year.toLocaleString('en-AU');
      container.querySelector('[data-repair-stat="all"]').textContent=data.all.toLocaleString('en-AU');
      const lastSession = container.querySelector('[data-repair-stat="lastSession"]');
      const date = new Date(data.asOf+'T12:00:00Z');
      if (Number.isSafeInteger(data.lastSession) && data.lastSession>=0 && data.lastSession<=data.all) {
        lastSession.textContent=data.lastSession.toLocaleString('en-AU');
        status.textContent='Last session recorded on '+date.toLocaleDateString('en-AU',{timeZone:'Australia/Hobart',day:'numeric',month:'long',year:'numeric'})+'. Totals update automatically.';
      } else {
        lastSession.textContent='—';
        status.textContent='The Last Session total is not available yet. The statistics feed needs an update.';
      }
    } catch (error) {
      unavailable();
    } finally {
      clearTimeout(timer);
      if (script) script.remove();
      window.rchStatsReceive=()=>{};
      busy=false;
    }
  }
  refresh();
  setInterval(refresh,300000);
  document.addEventListener('visibilitychange',()=>{if (!document.hidden) refresh();});
})();