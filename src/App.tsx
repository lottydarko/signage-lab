import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Moon,
  Sun,
  Sunset,
} from 'lucide-react';
import {
  BILLBOARD_SITES,
  BUS_STOPS,
  METRO_STATIONS,
  POSTER_PILLARS,
} from './sim/mapData';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  LabSelection,
  mountSignageLab,
  SignageLabController,
  TimePresetId,
} from './lab/signageLabScene';

const INITIAL_SELECTION: LabSelection = {
  stopIdx: 4, // bs_5 — Soviet Monument Plaza (paired with pillar pp_bs_5)
  stationIdx: 0, // STN-1 — Central Station
  pillarIdx: 0, // pp_bs_5
  billboardIdx: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SignageLabController | null>(null);

  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [timePreset, setTimePreset] = useState<TimePresetId>('night');
  const [selection, setSelection] = useState<LabSelection>(INITIAL_SELECTION);
  const [dockOpen, setDockOpen] = useState(true);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const ctrl = mountSignageLab(el, INITIAL_SELECTION, 'night', 'overview');
    controllerRef.current = ctrl;
    return () => {
      ctrl.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === 'h') setDockOpen((v) => !v);
      if (k === '1') handleCamera('overview');
      if (k === '2') handleCamera('shelter');
      if (k === '3') handleCamera('metro');
      if (k === '4') handleCamera('billboard_pillar');
      if (k === 'd') handleTime('day');
      if (k === 'n') handleTime('night');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleCamera = (id: CameraPresetId) => {
    setCameraPreset(id);
    controllerRef.current?.setCameraPreset(id);
  };

  const handleTime = (id: TimePresetId) => {
    setTimePreset(id);
    controllerRef.current?.setTimePreset(id);
  };

  const stepSelection = (key: keyof LabSelection, delta: number, max: number) => {
    setSelection((prev) => {
      const next: LabSelection = {
        ...prev,
        [key]: (prev[key] + delta + max) % max,
      };
      controllerRef.current?.setSelection(next);
      return next;
    });
  };

  const activeStop = BUS_STOPS[selection.stopIdx];
  const activeStation = METRO_STATIONS[selection.stationIdx];
  const activePillar = POSTER_PILLARS[selection.pillarIdx];
  const activeBillboard = BILLBOARD_SITES[selection.billboardIdx];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b1016] text-slate-100 select-none">
      {/* Isolated WebGL mount — zero React children inside */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Minimal Top-Left Title Plate */}
      <header className="pointer-events-none absolute top-4 left-4 z-10 flex flex-col gap-1 border-l-2 border-amber-400/90 bg-[#0c1118]/92 px-3.5 py-2.5 shadow-lg">
        <div className="flex items-baseline gap-2.5">
          <h1 className="font-display text-base font-semibold tracking-wider text-slate-100 uppercase">
            Kaluga 2059
          </h1>
          <span className="font-mono-tech text-[11px] tracking-widest text-amber-400 uppercase">
            Signage Structures
          </span>
        </div>
        <div className="font-mono-tech flex items-center gap-3 text-[11px] text-slate-400">
          <span>{BUS_STOPS.length} Shelters</span>
          <span className="text-slate-600">/</span>
          <span>{METRO_STATIONS.length} Metro Walls</span>
          <span className="text-slate-600">/</span>
          <span>{BILLBOARD_SITES.length} Billboards</span>
          <span className="text-slate-600">/</span>
          <span>{POSTER_PILLARS.length} Pillars</span>
        </div>
      </header>

      {/* Top-Right Compact Time-of-Day Switcher */}
      <div className="absolute top-4 right-4 z-10 flex items-center border border-slate-700/80 bg-[#0c1118]/92 p-1 shadow-lg">
        {(
          [
            { id: 'day', label: 'Day', Icon: Sun },
            { id: 'dusk', label: 'Dusk', Icon: Sunset },
            { id: 'night', label: 'Night', Icon: Moon },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = timePreset === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleTime(id)}
              className={`flex cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'bg-amber-400 text-[#090d12]'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Collapsible Bottom Inspection Dock */}
      <div className="absolute right-4 bottom-4 left-4 z-10 mx-auto max-w-5xl">
        <div className="flex justify-end pb-1">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="flex cursor-pointer items-center gap-1.5 border border-slate-700/80 bg-[#0c1118]/92 px-2.5 py-1 font-mono-tech text-[11px] tracking-wider text-slate-300 uppercase hover:text-white"
            title="Toggle controls (H)"
          >
            {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            <span>{dockOpen ? 'Hide Dock (H)' : 'Controls (H)'}</span>
          </button>
        </div>

        {dockOpen && (
          <div className="border border-slate-700/80 bg-[#0c1118]/94 px-3.5 py-3 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1.5 flex items-center gap-1 font-mono-tech text-[11px] tracking-wider text-slate-400 uppercase">
                  <Camera className="h-3.5 w-3.5 text-amber-400" />
                  Views
                </span>
                {CAMERA_PRESETS.map((preset, idx) => {
                  const active = cameraPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleCamera(preset.id)}
                      className={`cursor-pointer border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                          : 'border-slate-700/80 bg-slate-900/80 text-slate-300 hover:border-slate-500 hover:text-white'
                      }`}
                    >
                      <span className="font-mono-tech mr-1.5 text-[10px] text-slate-500">
                        {idx + 1}
                      </span>
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <div className="font-mono-tech text-[11px] text-slate-400">
                Citylight 1.20×2.38m · Signboard 3.6×0.9m · Billboard {activeBillboard.width}×5.0m
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <SiteStepper
                label="Bus Stop"
                indexLabel={`${selection.stopIdx + 1}/${BUS_STOPS.length}`}
                value={`${activeStop.id} · ${activeStop.name}`}
                onPrev={() => stepSelection('stopIdx', -1, BUS_STOPS.length)}
                onNext={() => stepSelection('stopIdx', 1, BUS_STOPS.length)}
              />
              <SiteStepper
                label="Metro Wall"
                indexLabel={`${selection.stationIdx + 1}/${METRO_STATIONS.length}`}
                value={`${activeStation.code} · ${activeStation.name}`}
                onPrev={() => stepSelection('stationIdx', -1, METRO_STATIONS.length)}
                onNext={() => stepSelection('stationIdx', 1, METRO_STATIONS.length)}
              />
              <SiteStepper
                label="Poster Pillar"
                indexLabel={`${selection.pillarIdx + 1}/${POSTER_PILLARS.length}`}
                value={activePillar.id}
                onPrev={() => stepSelection('pillarIdx', -1, POSTER_PILLARS.length)}
                onNext={() => stepSelection('pillarIdx', 1, POSTER_PILLARS.length)}
              />
              <SiteStepper
                label="Billboard"
                indexLabel={`${selection.billboardIdx + 1}/${BILLBOARD_SITES.length}`}
                value={`v${activeBillboard.variant} · ${activeBillboard.width}×5.0m`}
                onPrev={() => stepSelection('billboardIdx', -1, BILLBOARD_SITES.length)}
                onNext={() => stepSelection('billboardIdx', 1, BILLBOARD_SITES.length)}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface SiteStepperProps {
  label: string;
  indexLabel: string;
  value: string;
  onPrev: () => void;
  onNext: () => void;
}

function SiteStepper({ label, indexLabel, value, onPrev, onNext }: SiteStepperProps) {
  return (
    <div className="flex items-center justify-between gap-2 border border-slate-800 bg-[#111822] px-2.5 py-1.5">
      <div className="min-w-0">
        <div className="font-mono-tech flex items-center gap-1.5 text-[10px] tracking-wider text-slate-400 uppercase">
          <span>{label}</span>
          <span className="text-amber-400/90">{indexLabel}</span>
        </div>
        <div className="truncate text-xs font-medium text-slate-200" title={value}>
          {value}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={onPrev}
          className="cursor-pointer border border-slate-700/80 bg-slate-900 p-1 text-slate-300 hover:border-slate-500 hover:text-white"
          aria-label={`Previous ${label}`}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onNext}
          className="cursor-pointer border border-slate-700/80 bg-slate-900 p-1 text-slate-300 hover:border-slate-500 hover:text-white"
          aria-label={`Next ${label}`}
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
