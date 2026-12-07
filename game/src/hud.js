// Starfall Survey — the DOM interface: mission clock and survey count, the fuel and
// hull gauges, the helium-3 / xenocrystal / score figures, the discovery log, the
// discovery banner, and the title / pause / end overlays. The canvas owns the world;
// this file owns every word on screen.
import { MISSION } from './config.js';

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createHud() {
  const el = {
    hud: document.getElementById('hud'),
    clock: document.getElementById('clock'),
    dataDots: document.getElementById('data-dots'),
    dataCount: document.getElementById('data-count'),
    fuelBar: document.getElementById('fuel-bar'),
    fuelNum: document.getElementById('fuel-num'),
    hullBar: document.getElementById('hull-bar'),
    hullNum: document.getElementById('hull-num'),
    he3Num: document.getElementById('he3-num'),
    xenoNum: document.getElementById('xeno-num'),
    scoreNum: document.getElementById('score-num'),
    log: document.getElementById('log'),
    banner: document.getElementById('banner'),
    bannerTitle: document.getElementById('banner-title'),
    bannerSub: document.getElementById('banner-sub'),
    hint: document.getElementById('hint'),
    overlayTitle: document.getElementById('overlay-title'),
    overlayPaused: document.getElementById('overlay-paused'),
    overlayOver: document.getElementById('overlay-over'),
    overlayComplete: document.getElementById('overlay-complete'),
    overReason: document.getElementById('over-reason'),
    overScore: document.getElementById('over-score'),
    overBest: document.getElementById('over-best'),
    winScore: document.getElementById('win-score'),
    winBest: document.getElementById('win-best'),
    winDetail: document.getElementById('win-detail'),
  };

  let lastLogKey = '';
  let lastBannerKey = '';

  function renderLog(state) {
    const entries = state.log.slice(0, 6);
    const key = entries.map((e) => e.t + e.text).join('|');
    if (key === lastLogKey) return;
    lastLogKey = key;
    el.log.innerHTML = '';
    for (const entry of entries) {
      const li = document.createElement('li');
      li.className = `log-${entry.kind}`;
      li.textContent = entry.text;
      el.log.appendChild(li);
    }
  }

  function renderBanner(state) {
    const b = state.banner;
    const key = b ? `${b.title}|${b.sub}` : '';
    if (key === lastBannerKey) return;
    lastBannerKey = key;
    if (!b) {
      el.banner.classList.remove('show');
      return;
    }
    el.bannerTitle.textContent = b.title;
    el.bannerSub.textContent = b.sub;
    el.banner.classList.add('show');
  }

  /** Refresh every HUD figure from the world state. Call once a frame; cheap writes only. */
  function update(state, screen, best, muted) {
    const playing = screen === 'play' || screen === 'paused';
    el.hud.classList.toggle('hidden', !playing);
    el.hint.classList.toggle('hidden', screen !== 'play');
    el.overlayTitle.classList.toggle('hidden', screen !== 'title');
    el.overlayPaused.classList.toggle('hidden', screen !== 'paused');
    el.overlayOver.classList.toggle('hidden', screen !== 'over');
    el.overlayComplete.classList.toggle('hidden', screen !== 'complete');
    if (!playing) return;

    el.clock.textContent = `T-${fmtClock(state.clock)}`;
    el.clock.classList.toggle('low', state.clock < 60);
    el.dataCount.textContent = `${state.data}/${MISSION.worldsToSurvey}`;
    let dots = '';
    for (let i = 0; i < MISSION.worldsToSurvey; i += 1) dots += i < state.data ? '●' : '○';
    el.dataDots.textContent = dots;

    const fuelPct = Math.max(0, Math.round(state.fuel));
    el.fuelBar.style.width = `${fuelPct}%`;
    el.fuelBar.classList.toggle('low', fuelPct < 25);
    el.fuelNum.textContent = `${fuelPct}`;
    const hullPct = Math.max(0, Math.round(state.hull));
    el.hullBar.style.width = `${hullPct}%`;
    el.hullBar.classList.toggle('low', hullPct < 30);
    el.hullNum.textContent = `${hullPct}`;
    el.he3Num.textContent = String(state.he3);
    el.xenoNum.textContent = String(state.xeno);
    el.scoreNum.textContent = String(state.score);

    renderLog(state);
    renderBanner(state);
  }

  function showOver(state, best) {
    el.overReason.textContent = state.overReason;
    el.overScore.textContent = String(state.score);
    el.overBest.textContent = String(Math.max(best, state.score));
  }

  function showComplete(state, best) {
    el.winScore.textContent = String(state.score);
    el.winBest.textContent = String(Math.max(best, state.score));
    el.winDetail.textContent = `7 worlds · ${state.xeno} xenocrystals · ${state.he3} helium-3 · docked at Halcyon`;
  }

  return { update, showOver, showComplete };
}
