/* One Piece 2027 Immersive Calendar — Application Logic */

const STORE_KEY = 'op_legendary_2027_notes';
    const FRAME_KEY = 'op_legendary_2027_frames';
    function loadJSON(k, fb) { try { return JSON.parse(localStorage.getItem(k) || JSON.stringify(fb)); } catch (_) { return fb; } }
    function saveJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }

    const state = {
      month: 0,
      selected: TODAY,
      view: 'calendar',
      notes: loadJSON(STORE_KEY, []),
      frames: loadJSON(FRAME_KEY, {}),
      newNoteType: 'custom',
      pdfUrl: null,
      customPhotos: {}
    };

    const pad = n => String(n).padStart(2, '0');
    const esc = s => String(s || '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
    const allEvents = () => [...BASE_EVENTS, ...state.notes];
    const is2ndSat = (y, m, d) => new Date(y, m, d).getDay() === 6 && d >= 8 && d <= 14;

    function toast(msg) {
      const t = document.getElementById('toast');
      t.textContent = msg;
      t.classList.add('show');
      clearTimeout(window.__t);
      window.__t = setTimeout(() => t.classList.remove('show'), 2100);
    }

    function parsePos(s) {
      const p = String(s || 'center center').split(/\s+/);
      const map = { left: 0, center: 50, right: 100, top: 0, bottom: 100 };
      const pv = v => v && v.endsWith('%') ? parseFloat(v) : (map[v] !== undefined ? map[v] : 50);
      return { x: pv(p[0]), y: pv(p[1] || 'center'), zoom: 100 };
    }
    function cleanFileCaption(fileName) {
      if (!fileName) return '';
      let base = String(fileName).replace(/\.[^/.]+$/, '');
      base = base
        .replace(/^(img|dsc|pxl|screenshot|whatsapp[_\s-]*image|photo|pic|image|download|untitled|wallpaper|file)[_\s-]*\d*/i, '')
        .replace(/\b\d{4}[-_]?\d{2}[-_]?\d{2}\b/g, '')
        .replace(/\b\d{6,}\b/g, '')
        .replace(/[0-9a-f]{12,}/gi, '')
        .replace(/[-_]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const words = base.split(' ').filter(w => w.length >= 2 && !/^\d+$/.test(w)).slice(0, 3);
      return words.length ? words.join(' ').toUpperCase() : '';
    }

    function rgbToHsl(r, g, b) {
      r /= 255; g /= 255; b /= 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      let h = 0, s = 0, l = (max + min) / 2;
      if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
          case r: h = (g - b) / d + (g < b ? 6 : 0); break;
          case g: h = (b - r) / d + 2; break;
          case b: h = (r - g) / d + 4; break;
        }
        h *= 60;
      }
      return { h, s, l };
    }

    function analyzeImageMood(dataUrl, mIdx, fileName) {
      return new Promise(resolve => {
        const baseSeason = (MONTHS[mIdx]?.season || '2027').split('•')[0].trim();
        const fileTitle = cleanFileCaption(fileName);
        const im = new Image();
        im.onload = () => {
          try {
            const c = document.createElement('canvas');
            c.width = 48; c.height = 48;
            const ctx = c.getContext('2d');
            ctx.drawImage(im, 0, 0, 48, 48);
            const data = ctx.getImageData(0, 0, 48, 48).data;
            let rSum = 0, gSum = 0, bSum = 0, count = 0;
            for (let i = 0; i < data.length; i += 4) {
              rSum += data[i]; gSum += data[i+1]; bSum += data[i+2]; count++;
            }
            const r = rSum / count, g = gSum / count, b = bSum / count;
            const { h, s, l } = rgbToHsl(r, g, b);
            let title = 'GOLDEN HORIZON';
            let mood = 'Warm Golden Glow';
            if (s < 0.14) {
              if (l < 0.30) { title = 'OBSIDIAN NIGHT'; mood = 'Deep Noir Tone'; }
              else if (l > 0.68) { title = 'SILVER MIST'; mood = 'Clean Daylight Tone'; }
              else { title = 'MANGA ARCHIVE'; mood = 'Classic Monochrome'; }
            } else if (h < 22 || h >= 340) {
              title = l < 0.42 ? 'CRIMSON FLAME' : 'SAKURA GLOW';
              mood = l < 0.42 ? 'Bold Crimson Energy' : 'Soft Rose Atmosphere';
            } else if (h < 52) {
              title = l > 0.55 ? 'SUNNY DAWN' : 'AMBER VOYAGE';
              mood = l > 0.55 ? 'Radiant Golden Hour' : 'Warm Amber Light';
            } else if (h < 80) {
              title = 'GOLDEN TREASURE';
              mood = 'Bright Sunlit Mood';
            } else if (h < 165) {
              title = l < 0.45 ? 'EMERALD FOREST' : 'JADE BREEZE';
              mood = 'Fresh Emerald Tone';
            } else if (h < 215) {
              title = l > 0.52 ? 'AZURE HORIZON' : 'OCEAN DRIFT';
              mood = 'Crisp Coastal Blue';
            } else if (h < 260) {
              title = l < 0.38 ? 'STORMFRONT NIGHT' : 'COBALT SKY';
              mood = l < 0.38 ? 'Dramatic Indigo Dusk' : 'Deep Sapphire Glow';
            } else {
              title = 'VIOLET TWILIGHT';
              mood = 'Mystic Neon Aura';
            }
            resolve({
              edition: fileTitle || title,
              season: `${baseSeason} • ${mood}`
            });
          } catch (_) {
            resolve({
              edition: fileTitle || MONTHS[mIdx].edition,
              season: MONTHS[mIdx].season
            });
          }
        };
        im.onerror = () => resolve({
          edition: fileTitle || MONTHS[mIdx].edition,
          season: MONTHS[mIdx].season
        });
        im.src = dataUrl;
      });
    }

    function getMonthCaption(mIdx) {
      const m = MONTHS[mIdx];
      const cp = state.customPhotos[mIdx];
      if (cp && (cp.autoEdition || cp.autoSeason)) {
        return {
          edition: cp.autoEdition || m.edition,
          season: cp.autoSeason || m.season
        };
      }
      return { edition: m.edition, season: m.season };
    }

    function getMonthImg(mIdx) {
      const cp = state.customPhotos[mIdx];
      return (cp && cp.img) ? cp.img : MONTHS[mIdx].img;
    }
    function getFrame(mIdx) {
      if (state.frames[mIdx]) return state.frames[mIdx];
      const cp = state.customPhotos[mIdx];
      if (cp) return { x: cp.x ?? 50, y: cp.y ?? 50, zoom: cp.zoom ?? 100 };
      return parsePos(MONTHS[mIdx].imgPos);
    }
    function applyFrame() {
      const img = document.getElementById('heroImg');
      const f = getFrame(state.month);
      const cp = state.customPhotos[state.month];
      const sx = cp ? ((cp.widthPct ?? 100) / 100) * ((f.zoom ?? 100) / 100) : ((f.zoom ?? 100) / 100);
      const sy = cp ? ((cp.heightPct ?? 100) / 100) * ((f.zoom ?? 100) / 100) : ((f.zoom ?? 100) / 100);
      img.style.objectFit = (cp && cp.fit) ? cp.fit : 'cover';
      img.style.objectPosition = `${f.x}% ${f.y}%`;
      img.style.transform = `scale(${sx}, ${sy})`;
      img.style.transformOrigin = `${f.x}% ${f.y}%`;
    }

    function renderMonth() {
      const m = MONTHS[state.month];
      document.documentElement.style.setProperty('--accent', m.accent);
      document.documentElement.style.setProperty('--accent-2', m.accent2);

      const img = document.getElementById('heroImg');
      img.src = getMonthImg(state.month);
      img.alt = `${m.name} 2027`;
      applyFrame();

      document.getElementById('headerMonthShort').textContent = m.short;
      const cap = getMonthCaption(state.month);
      document.getElementById('stageEdition').textContent = `Edition ${m.num} · ${cap.edition}`;
      document.getElementById('stageSeason').textContent = cap.season;

      const firstDay = new Date(2027, state.month, 1).getDay();
      const daysInMonth = new Date(2027, state.month + 1, 0).getDate();
      const prevDays = new Date(2027, state.month, 0).getDate();
      const total = Math.ceil((firstDay + daysInMonth) / 7) * 7;
      const evAll = allEvents();

      let html = '';
      for (let i = 0; i < total; i++) {
        let yy = 2027, mm = state.month, dd = 0, other = false;
        if (i < firstDay) {
          other = true; mm = state.month - 1;
          if (mm < 0) { mm = 11; yy = 2026; }
          dd = prevDays - firstDay + i + 1;
        } else if (i >= firstDay + daysInMonth) {
          other = true; mm = state.month + 1;
          if (mm > 11) { mm = 0; yy = 2028; }
          dd = i - firstDay - daysInMonth + 1;
        } else {
          dd = i - firstDay + 1;
        }
        const ds = `${yy}-${pad(mm + 1)}-${pad(dd)}`;
        const evs = other ? [] : evAll.filter(e => e.d === ds);
        const isSun = i % 7 === 0;
        const isToday = ds === TODAY;
        const isSel = ds === state.selected;
        const hasHol = evs.some(e => e.c === 'hol');

        const bars = evs.slice(0, 2).map(e => `<span class="sam-bar bar-${e.c}"></span>`).join('');
        html += `
          <button type="button" data-ds="${ds}" ${other ? 'disabled' : ''}
                  class="sam-cell ${other ? 'is-other' : ''} ${isSun ? 'is-sun' : ''} ${isToday ? 'is-today' : ''} ${isSel && !other ? 'is-selected' : ''} ${hasHol ? 'is-hol' : ''}">
            <span class="sam-num">${dd}</span>
            <div class="sam-bars">${bars}</div>
          </button>
        `;
      }

      const grid = document.getElementById('calendarGrid');
      grid.innerHTML = html;
      grid.querySelectorAll('button[data-ds]:not([disabled])').forEach(b => {
        b.addEventListener('click', () => {
          state.selected = b.dataset.ds;
          renderMonth();
        });
      });

      renderSelectedDay();
    }

    function renderSelectedDay() {
      const [yy, mm, dd] = state.selected.split('-').map(Number);
      const dt = new Date(yy, mm - 1, dd);
      const doy = Math.floor((dt - new Date(yy, 0, 0)) / 86400000);
      const secSat = is2ndSat(yy, mm - 1, dd);

      document.getElementById('selDayNum').textContent = dd;
      document.getElementById('selDayWeekday').textContent = WEEKDAYS[dt.getDay()];
      document.getElementById('selDayExtra').textContent = secSat ? `2nd Saturday • Day ${doy}` : `Day ${doy} of 365`;
      document.getElementById('fabLabel').textContent = `Add on ${dd} ${MONTHS[mm - 1].short[0] + MONTHS[mm - 1].short.slice(1).toLowerCase()}`;

      const evs = allEvents().filter(e => e.d === state.selected);
      document.getElementById('selDayCount').textContent = evs.length ? `${evs.length} event${evs.length === 1 ? '' : 's'}` : '';

      const box = document.getElementById('selectedDayEvents');
      if (!evs.length) {
        box.innerHTML = `
          <div class="rounded-2xl liquid-glass p-4 text-center text-xs text-slate-300/85">
            No scheduled events on this date. Tap <strong class="text-white">Add on ${dd} ${MONTHS[mm - 1].short}</strong> below to save a note or shift holiday.
          </div>`;
        return;
      }

      box.innerHTML = evs.map(ev => {
        const sub = ev.n || (ev.c === 'hol' ? 'All day • General Holiday' : ev.c === 'opt' ? 'All day • Optional / Festival' : ev.c === 'astro' ? 'Lunar / Solar Phase' : ev.c === 'job' ? 'Imported Job Holiday' : ev.c === 'custom' ? 'Personal Note' : 'Observance');
        return `
          <div class="agenda-card-${ev.c} rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 backdrop-blur-md">
            <div class="flex items-center gap-3 min-w-0">
              <span class="w-2.5 h-8 rounded-full bar-${ev.c} shrink-0"></span>
              <div class="min-w-0">
                <p class="text-sm font-semibold text-white truncate">${esc(ev.t)}</p>
                <p class="text-[11px] text-slate-200/80 truncate">${esc(sub)}</p>
              </div>
            </div>
            ${(ev.c === 'custom' || ev.c === 'job')
              ? `<button type="button" data-del="${ev.id}" class="text-[10px] font-bold px-2.5 py-1 rounded-full bg-white/10 hover:bg-red-500/30 text-white shrink-0">Delete</button>`
              : `<span class="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-[10px] font-bold text-white/85 shrink-0">${dd}</span>`}
          </div>
        `;
      }).join('');

      box.querySelectorAll('button[data-del]').forEach(b => {
        b.addEventListener('click', () => {
          state.notes = state.notes.filter(n => n.id !== b.dataset.del);
          saveJSON(STORE_KEY, state.notes);
          renderMonth();
          toast('Removed');
        });
      });
    }

    function renderGallery() {
      const grid = document.getElementById('posterGrid');
      grid.innerHTML = MONTHS.map((m, i) => {
        const f = getFrame(i);
        return `
          <article class="poster-card aspect-[3/4] bg-slate-950" data-m="${i}" style="border-color: ${m.accent}55;">
            <img src="${getMonthImg(i)}" alt="${m.name}" class="w-full h-full" style="object-fit:${state.customPhotos[i]?.fit || 'cover'}; object-position:${f.x}% ${f.y}%; transform:scale(${((state.customPhotos[i]?.widthPct ?? 100)/100)*(f.zoom/100)}, ${((state.customPhotos[i]?.heightPct ?? 100)/100)*(f.zoom/100)}); transform-origin:${f.x}% ${f.y}%;" />
            <div class="absolute inset-0" style="background:linear-gradient(180deg, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.05) 45%, rgba(0,0,0,0.88) 100%);"></div>
            <div class="absolute bottom-3 left-3 right-3">
              <span class="text-[9px] font-bold uppercase tracking-widest" style="color:${m.accent};">${m.num} &middot; ${getMonthCaption(i).edition}</span>
              <h3 class="font-serif-d font-bold text-lg text-white leading-tight">${m.name}</h3>
            </div>
          </article>`;
      }).join('');
      grid.querySelectorAll('article').forEach(a => {
        a.addEventListener('click', () => {
          state.month = Number(a.dataset.m);
          state.selected = `2027-${pad(state.month + 1)}-01`;
          showView('calendar');
        });
      });
    }

    function renderSearch() {
      const q = (document.getElementById('searchInput').value || '').trim().toLowerCase();
      const items = allEvents()
        .filter(e => !q || e.t.toLowerCase().includes(q) || (e.n || '').toLowerCase().includes(q) || e.d.includes(q))
        .sort((a,b) => a.d.localeCompare(b.d));
      const box = document.getElementById('searchResults');
      box.innerHTML = items.map(ev => {
        const [, mm, dd] = ev.d.split('-').map(Number);
        return `
          <button type="button" data-jump="${ev.d}" class="w-full text-left agenda-card-${ev.c} rounded-2xl px-4 py-3 flex items-center gap-3">
            <span class="w-10 text-center font-space font-bold text-sm text-white shrink-0">${dd}<span class="block text-[9px] text-slate-300">${MONTHS[mm-1].short}</span></span>
            <div class="min-w-0">
              <p class="text-sm font-semibold text-white truncate">${esc(ev.t)}</p>
              <p class="text-[11px] text-slate-300 truncate">${esc(ev.n || ev.c.toUpperCase())}</p>
            </div>
          </button>`;
      }).join('') || `<p class="text-center text-xs text-slate-400 py-8">No matching events found.</p>`;
      box.querySelectorAll('button[data-jump]').forEach(b => {
        b.addEventListener('click', () => {
          const [, mm] = b.dataset.jump.split('-').map(Number);
          state.month = mm - 1;
          state.selected = b.dataset.jump;
          showView('calendar');
        });
      });
    }

    function showView(v) {
      state.view = v;
      const calEl = document.getElementById('viewCalendar');
      const galEl = document.getElementById('viewGallery');
      const srchEl = document.getElementById('viewSearch');
      const fabEl = document.getElementById('fabWrap');
      const stageBtn = document.getElementById('monthTitleBtn');

      calEl.classList.toggle('hidden', v !== 'calendar');
      calEl.style.display = v === 'calendar' ? 'flex' : 'none';

      galEl.classList.toggle('hidden', v !== 'gallery');
      galEl.style.display = v === 'gallery' ? 'block' : 'none';

      srchEl.classList.toggle('hidden', v !== 'search');
      srchEl.style.display = v === 'search' ? 'block' : 'none';

      fabEl.classList.toggle('hidden', v !== 'calendar');
      fabEl.style.display = v === 'calendar' ? 'flex' : 'none';

      document.body.classList.toggle('solid-view', v !== 'calendar');

      const yearSpan = document.querySelector('#monthTitleBtn span.block');
      if (v === 'calendar') {
        document.getElementById('headerMonthShort').textContent = MONTHS[state.month].short;
        if (yearSpan) yearSpan.textContent = '2027';
      } else if (v === 'gallery') {
        document.getElementById('headerMonthShort').textContent = 'POSTERS';
        if (yearSpan) yearSpan.textContent = '12 EDITIONS';
      } else if (v === 'search') {
        document.getElementById('headerMonthShort').textContent = 'HOLIDAYS';
        if (yearSpan) yearSpan.textContent = 'SEARCH 2027';
      }

      document.getElementById('menuDrawer').classList.add('hidden');
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (v === 'calendar') renderMonth();
      if (v === 'gallery') renderGallery();
      if (v === 'search') renderSearch();
    }

    // Drawer quick month buttons
    document.getElementById('drawerMonths').innerHTML = MONTHS.map((m, i) => `
      <button type="button" data-dm="${i}" class="py-1.5 rounded-lg bg-white/8 hover:bg-white/18 text-[11px] font-bold text-white">${m.short}</button>
    `).join('');
    document.querySelectorAll('[data-dm]').forEach(b => b.addEventListener('click', () => {
      state.month = Number(b.dataset.dm);
      state.selected = `2027-${pad(state.month + 1)}-01`;
      showView('calendar');
    }));

    // Export Share PNG
    document.getElementById('exportPngBtn').addEventListener('click', () => {
      const m = MONTHS[state.month];
      const W = 1080, H = 1920;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      const im = new Image();
      im.onload = () => {
        ctx.fillStyle = '#050608'; ctx.fillRect(0, 0, W, H);
        const fh = 1280;
        const fr = getFrame(state.month);
        const z = (fr.zoom || 100) / 100;
        const ir = im.width / im.height, br = W / fh;
        let sx2=0, sy2=0, sw=im.width, sh=im.height;
        if (ir > br) { sw = im.height * br; sx2 = (im.width - sw) * (fr.x/100); }
        else { sh = im.width / br; sy2 = (im.height - sh) * (fr.y/100); }
        const nsw = sw / z, nsh = sh / z;
        sx2 += (sw - nsw) * (fr.x/100); sy2 += (sh - nsh) * (fr.y/100);
        ctx.drawImage(im, Math.max(0,sx2), Math.max(0,sy2), nsw, nsh, 0, 0, W, fh);
        const g = ctx.createLinearGradient(0, 0, 0, fh);
        g.addColorStop(0, 'rgba(5,6,8,0.4)'); g.addColorStop(0.45, 'rgba(5,6,8,0.15)'); g.addColorStop(1, '#050608');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, fh);
        ctx.textAlign = 'center';
        ctx.font = '700 44px Inter, sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText(m.short, W/2, 110);
        ctx.font = '600 22px Inter, sans-serif'; ctx.fillStyle = m.accent; ctx.fillText('ONE PIECE 2027', W/2, 148);
        // Grid
        const gx = 56, gy = 680, cw = (W - 112)/7, ch = 126;
        ['S','M','T','W','T','F','S'].forEach((w, i) => {
          ctx.font = '700 26px Inter, sans-serif'; ctx.fillStyle = i===0 ? '#f87171' : '#e2e8f0';
          ctx.fillText(w, gx + i*cw + cw/2, gy);
        });
        const firstDay = new Date(2027, state.month, 1).getDay();
        const days = new Date(2027, state.month + 1, 0).getDate();
        const evsM = allEvents().filter(e => e.d.startsWith(`2027-${pad(state.month+1)}-`));
        let row = 0;
        for (let d = 1; d <= days; d++) {
          const col = (firstDay + d - 1) % 7;
          if (d > 1 && col === 0) row++;
          const x = gx + col*cw + 6, y = gy + 36 + row*ch;
          const evs = evsM.filter(e => e.d.endsWith('-' + pad(d)));
          ctx.fillStyle = evs.some(e=>e.c==='hol') ? 'rgba(16,185,129,0.28)' : 'rgba(255,255,255,0.10)';
          ctx.beginPath(); ctx.roundRect(x, y, cw-12, ch-14, 20); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2; ctx.stroke();
          ctx.font = '700 32px Inter, sans-serif'; ctx.fillStyle = col===0 ? '#f87171' : '#fff';
          ctx.fillText(String(d), x + (cw-12)/2, y + 52);
          if (evs.length) {
            const cmap = {hol:'#10b981', opt:'#a855f7', global:'#38bdf8', astro:'#fbbf24', job:'#fb923c', custom:'#f43f5e'};
            ctx.fillStyle = cmap[evs[0].c] || m.accent;
            ctx.beginPath(); ctx.roundRect(x+14, y+ch-34, cw-40, 8, 4); ctx.fill();
          }
        }
        ctx.font = '600 22px Inter, sans-serif'; ctx.fillStyle = '#94a3b8';
        ctx.fillText(`${m.name.toUpperCase()} 2027 • EDITION ${m.num}`, W/2, H - 64);
        const a = document.createElement('a'); a.download = `one-piece-2027-${m.name.toLowerCase()}.png`; a.href = c.toDataURL('image/png'); a.click();
        toast(`Saved ${m.name} mobile wallpaper calendar!`);
      };
      im.src = getMonthImg(state.month);
    });

    // Job Calendar Import
    function normDate(raw) {
      const s = String(raw || '').trim();
      let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
      if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
      m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
      if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
      m = s.match(/^(\d{4})(\d{2})(\d{2})/);
      if (m) return `${m[1]}-${m[2]}-${m[3]}`;
      return null;
    }
    function updateJobTxt() {
      const n = state.notes.filter(x => x.c === 'job').length;
      document.getElementById('jobCountTxt').textContent = `${n} job holiday${n===1?'':'s'} imported`;
    }
    function addJobs(list) {
      let added = 0;
      list.forEach(({d, t}) => {
        if (!d || !t) return;
        const ct = t.trim().slice(0, 80);
        if (!state.notes.some(x => x.c==='job' && x.d===d && x.t===ct)) {
          state.notes.push({ id: 'j_' + Date.now() + Math.random().toString(36).slice(2,5), d, t: ct, c: 'job', n: 'Imported Job Holiday' });
          added++;
        }
      });
      if (added) { saveJSON(STORE_KEY, state.notes); updateJobTxt(); renderMonth(); }
      return added;
    }
    function parseLines(txt) {
      const out = [];
      String(txt || '').split(/\r?\n/).forEach(line => {
        const p = line.trim().split(/\||,|\t|\s+-\s+/);
        if (p.length >= 2) { const d = normDate(p[0]); const t = p.slice(1).join(' ').trim(); if (d && t) out.push({d,t}); }
      });
      return out;
    }
    function parseICS(txt) {
      const out = [];
      String(txt || '').split(/BEGIN:VEVENT/i).slice(1).forEach(b => {
        const dm = b.match(/DTSTART[^:]*:(\d{8})/i), sm = b.match(/SUMMARY[^:]*:(.+)/i);
        if (dm && sm) { const d = normDate(dm[1]); if (d) out.push({d, t: sm[1].replace(/\r/g,'').trim()}); }
      });
      return out;
    }

    document.getElementById('jobFileInput').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      const ext = f.name.split('.').pop().toLowerCase();
      if (ext === 'pdf') {
        if (state.pdfUrl) URL.revokeObjectURL(state.pdfUrl);
        state.pdfUrl = URL.createObjectURL(f);
        document.getElementById('pdfName').textContent = f.name;
        document.getElementById('pdfTitle').textContent = f.name;
        document.getElementById('pdfRow').classList.remove('hidden');
        toast('PDF attached!');
        return;
      }
      const r = new FileReader();
      r.onload = () => {
        const t = String(r.result || '');
        let arr = [];
        if (ext === 'ics') arr = parseICS(t);
        else if (ext === 'json') { try { arr = JSON.parse(t).map(x => ({d: normDate(x.date||x.d), t: x.title||x.name||x.t})); } catch(_){} }
        else arr = parseLines(t);
        const added = addJobs(arr);
        toast(added ? `Imported ${added} job holidays!` : 'No valid dates found');
      };
      r.readAsText(f);
    });
    document.getElementById('addPasteBtn').addEventListener('click', () => {
      const b = document.getElementById('bulkPaste');
      const a = addJobs(parseLines(b.value));
      if (a) { b.value = ''; toast(`Added ${a} job holidays!`); } else toast('Use: 2027-01-20 | Title');
    });
    document.getElementById('clearJobsBtn').addEventListener('click', () => {
      state.notes = state.notes.filter(x => x.c !== 'job'); saveJSON(STORE_KEY, state.notes); updateJobTxt(); renderMonth(); toast('Cleared job holidays');
    });
    document.getElementById('viewPdfBtn').addEventListener('click', () => { document.getElementById('pdfFrame').src = state.pdfUrl; document.getElementById('pdfModal').classList.remove('hidden'); });
    document.getElementById('closePdfBtn').addEventListener('click', () => document.getElementById('pdfModal').classList.add('hidden'));

    // UI Bindings
    document.getElementById('prevMonthBtn').addEventListener('click', () => { state.month = (state.month + 11) % 12; state.selected = `2027-${pad(state.month+1)}-01`; renderMonth(); });
    // Touch swipe left/right to navigate months on calendar view
    (function () {
      const calView = document.getElementById('viewCalendar');
      if (!calView) return;
      let sx = 0, sy = 0, tracking = false;
      calView.addEventListener('touchstart', e => {
        if (state.view !== 'calendar' || !e.touches || e.touches.length !== 1) return;
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
        tracking = true;
      }, { passive: true });
      calView.addEventListener('touchend', e => {
        if (!tracking || state.view !== 'calendar' || !e.changedTouches || !e.changedTouches[0]) return;
        tracking = false;
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          state.month = dx < 0 ? (state.month + 1) % 12 : (state.month + 11) % 12;
          state.selected = `2027-${pad(state.month + 1)}-01`;
          renderMonth();
        }
      }, { passive: true });
    })();
    document.getElementById('nextMonthBtn').addEventListener('click', () => { state.month = (state.month + 1) % 12; state.selected = `2027-${pad(state.month+1)}-01`; renderMonth(); });
    document.getElementById('monthTitleBtn').addEventListener('click', () => showView('gallery'));
    document.getElementById('todayBtn').addEventListener('click', () => { state.month = 0; state.selected = TODAY; showView('calendar'); });
    document.getElementById('openMenuBtn').addEventListener('click', () => document.getElementById('menuDrawer').classList.remove('hidden'));
    document.getElementById('closeMenuBtn').addEventListener('click', () => document.getElementById('menuDrawer').classList.add('hidden'));
    document.getElementById('menuDrawer').addEventListener('click', e => { if (e.target.id === 'menuDrawer') e.target.classList.add('hidden'); });
    document.getElementById('menuCalBtn').addEventListener('click', () => showView('calendar'));
    document.getElementById('menuGalleryBtn').addEventListener('click', () => showView('gallery'));
    document.getElementById('menuSearchBtn').addEventListener('click', () => showView('search'));
    document.getElementById('menuImportBtn').addEventListener('click', () => { document.getElementById('menuDrawer').classList.add('hidden'); updateJobTxt(); document.getElementById('importModal').classList.remove('hidden'); });
    document.getElementById('menuPrintBtn').addEventListener('click', () => { document.getElementById('menuDrawer').classList.add('hidden'); window.print(); });
    document.getElementById('openSearchBtn').addEventListener('click', () => showView('search'));
    document.getElementById('backFromGalleryBtn').addEventListener('click', () => showView('calendar'));
    document.getElementById('backFromSearchBtn').addEventListener('click', () => showView('calendar'));
    document.getElementById('searchInput').addEventListener('input', renderSearch);
    document.getElementById('closeImportBtn').addEventListener('click', () => document.getElementById('importModal').classList.add('hidden'));

    // Quick Add Modal
    document.getElementById('fabAddBtn').addEventListener('click', () => {
      const [y, mm, dd] = state.selected.split('-').map(Number);
      document.getElementById('addModalDateLabel').textContent = `${MONTHS[mm-1].name} ${dd}, ${y}`;
      document.getElementById('dayAddModal').classList.remove('hidden');
      document.getElementById('noteTitleInput').focus();
    });
    document.getElementById('closeAddModalBtn').addEventListener('click', () => document.getElementById('dayAddModal').classList.add('hidden'));
    document.querySelectorAll('.ntype-btn').forEach(b => b.addEventListener('click', () => {
      state.newNoteType = b.dataset.ntype;
      document.querySelectorAll('.ntype-btn').forEach(x => {
        const active = x.dataset.ntype === state.newNoteType;
        x.className = active
          ? 'ntype-btn flex-1 py-2 rounded-xl text-xs font-bold text-slate-950 transition'
          : 'ntype-btn flex-1 py-2 rounded-xl text-xs font-semibold bg-white/8 border border-white/15 text-slate-200 transition';
        x.style.background = active ? 'var(--accent)' : '';
      });
    }));
    document.getElementById('saveNoteBtn').addEventListener('click', () => {
      const inp = document.getElementById('noteTitleInput');
      const v = inp.value.trim(); if (!v) return;
      state.notes.push({ id: 'n_' + Date.now(), d: state.selected, t: v, c: state.newNoteType, n: state.newNoteType === 'job' ? 'Job Holiday' : 'Personal Note' });
      saveJSON(STORE_KEY, state.notes); inp.value = '';
      document.getElementById('dayAddModal').classList.add('hidden');
      updateJobTxt(); renderMonth(); toast('Saved!');
    });

    document.addEventListener('keydown', e => {
      if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') return;
      if (state.view === 'calendar' && e.key === 'ArrowRight') { state.month = (state.month + 1) % 12; state.selected = `2027-${pad(state.month+1)}-01`; renderMonth(); }
      if (state.view === 'calendar' && e.key === 'ArrowLeft') { state.month = (state.month + 11) % 12; state.selected = `2027-${pad(state.month+1)}-01`; renderMonth(); }
    });

    // --- Custom Photos Manager (IndexedDB, max 12 photos, adjust W/H & assign month, swap/edit/replace) ---
    const PHOTO_DB_NAME = 'op2027_custom_photos_db';
    const PHOTO_STORE = 'photos';
    let photoDbPromise = null;
    function openPhotoDB() {
      if (photoDbPromise) return photoDbPromise;
      photoDbPromise = new Promise((resolve, reject) => {
        if (!window.indexedDB) { resolve(null); return; }
        const req = indexedDB.open(PHOTO_DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(PHOTO_STORE)) db.createObjectStore(PHOTO_STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      });
      return photoDbPromise;
    }
    async function loadAllCustomPhotos() {
      const db = await openPhotoDB();
      if (!db) return;
      return new Promise(resolve => {
        const tx = db.transaction(PHOTO_STORE, 'readonly');
        const store = tx.objectStore(PHOTO_STORE);
        const req = store.openCursor();
        req.onsuccess = () => {
          const cur = req.result;
          if (cur) { state.customPhotos[Number(cur.key)] = cur.value; cur.continue(); }
          else { if (state.view === 'calendar') renderMonth(); if (state.view === 'gallery') renderGallery(); resolve(); }
        };
        req.onerror = () => resolve();
      });
    }
    async function saveCustomPhotoDB(mIdx, data) {
      const db = await openPhotoDB();
      if (!db) return;
      const tx = db.transaction(PHOTO_STORE, 'readwrite');
      tx.objectStore(PHOTO_STORE).put(data, Number(mIdx));
    }
    async function deleteCustomPhotoDB(mIdx) {
      const db = await openPhotoDB();
      if (!db) return;
      const tx = db.transaction(PHOTO_STORE, 'readwrite');
      tx.objectStore(PHOTO_STORE).delete(Number(mIdx));
    }
    async function clearAllCustomPhotosDB() {
      const db = await openPhotoDB();
      if (!db) return;
      const tx = db.transaction(PHOTO_STORE, 'readwrite');
      tx.objectStore(PHOTO_STORE).clear();
    }

    function readImageCompressed(file, maxEdge = 1920) {
      return new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => {
          const im = new Image();
          im.onload = () => {
            const scale = Math.min(1, maxEdge / Math.max(im.width, im.height));
            const cw = Math.max(1, Math.round(im.width * scale));
            const ch = Math.max(1, Math.round(im.height * scale));
            const c = document.createElement('canvas');
            c.width = cw; c.height = ch;
            const ctx = c.getContext('2d');
            ctx.drawImage(im, 0, 0, cw, ch);
            resolve(c.toDataURL('image/webp', 0.88));
          };
          im.onerror = reject;
          im.src = fr.result;
        };
        fr.onerror = reject;
        fr.readAsDataURL(file);
      });
    }

    let photoQueue = [];
    let activeEditor = null;
    let replaceTargetMonth = null;
    let edDrag = false, edSx = 0, edSy = 0, edFx0 = 50, edFy0 = 50;

    function customCount() { return Object.keys(state.customPhotos).length; }
    function nextEmptyMonth() {
      for (let i = 0; i < 12; i++) if (!state.customPhotos[i]) return i;
      return 0;
    }

    function openPhotosModal() {
      document.getElementById('menuDrawer').classList.add('hidden');
      document.getElementById('photosModal').classList.remove('hidden');
      showPhotosGridPane();
    }
    function showPhotosGridPane() {
      document.getElementById('photosModalTitle').textContent = 'Add Your Photos';
      document.getElementById('photosGridPane').classList.remove('hidden');
      document.getElementById('photoEditorPane').classList.add('hidden');
      renderCustomSlots();
    }
    function renderCustomSlots() {
      const n = customCount();
      document.getElementById('customPhotoCountBadge').textContent = `${n} / 12 Custom`;
      const grid = document.getElementById('customSlotsGrid');
      grid.innerHTML = MONTHS.map((m, i) => {
        const cp = state.customPhotos[i];
        const imgSrc = cp ? cp.img : m.img;
        const f = getFrame(i);
        const sx = cp ? ((cp.widthPct ?? 100)/100)*((cp.zoom ?? 100)/100) : 1;
        const sy = cp ? ((cp.heightPct ?? 100)/100)*((cp.zoom ?? 100)/100) : 1;
        const opts = MONTHS.map((om, oi) => oi === i ? '' : `<option value="${oi}">Swap w/ ${om.short}</option>`).join('');
        return `
          <div class="rounded-2xl overflow-hidden bg-white/5 border ${cp ? 'border-cyan-400/50' : 'border-white/12'} flex flex-col">
            <div class="relative aspect-[3/4] bg-black/50 overflow-hidden">
              <img src="${imgSrc}" alt="${m.name}" class="w-full h-full" style="object-fit:${cp?.fit || 'cover'}; object-position:${f.x}% ${f.y}%; transform:scale(${sx}, ${sy}); transform-origin:${f.x}% ${f.y}%;" />
              <div class="absolute inset-0" style="background:linear-gradient(180deg, rgba(0,0,0,0.25) 0%, transparent 45%, rgba(0,0,0,0.85) 100%);"></div>
              <span class="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${cp ? 'bg-cyan-300 text-slate-950' : 'bg-black/65 text-white/80'}">${cp ? 'Custom' : 'Original'}</span>
              <span class="absolute bottom-2 left-2 text-xs font-bold text-white">${m.num} &middot; ${m.short}</span>
            </div>
            <div class="p-2 space-y-1.5">
              <div class="flex gap-1">
                <button type="button" data-cp-replace="${i}" class="flex-1 py-1 rounded-lg text-[10px] font-bold bg-white/12 hover:bg-white/22 text-white">Replace</button>
                <button type="button" data-cp-edit="${i}" class="flex-1 py-1 rounded-lg text-[10px] font-bold ${cp ? 'bg-cyan-400/25 text-cyan-200 border border-cyan-400/40' : 'bg-white/8 text-slate-400'}" ${cp ? '' : 'disabled'}>Edit</button>
              </div>
              <div class="flex gap-1 items-center">
                <select data-cp-swap="${i}" class="flex-1 min-w-0 py-1 px-1.5 rounded-lg bg-black/55 border border-white/15 text-[10px] text-slate-200">
                  <option value="">Move/Swap</option>
                  ${opts}
                </select>
                ${cp ? `<button type="button" data-cp-del="${i}" title="Restore original" class="px-2 py-1 rounded-lg text-[10px] font-bold bg-red-500/20 text-red-200">&times;</button>` : ''}
              </div>
            </div>
          </div>
        `;
      }).join('');

      grid.querySelectorAll('[data-cp-replace]').forEach(b => {
        b.addEventListener('click', () => {
          replaceTargetMonth = Number(b.dataset.cpReplace);
          const inp = document.getElementById('customPhotoSingleInput');
          inp.value = '';
          inp.click();
        });
      });
      grid.querySelectorAll('[data-cp-edit]').forEach(b => {
        b.addEventListener('click', () => {
          const mIdx = Number(b.dataset.cpEdit);
          const cp = state.customPhotos[mIdx];
          if (!cp) return;
          openPhotoEditor({ ...cp, month: mIdx, isEdit: true });
        });
      });
      grid.querySelectorAll('[data-cp-del]').forEach(b => {
        b.addEventListener('click', async () => {
          const mIdx = Number(b.dataset.cpDel);
          delete state.customPhotos[mIdx];
          delete state.frames[mIdx];
          saveJSON(FRAME_KEY, state.frames);
          await deleteCustomPhotoDB(mIdx);
          renderCustomSlots();
          renderMonth();
          if (state.view === 'gallery') renderGallery();
          toast(`${MONTHS[mIdx].name} restored to original`);
        });
      });
      grid.querySelectorAll('[data-cp-swap]').forEach(sel => {
        sel.addEventListener('change', async () => {
          const from = Number(sel.dataset.cpSwap);
          const to = Number(sel.value);
          if (isNaN(to) || sel.value === '') return;
          const a = state.customPhotos[from];
          const b = state.customPhotos[to];
          if (b) { state.customPhotos[from] = b; await saveCustomPhotoDB(from, b); }
          else { delete state.customPhotos[from]; await deleteCustomPhotoDB(from); }
          if (a) { state.customPhotos[to] = a; await saveCustomPhotoDB(to, a); }
          else { delete state.customPhotos[to]; await deleteCustomPhotoDB(to); }
          const fa = state.frames[from], fb = state.frames[to];
          if (fb) state.frames[from] = fb; else delete state.frames[from];
          if (fa) state.frames[to] = fa; else delete state.frames[to];
          saveJSON(FRAME_KEY, state.frames);
          renderCustomSlots();
          renderMonth();
          if (state.view === 'gallery') renderGallery();
          toast(`Swapped ${MONTHS[from].short} ↔ ${MONTHS[to].short}`);
        });
      });
    }

    function updateEditorPreview() {
      if (!activeEditor) return;
      const im = document.getElementById('photoEditorPreviewImg');
      im.src = activeEditor.img;
      im.style.objectFit = activeEditor.fit || 'cover';
      im.style.objectPosition = `${activeEditor.x}% ${activeEditor.y}%`;
      const sx = (activeEditor.widthPct / 100) * (activeEditor.zoom / 100);
      const sy = (activeEditor.heightPct / 100) * (activeEditor.zoom / 100);
      im.style.transform = `scale(${sx}, ${sy})`;
      im.style.transformOrigin = `${activeEditor.x}% ${activeEditor.y}%`;
      document.getElementById('edWidthSlider').value = activeEditor.widthPct;
      document.getElementById('edWidthVal').textContent = `${activeEditor.widthPct}%`;
      document.getElementById('edHeightSlider').value = activeEditor.heightPct;
      document.getElementById('edHeightVal').textContent = `${activeEditor.heightPct}%`;
      document.getElementById('edZoomSlider').value = activeEditor.zoom;
      document.getElementById('edZoomVal').textContent = `${activeEditor.zoom}%`;
      const isCov = activeEditor.fit !== 'contain';
      document.getElementById('editorFitCoverBtn').className = isCov
        ? 'px-2.5 py-1 rounded-full text-[10px] font-bold bg-cyan-300 text-slate-950'
        : 'px-2.5 py-1 rounded-full text-[10px] font-semibold bg-white/10 text-slate-200';
      document.getElementById('editorFitContainBtn').className = !isCov
        ? 'px-2.5 py-1 rounded-full text-[10px] font-bold bg-cyan-300 text-slate-950'
        : 'px-2.5 py-1 rounded-full text-[10px] font-semibold bg-white/10 text-slate-200';
    }

    function openPhotoEditor(item) {
      activeEditor = {
        img: item.img,
        x: item.x ?? 50,
        y: item.y ?? 50,
        zoom: item.zoom ?? 100,
        widthPct: item.widthPct ?? 100,
        heightPct: item.heightPct ?? 100,
        fit: item.fit || 'cover',
        month: item.month ?? nextEmptyMonth(),
        fileName: item.fileName || '',
        autoEdition: item.autoEdition || '',
        autoSeason: item.autoSeason || '',
        origMonth: item.isEdit ? item.month : null,
        isEdit: !!item.isEdit
      };
      document.getElementById('photosModalTitle').textContent = activeEditor.isEdit ? 'Edit Photo & Month' : 'Adjust Photo & Assign Month';
      document.getElementById('photosGridPane').classList.add('hidden');
      document.getElementById('photoEditorPane').classList.remove('hidden');

      const qLen = photoQueue.length;
      document.getElementById('editorQueueLabel').textContent = activeEditor.isEdit
        ? `Editing ${MONTHS[activeEditor.month].name}`
        : (qLen > 0 ? `Adjust Photo (${qLen} more queued)` : 'Adjust Photo Size & Position');
      document.getElementById('editorSaveBtn').textContent = qLen > 0 ? 'Save & Next' : 'Save Photo';

      const sel = document.getElementById('edMonthSelect');
      sel.innerHTML = MONTHS.map((m, i) => {
        const occupied = !!state.customPhotos[i] && i !== activeEditor.origMonth;
        return `<option value="${i}" ${i === activeEditor.month ? 'selected' : ''}>${m.num} — ${m.name}${occupied ? ' (Has custom photo)' : ''}</option>`;
      }).join('');
      const updateHint = () => {
        const target = Number(sel.value);
        const occ = !!state.customPhotos[target] && target !== activeEditor.origMonth;
        document.getElementById('edMonthHint').textContent = occ
          ? `Saving will replace the existing custom photo on ${MONTHS[target].name}.`
          : `Will appear on ${MONTHS[target].name} 2027.`;
      };
      sel.onchange = updateHint;
      updateHint();
      updateEditorPreview();
    }

    function advancePhotoQueueOrGrid() {
      if (photoQueue.length > 0) {
        const next = photoQueue.shift();
        openPhotoEditor(next);
      } else {
        showPhotosGridPane();
      }
    }

    document.getElementById('menuPhotosBtn').addEventListener('click', openPhotosModal);
    document.getElementById('closePhotosBtn').addEventListener('click', () => { photoQueue = []; document.getElementById('photosModal').classList.add('hidden'); });
    document.getElementById('donePhotosBtn').addEventListener('click', () => { photoQueue = []; document.getElementById('photosModal').classList.add('hidden'); renderMonth(); if (state.view === 'gallery') renderGallery(); });

    document.getElementById('customPhotoMultiInput').addEventListener('change', async e => {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      if (!files.length) return;
      const room = 12 - customCount();
      if (room <= 0) { toast('Limit reached (12/12). Use Replace or Edit on any month.'); return; }
      const picked = files.slice(0, room);
      if (files.length > room) toast(`Max 12 photos — loading first ${room}.`);
      const used = new Set(Object.keys(state.customPhotos).map(Number));
      for (const f of picked) {
        try {
          const dataUrl = await readImageCompressed(f);
          let slot = 0;
          while (used.has(slot) && slot < 12) slot++;
          if (slot >= 12) slot = 0;
          used.add(slot);
          photoQueue.push({ img: dataUrl, month: slot, fileName: f.name || '' });
        } catch (_) {}
      }
      if (photoQueue.length) openPhotoEditor(photoQueue.shift());
    });

    document.getElementById('customPhotoSingleInput').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f || replaceTargetMonth === null) return;
      try {
        const dataUrl = await readImageCompressed(f);
        photoQueue = [];
        openPhotoEditor({ img: dataUrl, month: replaceTargetMonth, fileName: f.name || '' });
      } catch (_) { toast('Could not read that image'); }
    });

    document.getElementById('edWidthSlider').addEventListener('input', e => { if (!activeEditor) return; activeEditor.widthPct = Number(e.target.value); updateEditorPreview(); });
    document.getElementById('edHeightSlider').addEventListener('input', e => { if (!activeEditor) return; activeEditor.heightPct = Number(e.target.value); updateEditorPreview(); });
    document.getElementById('edZoomSlider').addEventListener('input', e => { if (!activeEditor) return; activeEditor.zoom = Number(e.target.value); updateEditorPreview(); });
    document.getElementById('editorFitCoverBtn').addEventListener('click', () => { if (!activeEditor) return; activeEditor.fit = 'cover'; updateEditorPreview(); });
    document.getElementById('editorFitContainBtn').addEventListener('click', () => { if (!activeEditor) return; activeEditor.fit = 'contain'; updateEditorPreview(); });
    document.getElementById('editorResetBtn').addEventListener('click', () => {
      if (!activeEditor) return;
      activeEditor.x = 50; activeEditor.y = 50; activeEditor.zoom = 100; activeEditor.widthPct = 100; activeEditor.heightPct = 100; activeEditor.fit = 'cover';
      updateEditorPreview();
    });

    const edStage = document.getElementById('photoEditorStage');
    const edStart = (x, y) => { if (!activeEditor) return; edDrag = true; edSx = x; edSy = y; edFx0 = activeEditor.x; edFy0 = activeEditor.y; };
    const edMove = (x, y) => {
      if (!edDrag || !activeEditor) return;
      const r = edStage.getBoundingClientRect();
      const dx = ((x - edSx) / Math.max(1, r.width)) * 100;
      const dy = ((y - edSy) / Math.max(1, r.height)) * 100;
      activeEditor.x = Math.max(0, Math.min(100, edFx0 - dx * 1.1));
      activeEditor.y = Math.max(0, Math.min(100, edFy0 - dy * 1.1));
      updateEditorPreview();
    };
    const edEnd = () => { edDrag = false; };
    edStage.addEventListener('mousedown', e => edStart(e.clientX, e.clientY));
    window.addEventListener('mousemove', e => edMove(e.clientX, e.clientY));
    window.addEventListener('mouseup', edEnd);
    edStage.addEventListener('touchstart', e => { if (e.touches[0]) edStart(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
    window.addEventListener('touchmove', e => { if (edDrag && e.touches[0]) edMove(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
    window.addEventListener('touchend', edEnd);

    document.getElementById('editorCancelBtn').addEventListener('click', () => { activeEditor = null; advancePhotoQueueOrGrid(); });
    document.getElementById('editorSaveBtn').addEventListener('click', async () => {
      if (!activeEditor) return;
      const target = Number(document.getElementById('edMonthSelect').value);
      const autoCap = (activeEditor.autoEdition && activeEditor.origMonth === target && !activeEditor.fileName)
        ? { edition: activeEditor.autoEdition, season: activeEditor.autoSeason }
        : await analyzeImageMood(activeEditor.img, target, activeEditor.fileName);
      const record = {
        img: activeEditor.img,
        x: activeEditor.x,
        y: activeEditor.y,
        zoom: activeEditor.zoom,
        widthPct: activeEditor.widthPct,
        heightPct: activeEditor.heightPct,
        fit: activeEditor.fit,
        autoEdition: autoCap.edition,
        autoSeason: autoCap.season
      };
      if (activeEditor.isEdit && activeEditor.origMonth !== null && activeEditor.origMonth !== target) {
        delete state.customPhotos[activeEditor.origMonth];
        await deleteCustomPhotoDB(activeEditor.origMonth);
      }
      state.customPhotos[target] = record;
      state.frames[target] = { x: record.x, y: record.y, zoom: record.zoom };
      saveJSON(FRAME_KEY, state.frames);
      await saveCustomPhotoDB(target, record);
      state.month = target;
      renderMonth();
      if (state.view === 'gallery') renderGallery();
      toast(`Saved photo to ${MONTHS[target].name}!`);
      activeEditor = null;
      advancePhotoQueueOrGrid();
    });

    document.getElementById('resetAllCustomPhotosBtn').addEventListener('click', async () => {
      state.customPhotos = {};
      state.frames = {};
      saveJSON(FRAME_KEY, state.frames);
      await clearAllCustomPhotosDB();
      renderCustomSlots();
      renderMonth();
      if (state.view === 'gallery') renderGallery();
      toast('All 12 months restored to original artwork');
    });

    updateJobTxt();
    showView('gallery');
    loadAllCustomPhotos();

    // --- PWA Install Prompt (No App Store / Native App Required) ---
    let deferredInstallPrompt = null;
    const isStandaloneApp = () =>
      window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const isIOS = () => /iphone|ipad|ipod/i.test(window.navigator.userAgent);

    function updateInstallUI() {
      const titleEl = document.getElementById('menuInstallTitle');
      const subEl = document.getElementById('menuInstallSub');
      const hdrBtn = document.getElementById('headerInstallBtn');
      if (isStandaloneApp()) {
        if (titleEl) titleEl.textContent = 'App Installed';
        if (subEl) subEl.textContent = 'Running in standalone mode';
        if (hdrBtn) hdrBtn.classList.add('hidden');
      } else if (deferredInstallPrompt) {
        if (titleEl) titleEl.textContent = 'Install App Now';
        if (subEl) subEl.textContent = 'One tap • Works offline on phone';
        if (hdrBtn) hdrBtn.classList.remove('hidden');
      } else if (isIOS()) {
        if (titleEl) titleEl.textContent = 'Add to Home Screen';
        if (subEl) subEl.textContent = 'Tap for iPhone Safari steps';
      } else {
        if (titleEl) titleEl.textContent = 'Install App';
        if (subEl) subEl.textContent = 'Add to phone home screen';
      }
    }

    function openInstallGuide() {
      const modal = document.getElementById('installModal');
      const body = document.getElementById('installModalBody');
      if (!modal || !body) return;
      if (isIOS()) {
        body.innerHTML = `
          <div class="space-y-2.5 text-xs text-slate-200 leading-relaxed">
            <p class="font-semibold text-white">On iPhone / iPad (Safari):</p>
            <ol class="list-decimal pl-5 space-y-1.5">
              <li>Tap the <strong>Share</strong> icon (square with arrow pointing up) at the bottom of Safari.</li>
              <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
              <li>Tap <strong>Add</strong> — the One Piece 2027 icon will appear on your home screen and open full-screen like an app.</li>
            </ol>
          </div>`;
      } else {
        body.innerHTML = `
          <div class="space-y-2.5 text-xs text-slate-200 leading-relaxed">
            <p class="font-semibold text-white">On Android (Chrome / Samsung Internet / Edge):</p>
            <ol class="list-decimal pl-5 space-y-1.5">
              <li>Open your deployed <strong>GitHub Pages HTTPS URL</strong> in Chrome or Samsung Internet.</li>
              <li>Tap the browser menu (<strong>&vellip;</strong>) and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
              <li>Confirm <strong>Install</strong> — it installs as a standalone app with offline support and no App Store needed.</li>
            </ol>
            <p class="text-[11px] text-amber-300 pt-1">Note: Browsers only unlock the automatic one-tap popup after hosting on HTTPS (such as GitHub Pages).</p>
          </div>`;
      }
      modal.classList.remove('hidden');
      document.getElementById('menuDrawer').classList.add('hidden');
    }

    async function triggerInstall() {
      if (isStandaloneApp()) {
        toast('Already installed as an app!');
        return;
      }
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          toast('Installing One Piece 2027 app...');
        }
        deferredInstallPrompt = null;
        updateInstallUI();
        document.getElementById('menuDrawer').classList.add('hidden');
        return;
      }
      openInstallGuide();
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      updateInstallUI();
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      updateInstallUI();
      toast('One Piece 2027 installed!');
    });

    document.getElementById('menuInstallBtn')?.addEventListener('click', triggerInstall);
    document.getElementById('headerInstallBtn')?.addEventListener('click', triggerInstall);
    document.getElementById('closeInstallModalBtn')?.addEventListener('click', () => {
      document.getElementById('installModal').classList.add('hidden');
    });
    document.getElementById('installModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'installModal') e.currentTarget.classList.add('hidden');
    });

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }
    updateInstallUI();
