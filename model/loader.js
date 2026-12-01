/* Загрузка 3D-модели: геометрия и сети приходят с сервера кабинета только для совета дома; кэш — IndexedDB браузера.
   Прогресс: этапы, полоса, полученные МБ и время. */
(function(){
  if (window.top !== window.self) document.documentElement.classList.add('embedded');
  const css = `#loading .lp{width:min(420px,90%);margin-top:14px;display:grid;gap:10px;text-align:left}
#loading .lp-bar{position:relative;height:8px;border-radius:99px;background:#E2E6EB;overflow:hidden}
#loading .lp-bar i{position:absolute;left:0;top:0;bottom:0;width:0;border-radius:99px;background:#1F6F69;transition:width .3s ease}
#loading .lp-bar.ind i{width:30%!important;animation:lp-run 1.2s ease-in-out infinite}
@keyframes lp-run{0%{left:-30%}100%{left:100%}}
#loading .lp-meta{display:flex;justify-content:space-between;font:500 11.5px 'IBM Plex Mono',ui-monospace,monospace;color:#5A6370}
#loading .lp-steps{list-style:none;margin:2px 0 0;padding:0;display:grid;gap:7px}
#loading .lp-steps li{display:flex;align-items:center;gap:9px;font-size:13px;color:#8B94A1}
#loading .lp-steps li::before{content:'';width:15px;height:15px;flex:none;border-radius:50%;border:2px solid #D3D8DE;box-sizing:border-box}
#loading .lp-steps li.s-run{color:#171C22;font-weight:600}
#loading .lp-steps li.s-run::before{border-color:#1F6F69;border-right-color:transparent;animation:lp-spin .8s linear infinite}
#loading .lp-steps li.s-done{color:#5A6370}
#loading .lp-steps li.s-done::before{border:none;background:#1F6F69 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='white' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m4.5 8.3 2.3 2.2 4.7-5'/%3E%3C/svg%3E") center/15px no-repeat}
#loading .lp-steps li.s-fail{color:#B42318}#loading .lp-steps li.s-fail::before{border-color:#B42318}
#loading .lp-steps li small{margin-left:auto;font:500 11px 'IBM Plex Mono',ui-monospace,monospace;color:#8B94A1}
#loading .lp-note{font-size:12px;color:#5A6370;margin:0;min-height:1em}
@keyframes lp-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){#loading .lp-bar.ind i,#loading .lp-steps li.s-run::before{animation:none}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const lt = document.getElementById('loadtext');
  const steps = ['Проверка доступа и версии модели', 'Загрузка геометрии и сетей', 'Сохранение в памяти браузера', 'Построение 3D-сцены'];
  lt.insertAdjacentHTML('afterend', `<div class="lp" role="status" aria-live="polite"><div class="lp-bar ind" id="lpBar"><i></i></div><div class="lp-meta"><span id="lpL">Подключаемся…</span><span id="lpR"></span></div><ul class="lp-steps">${steps.map((t, i) => `<li id="lpS${i}">${t}<small></small></li>`).join('')}</ul><p class="lp-note" id="lpN"></p></div>`);
  const $ = id => document.getElementById(id);
  const say = t => { lt.textContent = t; };
  const step = (i, s, x) => { const li = $('lpS' + i); li.className = 's-' + s; if (x != null) li.querySelector('small').textContent = x; };
  let w = 0;
  const bar = f => { const b = $('lpBar'); if (f == null) { b.classList.add('ind'); return; } b.classList.remove('ind'); w = Math.max(w, Math.min(1, f)); b.firstElementChild.style.width = (w * 100).toFixed(1) + '%'; $('lpR').textContent = Math.round(w * 100) + ' %'; };
  const left = t => { $('lpL').textContent = t; };
  const note = t => { $('lpN').textContent = t || ''; };
  const mb = b => (b / 1048576).toFixed(1).replace('.', ',') + ' МБ';
  const sec = ms => (ms / 1000).toFixed(1).replace('.', ',') + ' с';
  let tick = null;
  const wait = (label, usual) => { clearInterval(tick); const s0 = Date.now(); const up = () => { const s = Math.round((Date.now() - s0) / 1000); left(label + (s ? ' · ' + s + ' с' : '')); $('lpR').textContent = usual ? 'обычно до ' + usual + ' с' : ''; if (usual && s > usual * 1.6) note('Сервер отвечает дольше обычного — подождите ещё немного.'); }; up(); tick = setInterval(up, 1000); };
  const stop = () => clearInterval(tick);
  const fail = (i, t) => { stop(); step(i, 'fail'); say('Модель не открылась'); note(t);
    const n = $('lpN'); if (n && !n.nextElementSibling) n.insertAdjacentHTML('afterend', '<button type="button" id="lpRetry" style="justify-self:start;padding:8px 14px;border-radius:10px;border:1px solid #1F6F69;background:#fff;color:#1F6F69;font:600 13px Inter,system-ui,sans-serif;cursor:pointer">Повторить</button>');
    const rb = $('lpRetry'); if (rb) rb.onclick = () => location.reload(); };
  const db = () => new Promise((ok, no) => { const r = indexedDB.open('dom9-model', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const idbGet = async k => { try { const d = await db(); return await new Promise(ok => { const q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); }); } catch (e) { return null; } };
  const idbDel = async k => { try { const d = await db(); d.transaction('kv', 'readwrite').objectStore('kv').delete(k); } catch (e) {} };
  const idbSet = async (k, v) => { try { const d = await db(); await new Promise(ok => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = ok; t.onerror = ok; t.onabort = ok; }); } catch (e) {} };
  const rec = (k, d) => { try { return +(localStorage.getItem('dom9.model.' + k) || 0) || d; } catch (e) { return d; } };
  const mem = (k, v) => { try { localStorage.setItem('dom9.model.' + k, String(Math.round(v))); } catch (e) {} };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const loadScript = src => new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = src; sc.onload = ok; sc.onerror = () => no(new Error('не загрузился ' + src)); document.head.appendChild(sc); });
  /* Распаковка gzip там, где браузер её не умеет (старые iPhone/iPad): подключаем fflate и подставляем DecompressionStream */
  async function ensureGunzip() {
    if (window.DecompressionStream) return;
    await loadScript('fflate.js?v=1');
    window.DecompressionStream = class { constructor() { const parts = []; const ts = new TransformStream({ transform(ch) { parts.push(ch); }, flush(ctrl) { let n = 0; parts.forEach(p => n += p.length); const all = new Uint8Array(n); let o = 0; parts.forEach(p => { all.set(p, o); o += p.length; }); ctrl.enqueue(window.fflate.gunzipSync(all)); } }); this.readable = ts.readable; this.writable = ts.writable; } };
  }
  (async () => {
    let s = null; try { s = JSON.parse(localStorage.getItem('dom9.session') || 'null'); } catch (e) {}
    if (!s || !['admin', 'council'].includes(s.role)) { say('Модель доступна совету дома после входа в кабинет.'); document.querySelector('#loading .lp').hidden = true; return; }
    say('Открываем 3D-модель дома');
    step(0, 'run'); bar(0.02); wait('Проверяем версию', 6);
    const pj = await fetch('../data/public.json?' + Date.now(), { cache: 'no-store' }).then(r => r.json()).catch(() => null);
    if (!pj) { fail(0, 'Нет связи с сайтом. Проверьте интернет и нажмите «Повторить».'); return; }
    const post = async (a, extra, tries) => {
      let err;
      for (let k = 0; k < (tries || 3); k++) {
        try { const r = await fetch(pj.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action: a, token: s.token }, extra || {})) });
          const j = JSON.parse(await r.text()); if (!j.ok) throw new Error(j.error || 'Ошибка сервера'); return j; }
        catch (e) { err = e; if (/Сессия|Только для совета/.test(e.message)) break; await sleep(1200 * (k + 1)); }
      }
      throw new Error(/Failed to fetch|Load failed|NetworkError|network/i.test(err && err.message || '') ? 'Нет связи с сервером кабинета. Проверьте интернет и нажмите «Повторить».' : (err && err.message || 'Ошибка сервера'));
    };
    const t0 = Date.now();
    let v; try { v = await post('model_version'); } catch (e) { fail(0, e.message); return; }
    if (!v.version) { fail(0, 'Модель ещё не подготовлена на сервере.'); return; }
    stop(); step(0, 'done', sec(Date.now() - t0)); bar(0.06);
    let m = await idbGet('model');
    if (m && m.version === v.version && m.geometry) {
      step(1, 'done', 'из памяти'); step(2, 'done', 'уже есть'); bar(0.9);
    } else {
      step(1, 'run'); const t1 = Date.now();
      try {
        if (v.parts) {
          /* Частями по ~1,5 МБ: каждая часть сохраняется сразу — обрыв связи не начинает загрузку заново */
          const N = v.parts, parts = new Array(N); let got = 0, done = 0;
          for (let i = 0; i < N; i++) { const c = await idbGet('mp:' + v.version + ':' + i); if (typeof c === 'string') { parts[i] = c; got += c.length; done++; } }
          const show = () => { bar(0.08 + 0.72 * Math.min(got / v.len, 1)); left('Получено ' + mb(got) + ' из ' + mb(v.len) + ' · часть ' + Math.min(done + 1, N) + ' из ' + N); };
          show(); if (done) note('Продолжаем с места остановки — ' + done + ' из ' + N + ' частей уже в памяти.');
          let next = 0;
          const worker = async () => { while (next < N) { const i = next++; if (parts[i] != null) continue;
              const j = await post('model_part', { i }, 4); if (j.version !== v.version) throw new Error('Модель обновилась во время загрузки — нажмите «Повторить».');
              parts[i] = j.data; got += j.data.length; done++; await idbSet('mp:' + v.version + ':' + i, j.data); show(); } };
          await Promise.all([worker(), worker()]);
          const geometry = parts.join('');
          if (geometry.length !== v.len) throw new Error('Модель пришла не полностью — нажмите «Повторить».');
          left('Получаем сети и подоснову');
          const x = await post('model_extra', null, 3);
          m = { ok: true, version: v.version, geometry, networks: x.networks, geobase: x.geobase };
        } else {
          wait('Сервер готовит модель', 15);
          m = await post('model', null, 2); stop();
        }
      } catch (e) { fail(1, e.message); return; }
      stop(); note(''); step(1, 'done', sec(Date.now() - t1)); bar(0.82);
      step(2, 'run'); left('Сохраняем — в следующий раз модель откроется сразу');
      const t2 = Date.now(); await idbSet('model', m);
      if (v.parts) for (let i = 0; i < v.parts; i++) idbDel('mp:' + v.version + ':' + i);
      step(2, 'done', sec(Date.now() - t2)); bar(0.9);
    }
    step(3, 'run'); left('Строим сцену'); bar(0.95);
    try { await ensureGunzip(); } catch (e) { fail(3, 'Этот браузер не умеет распаковывать модель. Обновите iOS/браузер или откройте на компьютере.'); return; }
    window.KP9_DATA = m.geometry; window.KP9_NETWORKS = m.networks || { registration: { matrix: [[1, 0], [0, 1]], translation: [0, 0] }, lines: [] }; window.KP9_GEOBASE = m.geobase || '';
    m = null;
    const sc = document.createElement('script'); sc.src = 'viewer.js'; sc.onerror = () => fail(3, 'Не удалось загрузить просмотрщик. Нажмите «Повторить».'); document.body.appendChild(sc);
    const tv = Date.now(); const watch = setInterval(() => { if (document.body.dataset.ready === 'true') { clearInterval(watch); step(3, 'done', sec(Date.now() - tv)); return; }
      const lt2 = lt.textContent || ''; if (/недоступен/.test(lt2)) { clearInterval(watch); step(3, 'fail'); note(lt2 + ' · ' + (navigator.userAgent.match(/(iPhone|iPad|Android)[^;)]*/) || [''])[0]); } }, 400);
  })();
})();
