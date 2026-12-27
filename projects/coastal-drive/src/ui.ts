import * as THREE from 'three';
import {
  ALL_UPGRADES_ON,
  BASELINE_UPGRADES,
  countActiveUpgrades,
  UPGRADE_LIST,
  type AiCarEntity,
  type CameraMode,
  type CarSpec,
  type CarState,
  type GameMode,
  type GraphicsSettings,
  type QualityTier,
  type TimeOfDay,
  type ToastEvent,
  type UpgradeKey,
} from './types';
import type { CoastalTrack } from './track';
import type { CoastalApiClient } from './api';

export interface TouchInputState {
  left: boolean;
  right: boolean;
  gas: boolean;
  brake: boolean;
  drift: boolean;
  nitro: boolean;
}

export interface UiCallbacks {
  onStartRace(mode: GameMode, spec: CarSpec): void;
  onChangeRaceSetup(mode: GameMode, spec: CarSpec): void;
  onRestart(): void;
  onCycleCamera(): void;
  onToggleMute(): boolean;
  onToggleUpgrade(key: UpgradeKey): void;
  onSetAllUpgrades(enabled: boolean): void;
  onStepNextUpgrade(): void;
  onSetTimeOfDay(tod: TimeOfDay): void;
  onSetWetRoad(wet: boolean): void;
  onSetQuality(q: QualityTier): void;
  onSetSplitCompare(enabled: boolean, pos?: number): void;
  onSelectGhost(ghostId: string): void;
  onToggleGhost(enabled: boolean): void;
  onUploadBestGhost(): Promise<void>;
  onApplyPreset(settings: GraphicsSettings): void;
  onDrawerOpenChange(open: boolean): void;
}

function formatTimeMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '--:--.--';
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((totalSec * 100) % 100);
  return `${mins}:${secs.toString().padStart(2, '0')}.${hundredths.toString().padStart(2, '0')}`;
}

export class CoastalUI {
  public touch: TouchInputState = {
    left: false,
    right: false,
    gas: false,
    brake: false,
    drift: false,
    nitro: false,
  };

  private cb: UiCallbacks;
  private api: CoastalApiClient;
  private track: CoastalTrack;
  private selectedMode: GameMode = 'circuit';
  private selectedSpec: CarSpec = 'arcade';
  private activeTab: 'graphics' | 'leaderboard' | 'ghosts' | 'profile' = 'graphics';
  private drawerOpen = false;
  private lbSort: 'lap' | 'drift' | 'speed' = 'lap';
  private ghostEnabled = true;

  // DOM references
  private titleOverlay: HTMLElement;
  private startBtn: HTMLButtonElement;
  private hudRoot: HTMLElement;
  private finishOverlay: HTMLElement;
  private drawerEl: HTMLElement;
  private drawerBody: HTMLElement;
  private splitHandle: HTMLElement;
  private touchRoot: HTMLElement;

  private speedVal: HTMLElement;
  private gearBadge: HTMLElement;
  private rpmFill: HTMLElement;
  private nitroFill: HTMLElement;
  private lapVal: HTMLElement;
  private timerVal: HTMLElement;
  private bestVal: HTMLElement;
  private driftVal: HTMLElement;
  private activeComboEl: HTMLElement;
  private upgradesBadge: HTMLElement;
  private fpsVal: HTMLElement;
  private toastContainer: HTMLElement;
  private minimapCanvas: HTMLCanvasElement;
  private minimapCtx: CanvasRenderingContext2D;
  private muteBtn: HTMLButtonElement;
  private camBtn: HTMLButtonElement;

  private minimapBounds = { minX: -300, maxX: 300, minZ: -300, maxZ: 300 };
  private toasts: ToastEvent[] = [];
  private hudAccum = 1; // throttle DOM HUD writes to ~20 Hz

  constructor(track: CoastalTrack, api: CoastalApiClient, cb: UiCallbacks) {
    this.track = track;
    this.api = api;
    this.cb = cb;

    // Precompute minimap bounds
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const sp of track.samples) {
      if (sp.pos.x < minX) minX = sp.pos.x;
      if (sp.pos.x > maxX) maxX = sp.pos.x;
      if (sp.pos.z < minZ) minZ = sp.pos.z;
      if (sp.pos.z > maxZ) maxZ = sp.pos.z;
    }
    const pad = 34;
    this.minimapBounds = { minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad };

    this.titleOverlay = document.getElementById('title-overlay')!;
    this.startBtn = document.getElementById('btn-start') as HTMLButtonElement;
    this.hudRoot = document.getElementById('hud-root')!;
    this.finishOverlay = document.getElementById('finish-overlay')!;
    this.drawerEl = document.getElementById('side-drawer')!;
    this.drawerBody = document.getElementById('drawer-body')!;
    this.splitHandle = document.getElementById('split-handle')!;
    this.touchRoot = document.getElementById('touch-controls')!;

    this.speedVal = document.getElementById('hud-speed')!;
    this.gearBadge = document.getElementById('hud-gear')!;
    this.rpmFill = document.getElementById('hud-rpm-fill')!;
    this.nitroFill = document.getElementById('hud-nitro-fill')!;
    this.lapVal = document.getElementById('hud-lap')!;
    this.timerVal = document.getElementById('hud-timer')!;
    this.bestVal = document.getElementById('hud-best')!;
    this.driftVal = document.getElementById('hud-drift')!;
    this.activeComboEl = document.getElementById('hud-combo')!;
    this.upgradesBadge = document.getElementById('hud-upgrades-badge')!;
    this.fpsVal = document.getElementById('hud-fps')!;
    this.toastContainer = document.getElementById('toast-container')!;
    this.minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;
    this.muteBtn = document.getElementById('btn-mute') as HTMLButtonElement;
    this.camBtn = document.getElementById('btn-cam') as HTMLButtonElement;

    this.bindEvents();
  }

  private bindEvents(): void {
    // Title screen is PLAY-only; mode/spec live in the GFX / MENU drawer.
    this.startBtn.addEventListener('click', () => {
      this.cb.onStartRace(this.selectedMode, this.selectedSpec);
    });

    document.getElementById('btn-race-again')?.addEventListener('click', () => {
      this.finishOverlay.classList.add('hidden');
      this.cb.onRestart();
    });

    document.getElementById('btn-drawer-toggle')?.addEventListener('click', () => {
      this.setDrawerOpen(!this.drawerOpen);
    });
    document.getElementById('btn-drawer-close')?.addEventListener('click', () => {
      this.setDrawerOpen(false);
    });

    this.camBtn.addEventListener('click', () => this.cb.onCycleCamera());
    this.muteBtn.addEventListener('click', () => {
      const muted = this.cb.onToggleMute();
      this.muteBtn.textContent = muted ? 'MUTE: ON' : 'SFX';
    });
    document.getElementById('btn-restart')?.addEventListener('click', () => this.cb.onRestart());

    // Drawer tabs
    document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab as typeof this.activeTab;
        document.querySelectorAll('[data-tab]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.renderDrawerContent();
      });
    });

    // Live draggable Before/After Split-Screen Slider
    let draggingSplit = false;
    const updateSplitFromClientX = (clientX: number) => {
      const pos = THREE.MathUtils.clamp(clientX / Math.max(1, window.innerWidth), 0.08, 0.92);
      this.splitHandle.style.left = `${pos * 100}%`;
      this.cb.onSetSplitCompare(true, pos);
    };
    this.splitHandle.addEventListener('pointerdown', (e) => {
      draggingSplit = true;
      this.splitHandle.setPointerCapture(e.pointerId);
      updateSplitFromClientX(e.clientX);
    });
    this.splitHandle.addEventListener('pointermove', (e) => {
      if (draggingSplit) updateSplitFromClientX(e.clientX);
    });
    this.splitHandle.addEventListener('pointerup', () => {
      draggingSplit = false;
    });

    // Mobile Touch Controls (pointer-safe multi-touch)
    const bindTouchBtn = (id: string, key: keyof TouchInputState) => {
      const el = document.getElementById(id);
      if (!el) return;
      const setState = (val: boolean) => {
        this.touch[key] = val;
        el.classList.toggle('pressed', val);
      };
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        setState(true);
      });
      el.addEventListener('pointerup', (e) => {
        e.preventDefault();
        setState(false);
      });
      el.addEventListener('pointercancel', () => setState(false));
      el.addEventListener('lostpointercapture', () => setState(false));
    };
    bindTouchBtn('tc-left', 'left');
    bindTouchBtn('tc-right', 'right');
    bindTouchBtn('tc-gas', 'gas');
    bindTouchBtn('tc-brake', 'brake');
    bindTouchBtn('tc-drift', 'drift');
    bindTouchBtn('tc-nitro', 'nitro');

  }

  public setReady(): void {
    this.startBtn.removeAttribute('disabled');
    this.startBtn.dataset.gate = 'ready';
    this.startBtn.textContent = 'PLAY';
  }

  public setScreen(screen: 'title' | 'playing' | 'gameover'): void {
    this.titleOverlay.classList.toggle('hidden', screen !== 'title');
    this.hudRoot.classList.toggle('hidden', screen === 'title');
    this.finishOverlay.classList.toggle('hidden', screen !== 'gameover');
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 900;
    this.touchRoot.classList.toggle('hidden', screen !== 'playing' || !isCoarse);
  }

  public showFinishSummary(state: CarState): void {
    const el = document.getElementById('finish-stats');
    if (el) {
      el.innerHTML = `
        <div class="stat-row"><span>TOTAL TIME</span><strong>${formatTimeMs(state.totalTimeMs)}</strong></div>
        <div class="stat-row"><span>BEST LAP</span><strong>${formatTimeMs(state.bestLapMs)}</strong></div>
        <div class="stat-row"><span>DRIFT SCORE</span><strong>${Math.round(state.driftScore).toLocaleString()}</strong></div>
        <div class="stat-row"><span>TOP SPEED</span><strong>${Math.round(state.topSpeedKmh)} KM/H</strong></div>
        <div class="stat-row"><span>NEAR MISSES</span><strong>${state.nearMisses}</strong></div>
      `;
    }
    this.setScreen('gameover');
  }

  public setDrawerOpen(open: boolean): void {
    if (open === this.drawerOpen) return;
    this.drawerOpen = open;
    this.drawerEl.classList.toggle('open', open);
    document.body.classList.toggle('drawer-open', open);
    document.getElementById('drawer-paused')?.classList.toggle('hidden', !open);
    if (open) this.renderDrawerContent();
    this.cb.onDrawerOpenChange(open);
  }

  public isDrawerOpen(): boolean {
    return this.drawerOpen;
  }

  public pushToast(toast: ToastEvent): void {
    this.toasts.push(toast);
    if (this.toasts.length > 3) this.toasts.shift();
    this.renderToasts();
  }

  private renderToasts(): void {
    this.toastContainer.innerHTML = this.toasts
      .map(
        (t) => `<div class="toast-pill" style="border-color:${t.color}">
          <span style="color:${t.color}">${t.text}</span>
          ${t.subtext ? `<small>${t.subtext}</small>` : ''}
        </div>`
      )
      .join('');
  }

  private lastSettings: GraphicsSettings | null = null;

  public syncGraphicsUI(settings: GraphicsSettings): void {
    this.lastSettings = settings;
    const count = countActiveUpgrades(settings.upgrades);
    this.upgradesBadge.textContent = `${count}/11 ON`;
    this.upgradesBadge.classList.toggle('all-on', count === 11);

    this.splitHandle.classList.toggle('hidden', !settings.splitCompare);
    this.splitHandle.style.left = `${settings.splitPosition * 100}%`;


    if (this.drawerOpen && this.activeTab === 'graphics') {
      this.renderDrawerContent();
    }
  }

  /** Keep drawer Race Mode / Handling chips in sync with the live sim. */
  public syncRaceSetup(mode: GameMode, spec: CarSpec): void {
    this.selectedMode = mode;
    this.selectedSpec = spec;
    if (this.drawerOpen && this.activeTab === 'graphics') this.renderDrawerContent();
  }

  public updateHud(params: {
    dt: number;
    state: CarState;
    fps: number;
    cameraMode: CameraMode;
    aiCars: AiCarEntity[];
    ghostPos: THREE.Vector3 | null;
  }): void {
    const { dt, state, fps, cameraMode, aiCars, ghostPos } = params;
    // DOM writes + minimap canvas every frame cause layout/paint jank on
    // phones; 20 Hz is indistinguishable for numbers/minimap.
    this.hudAccum += dt;
    if (this.hudAccum < 0.05 && dt > 0) return;
    const hudStep = Math.max(this.hudAccum, dt);
    this.hudAccum = 0;

    // Expire toasts
    let toastChanged = false;
    for (let i = this.toasts.length - 1; i >= 0; i--) {
      this.toasts[i].ttl -= hudStep;
      if (this.toasts[i].ttl <= 0) {
        this.toasts.splice(i, 1);
        toastChanged = true;
      }
    }
    if (toastChanged) this.renderToasts();

    this.speedVal.textContent = String(Math.round(state.speedKmh)).padStart(3, '0');
    this.gearBadge.textContent = state.gear === -1 ? 'R' : String(state.gear);

    const rpmPct = THREE.MathUtils.clamp((state.rpm - 900) / 7500, 0, 1) * 100;
    this.rpmFill.style.width = `${rpmPct.toFixed(1)}%`;
    this.rpmFill.classList.toggle('redline', state.rpm > 7400);

    this.nitroFill.style.width = `${state.nitro.toFixed(1)}%`;
    this.nitroFill.classList.toggle('active', state.isNitro);

    this.lapVal.textContent =
      state.totalLaps > 100 ? `ENDLESS · LAP ${state.lap}` : `LAP ${state.lap}/${state.totalLaps}`;
    this.timerVal.textContent = formatTimeMs(state.lapTimeMs);
    this.bestVal.textContent = formatTimeMs(state.bestLapMs);
    this.driftVal.textContent = Math.round(state.driftScore).toLocaleString();

    if (state.activeDriftPoints > 15) {
      this.activeComboEl.classList.remove('hidden');
      this.activeComboEl.textContent = `DRIFT x${state.driftCombo}  +${Math.round(state.activeDriftPoints).toLocaleString()}`;
    } else {
      this.activeComboEl.classList.add('hidden');
    }

    this.fpsVal.textContent = `${Math.round(fps)} FPS`;
    this.camBtn.textContent = cameraMode === 'chase' ? 'CAM: CHASE' : cameraMode === 'cockpit' ? 'CAM: HOOD' : 'CAM: ORBIT';

    this.drawMinimap(state, aiCars, ghostPos);
  }

  private drawMinimap(state: CarState, aiCars: AiCarEntity[], ghostPos: THREE.Vector3 | null): void {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const { minX, maxX, minZ, maxZ } = this.minimapBounds;
    const mapX = (x: number) => ((x - minX) / (maxX - minX)) * (w - 16) + 8;
    const mapY = (z: number) => ((z - minZ) / (maxZ - minZ)) * (h - 16) + 8;

    // Circuit spline
    ctx.beginPath();
    const samples = this.track.samples;
    for (let i = 0; i < samples.length; i += 4) {
      const x = mapX(samples[i].pos.x);
      const y = mapY(samples[i].pos.z);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,212,145,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Start/Finish marker
    const sfX = mapX(samples[0].pos.x);
    const sfY = mapY(samples[0].pos.z);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sfX - 3, sfY - 3, 6, 6);

    // AI traffic dots
    ctx.fillStyle = '#ff9944';
    for (const ai of aiCars) {
      ctx.beginPath();
      ctx.arc(mapX(ai.pos.x), mapY(ai.pos.z), 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ghost dot
    if (ghostPos) {
      ctx.fillStyle = '#38e8ff';
      ctx.beginPath();
      ctx.arc(mapX(ghostPos.x), mapY(ghostPos.z), 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player directional arrow
    const px = mapX(state.pos.x);
    const py = mapY(state.pos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-state.yaw + Math.PI);
    ctx.fillStyle = '#ff2a32';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private renderDrawerContent(): void {
    if (this.activeTab === 'graphics') {
      this.renderGraphicsTab();
    } else if (this.activeTab === 'leaderboard') {
      void this.renderLeaderboardTab();
    } else if (this.activeTab === 'ghosts') {
      void this.renderGhostsTab();
    } else {
      void this.renderProfileTab();
    }
  }

  private renderGraphicsTab(): void {
    const s = this.lastSettings;
    if (!s) return;
    const activeCount = countActiveUpgrades(s.upgrades);

    this.drawerBody.innerHTML = `
      <div class="drawer-section">
        <div class="section-label">Race Mode</div>
        <div class="btn-row">
          <button class="chip-btn ${this.selectedMode === 'circuit' ? 'active' : ''}" data-race-mode="circuit">3-Lap Circuit</button>
          <button class="chip-btn ${this.selectedMode === 'endless' ? 'active' : ''}" data-race-mode="endless">Endless Highway</button>
        </div>
        <div class="section-label">Handling Spec</div>
        <div class="btn-row">
          <button class="chip-btn ${this.selectedSpec === 'arcade' ? 'active' : ''}" data-race-spec="arcade">Arcade-Sim</button>
          <button class="chip-btn ${this.selectedSpec === 'drift' ? 'active' : ''}" data-race-spec="drift">Drift Spec</button>
        </div>
        <div class="upg-desc">Changing Race Mode or Handling restarts the race immediately with the new setup.</div>
        <div class="upg-desc">Controls: WASD / Arrows drive · SPACE drift · SHIFT nitro · C camera · R restart · M mute · gamepad supported · touch pads on mobile.</div>
      </div>

      <div class="drawer-section">
        <div class="btn-row">
          <button class="chip-btn ${activeCount === 0 ? 'active' : ''}" id="gfx-baseline">Baseline (0)</button>
          <button class="chip-btn" id="gfx-step">+1 Next</button>
          <button class="chip-btn ${activeCount === 11 ? 'active' : ''}" id="gfx-all">All 11 On</button>
        </div>
        <div class="split-row">
          <label class="toggle-inline">
            <input type="checkbox" id="gfx-split" ${s.splitCompare ? 'checked' : ''} />
            <span>Live Before/After Split Slider</span>
          </label>
          <label class="toggle-inline">
            <input type="checkbox" id="gfx-wet" ${s.wetRoad ? 'checked' : ''} />
            <span>Wet Road Sheen</span>
          </label>
        </div>
      </div>

      <div class="drawer-section">
        <div class="section-label">Time of Day</div>
        <div class="btn-row">
          ${(['golden', 'dusk', 'dawn'] as TimeOfDay[])
            .map(
              (tod) => `<button class="chip-btn ${s.timeOfDay === tod ? 'active' : ''}" data-tod="${tod}">
                ${tod === 'golden' ? 'Golden Hour' : tod === 'dusk' ? 'Coastal Dusk' : 'Misty Dawn'}
              </button>`
            )
            .join('')}
        </div>
      </div>

      <div class="drawer-section">
        <div class="section-label">Performance Scaler</div>
        <div class="btn-row">
          ${(['auto', 'low', 'medium', 'high', 'ultra'] as QualityTier[])
            .map(
              (q) => `<button class="chip-btn ${s.quality === q ? 'active' : ''}" data-qual="${q}">${q.toUpperCase()}</button>`
            )
            .join('')}
        </div>
      </div>

      <div class="drawer-section">
        <div class="section-label">11 Live Stackable Upgrades (${activeCount}/11)</div>
        <div class="upgrade-list">
          ${UPGRADE_LIST.map((u) => {
            const on = s.upgrades[u.key];
            return `<button class="upgrade-item ${on ? 'on' : ''}" data-upg="${u.key}">
              <div class="upg-head">
                <span class="upg-num">${u.index}</span>
                <span class="upg-title">${u.label}</span>
                <span class="upg-state">${on ? 'ON' : 'OFF'}</span>
              </div>
              <div class="upg-desc">${u.description}</div>
            </button>`;
          }).join('')}
        </div>
      </div>
    `;

    this.drawerBody.querySelectorAll<HTMLButtonElement>('[data-race-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        const mode = b.dataset.raceMode as GameMode;
        if (mode !== this.selectedMode) this.cb.onChangeRaceSetup(mode, this.selectedSpec);
      });
    });
    this.drawerBody.querySelectorAll<HTMLButtonElement>('[data-race-spec]').forEach((b) => {
      b.addEventListener('click', () => {
        const spec = b.dataset.raceSpec as CarSpec;
        if (spec !== this.selectedSpec) this.cb.onChangeRaceSetup(this.selectedMode, spec);
      });
    });
    this.drawerBody.querySelector('#gfx-baseline')?.addEventListener('click', () => this.cb.onSetAllUpgrades(false));
    this.drawerBody.querySelector('#gfx-step')?.addEventListener('click', () => this.cb.onStepNextUpgrade());
    this.drawerBody.querySelector('#gfx-all')?.addEventListener('click', () => this.cb.onSetAllUpgrades(true));
    this.drawerBody.querySelector('#gfx-split')?.addEventListener('change', (e) => {
      this.cb.onSetSplitCompare((e.target as HTMLInputElement).checked);
    });
    this.drawerBody.querySelector('#gfx-wet')?.addEventListener('change', (e) => {
      this.cb.onSetWetRoad((e.target as HTMLInputElement).checked);
    });
    this.drawerBody.querySelectorAll<HTMLButtonElement>('[data-tod]').forEach((b) => {
      b.addEventListener('click', () => this.cb.onSetTimeOfDay(b.dataset.tod as TimeOfDay));
    });
    this.drawerBody.querySelectorAll<HTMLButtonElement>('[data-qual]').forEach((b) => {
      b.addEventListener('click', () => this.cb.onSetQuality(b.dataset.qual as QualityTier));
    });
    this.drawerBody.querySelectorAll<HTMLButtonElement>('[data-upg]').forEach((b) => {
      b.addEventListener('click', () => this.cb.onToggleUpgrade(b.dataset.upg as UpgradeKey));
    });
  }

  private async renderLeaderboardTab(): Promise<void> {
    this.drawerBody.innerHTML = `<div class="drawer-section"><div class="section-label">Loading Leaderboard...</div></div>`;
    const runs = await this.api.getLeaderboard({ sort: this.lbSort });
    this.drawerBody.innerHTML = `
      <div class="drawer-section">
        <div class="btn-row">
          <button class="chip-btn ${this.lbSort === 'lap' ? 'active' : ''}" data-lbsort="lap">Best Lap</button>
          <button class="chip-btn ${this.lbSort === 'drift' ? 'active' : ''}" data-lbsort="drift">Drift Score</button>
          <button class="chip-btn ${this.lbSort === 'speed' ? 'active' : ''}" data-lbsort="speed">Top Speed</button>
        </div>
      </div>
      <div class="lb-table">
        ${runs
          .map(
            (r, idx) => `<div class="lb-row">
              <span class="lb-rank">#${idx + 1}</span>
              <div class="lb-main">
                <strong>${r.username}</strong>
                <small>${r.circuit.toUpperCase()} · ${r.carSpec.toUpperCase()}</small>
              </div>
              <div class="lb-val">
                ${
                  this.lbSort === 'lap'
                    ? formatTimeMs(r.bestLapMs)
                    : this.lbSort === 'drift'
                    ? `${r.driftScore.toLocaleString()} PTS`
                    : `${Math.round(r.topSpeedKmh)} KM/H`
                }
              </div>
            </div>`
          )
          .join('')}
      </div>
    `;
    this.drawerBody.querySelectorAll<HTMLButtonElement>('[data-lbsort]').forEach((b) => {
      b.addEventListener('click', () => {
        this.lbSort = b.dataset.lbsort as 'lap' | 'drift' | 'speed';
        void this.renderLeaderboardTab();
      });
    });
  }

  private async renderGhostsTab(): Promise<void> {
    const ghosts = await this.api.getGhosts();
    this.drawerBody.innerHTML = `
      <div class="drawer-section">
        <label class="toggle-inline">
          <input type="checkbox" id="ghost-toggle" ${this.ghostEnabled ? 'checked' : ''} />
          <span>Show Live Ghost Car on Track</span>
        </label>
        <button class="chip-btn full" id="btn-upload-ghost">Upload Latest Lap Ghost</button>
      </div>
      <div class="drawer-section">
        <div class="section-label">Available Ghost Replays</div>
        <div class="lb-table">
          ${ghosts
            .map(
              (g) => `<div class="lb-row">
                <div class="lb-main">
                  <strong>${g.username}</strong>
                  <small>${formatTimeMs(g.lapTimeMs)} · ${Math.round(g.topSpeedKmh)} km/h</small>
                </div>
                <button class="chip-btn" data-ghost-id="${g.id}">RACE</button>
              </div>`
            )
            .join('')}
        </div>
      </div>
    `;
    this.drawerBody.querySelector('#ghost-toggle')?.addEventListener('change', (e) => {
      this.ghostEnabled = (e.target as HTMLInputElement).checked;
      this.cb.onToggleGhost(this.ghostEnabled);
    });
    this.drawerBody.querySelector('#btn-upload-ghost')?.addEventListener('click', () => {
      void this.cb.onUploadBestGhost();
    });
    this.drawerBody.querySelectorAll<HTMLButtonElement>('[data-ghost-id]').forEach((b) => {
      b.addEventListener('click', () => this.cb.onSelectGhost(b.dataset.ghostId!));
    });
  }

  private async renderProfileTab(): Promise<void> {
    const player = this.api.currentPlayer;
    const presets = await this.api.getPresets();
    this.drawerBody.innerHTML = `
      <div class="drawer-section">
        <div class="section-label">Driver Profile</div>
        <div class="profile-box">
          <strong>${player?.username ?? 'CoastalDriver'}</strong>
          <small>${player?.isGuest ? 'Guest Driver' : 'Registered Driver'}</small>
        </div>
        <div class="input-row">
          <input id="inp-username" type="text" placeholder="Driver Name" value="${player?.username ?? ''}" maxlength="24" />
          <button class="chip-btn" id="btn-guest-login">Set Name</button>
        </div>
      </div>
      <div class="drawer-section">
        <div class="section-label">Saved Graphics Presets</div>
        <div class="input-row">
          <input id="inp-preset-name" type="text" placeholder="Preset name..." maxlength="30" />
          <button class="chip-btn" id="btn-save-preset">Save Current</button>
        </div>
        <div class="lb-table">
          ${presets
            .map(
              (p) => `<div class="lb-row">
                <div class="lb-main">
                  <strong>${p.name}</strong>
                  <small>${countActiveUpgrades(p.settings.upgrades)}/11 · ${p.settings.timeOfDay}</small>
                </div>
                <div class="btn-row">
                  <button class="chip-btn" data-load-preset="${p.id}">LOAD</button>
                  ${p.playerId !== 'system' ? `<button class="chip-btn danger" data-del-preset="${p.id}">✕</button>` : ''}
                </div>
              </div>`
            )
            .join('')}
        </div>
      </div>
    `;

    this.drawerBody.querySelector('#btn-guest-login')?.addEventListener('click', async () => {
      const val = (this.drawerBody.querySelector('#inp-username') as HTMLInputElement).value;
      await this.api.loginGuest(val);
      void this.renderProfileTab();
    });

    this.drawerBody.querySelector('#btn-save-preset')?.addEventListener('click', async () => {
      if (!this.lastSettings) return;
      const val = (this.drawerBody.querySelector('#inp-preset-name') as HTMLInputElement).value || 'Custom Setup';
      await this.api.savePreset(val, this.lastSettings);
      void this.renderProfileTab();
    });

    this.drawerBody.querySelectorAll<HTMLButtonElement>('[data-load-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        const found = presets.find((p) => p.id === b.dataset.loadPreset);
        if (found) this.cb.onApplyPreset(found.settings);
      });
    });

    this.drawerBody.querySelectorAll<HTMLButtonElement>('[data-del-preset]').forEach((b) => {
      b.addEventListener('click', async () => {
        await this.api.deletePreset(b.dataset.delPreset!);
        void this.renderProfileTab();
      });
    });
  }
}

export { ALL_UPGRADES_ON, BASELINE_UPGRADES };
