import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bluetooth,
  BluetoothConnected,
  BluetoothSearching,
  Check,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  ShieldCheck,
  Volume2,
  X,
} from 'lucide-react';

interface PairedSpeaker {
  id: string;
  name: string;
  address: string;
  profile: string;
  battery: number;
}

interface NearbySpeaker {
  id: string;
  name: string;
  address: string;
  rssi: number;
  battery: number;
}

const INITIAL_PAIRED_SPEAKERS: PairedSpeaker[] = [
  {
    id: 'jbl-flip-6',
    name: 'JBL Flip 6',
    address: 'AC:BF:71:4D:82:10',
    profile: 'HFP / SCO · Aktif',
    battery: 84,
  },
  {
    id: 'sony-xb23',
    name: 'Sony SRS-XB23',
    address: '4C:21:D0:19:A4:5E',
    profile: 'HFP / SCO · Siap',
    battery: 68,
  },
  {
    id: 'soundcore-2',
    name: 'Anker Soundcore 2',
    address: 'E8:07:BF:3C:11:9A',
    profile: 'HFP / SCO · Siap',
    battery: 92,
  },
];

const DISCOVERABLE_NEARBY_SPEAKERS: NearbySpeaker[] = [
  {
    id: 'marshall-emberton-2',
    name: 'Marshall Emberton II',
    address: '74:5C:4B:88:12:F3',
    rssi: -46,
    battery: 90,
  },
  {
    id: 'bose-soundlink-flex',
    name: 'Bose SoundLink Flex',
    address: '2C:41:A1:6E:09:B4',
    rssi: -61,
    battery: 76,
  },
  {
    id: 'xiaomi-sound-pocket',
    name: 'Xiaomi Sound Pocket',
    address: '98:FD:B4:31:77:0C',
    rssi: -74,
    battery: 63,
  },
];

const REQUIRED_PERMISSIONS = [
  {
    name: 'BLUETOOTH_CONNECT',
    desc: 'Terhubung ke speaker Bluetooth yang sudah di-pair',
  },
  {
    name: 'BLUETOOTH_SCAN',
    desc: 'Memindai perangkat Bluetooth aktif di sekitar',
  },
  {
    name: 'RECORD_AUDIO',
    desc: 'Menangkap suara mikrofon lewat AudioRecord',
  },
  {
    name: 'MODIFY_AUDIO_SETTINGS',
    desc: 'Mengatur MODE_IN_COMMUNICATION & startBluetoothSco()',
  },
];

export const AndroidPhonePreview: React.FC = () => {
  const [permissionsGranted, setPermissionsGranted] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [showDevicePicker, setShowDevicePicker] = useState(false);
  const [pairedSpeakers, setPairedSpeakers] = useState<PairedSpeaker[]>(INITIAL_PAIRED_SPEAKERS);
  const [nearbySpeakers, setNearbySpeakers] = useState<NearbySpeaker[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [pairingId, setPairingId] = useState<string | null>(null);
  const [connectedSpeaker, setConnectedSpeaker] = useState<PairedSpeaker | null>(null);
  const [isTalking, setIsTalking] = useState(false);
  const [volume, setVolume] = useState(85);
  const [micLevel, setMicLevel] = useState(0);
  const [statusNotice, setStatusNotice] = useState<string>(
    'Belum terhubung ke speaker Bluetooth'
  );

  // Real browser Web Audio state
  const [useRealBrowserMic, setUseRealBrowserMic] = useState(false);
  const [monitorOutput, setMonitorOutput] = useState(false);
  const [browserMicError, setBrowserMicError] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const scanTimersRef = useRef<number[]>([]);
  const isTalkingRef = useRef(false);

  const stopAudioEngine = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    gainNodeRef.current = null;
    analyserRef.current = null;
    setMicLevel(0);
  }, []);

  const clearScanTimers = useCallback(() => {
    scanTimersRef.current.forEach((id) => window.clearTimeout(id));
    scanTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearScanTimers();
      stopAudioEngine();
    };
  }, [clearScanTimers, stopAudioEngine]);

  useEffect(() => {
    if (gainNodeRef.current && audioCtxRef.current) {
      const normalized = volume / 100;
      gainNodeRef.current.gain.setTargetAtTime(
        monitorOutput ? normalized : 0,
        audioCtxRef.current.currentTime,
        0.02
      );
    }
  }, [volume, monitorOutput]);

  const startTalking = useCallback(async () => {
    if (!permissionsGranted) {
      setShowPermissionModal(true);
      setStatusNotice('Berikan 4 izin aplikasi terlebih dahulu');
      return;
    }
    if (!connectedSpeaker) {
      setStatusNotice('Tekan CONNECT BLUETOOTH terlebih dahulu');
      return;
    }
    if (isTalkingRef.current) return;

    isTalkingRef.current = true;
    setIsTalking(true);
    setBrowserMicError(null);
    setStatusNotice(`SCO aktif · Mengirim mic ke ${connectedSpeaker.name}`);

    if (useRealBrowserMic && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: false,
          },
        });

        if (!isTalkingRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const AudioContextClass =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioContextClass();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        const gainNode = ctx.createGain();
        gainNode.gain.value = monitorOutput ? volume / 100 : 0;

        source.connect(analyser);
        analyser.connect(gainNode);
        gainNode.connect(ctx.destination);

        audioCtxRef.current = ctx;
        streamRef.current = stream;
        analyserRef.current = analyser;
        gainNodeRef.current = gainNode;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const updateMeter = () => {
          if (!isTalkingRef.current || !analyserRef.current) return;
          analyserRef.current.getByteTimeDomainData(dataArray);
          let peak = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const amp = Math.abs(dataArray[i] - 128) / 128;
            if (amp > peak) peak = amp;
          }
          setMicLevel(Math.min(100, Math.round(peak * 140 * (volume / 100))));
          rafRef.current = requestAnimationFrame(updateMeter);
        };
        rafRef.current = requestAnimationFrame(updateMeter);
        return;
      } catch {
        setBrowserMicError('Izin mic browser ditolak — menggunakan simulasi level suara.');
      }
    }

    // Smooth responsive voice-level cadence when testing without browser hardware mic
    const startTime = performance.now();
    const tickSim = (now: number) => {
      if (!isTalkingRef.current) return;
      const elapsed = (now - startTime) / 1000;
      const wave =
        0.48 +
        0.24 * Math.sin(elapsed * 7.5) +
        0.16 * Math.cos(elapsed * 13.2) +
        0.12 * Math.sin(elapsed * 3.1);
      setMicLevel(Math.min(100, Math.max(8, Math.round(wave * volume))));
      rafRef.current = requestAnimationFrame(tickSim);
    };
    rafRef.current = requestAnimationFrame(tickSim);
  }, [permissionsGranted, connectedSpeaker, useRealBrowserMic, monitorOutput, volume]);

  const stopTalking = useCallback(() => {
    if (!isTalkingRef.current) return;
    isTalkingRef.current = false;
    setIsTalking(false);
    stopAudioEngine();
    if (connectedSpeaker) {
      setStatusNotice(`CONNECTED ke ${connectedSpeaker.name}`);
    }
  }, [connectedSpeaker, stopAudioEngine]);

  const stopNearbyScan = useCallback(() => {
    clearScanTimers();
    setIsScanning(false);
  }, [clearScanTimers]);

  const startNearbyScan = useCallback(() => {
    if (!permissionsGranted) {
      setShowPermissionModal(true);
      return;
    }
    clearScanTimers();
    setShowDevicePicker(true);
    setNearbySpeakers([]);
    setIsScanning(true);
    setStatusNotice('Memindai Bluetooth terdekat...');

    DISCOVERABLE_NEARBY_SPEAKERS.forEach((device, idx) => {
      const timerId = window.setTimeout(() => {
        setNearbySpeakers((prev) =>
          prev.some((p) => p.id === device.id) ? prev : [...prev, device]
        );
        if (idx === DISCOVERABLE_NEARBY_SPEAKERS.length - 1) {
          setIsScanning(false);
          setStatusNotice(
            `Scan selesai (${DISCOVERABLE_NEARBY_SPEAKERS.length} perangkat ditemukan)`
          );
        }
      }, 450 * (idx + 1));
      scanTimersRef.current.push(timerId);
    });
  }, [permissionsGranted, clearScanTimers]);

  const handleConnectClick = () => {
    if (!permissionsGranted) {
      setShowPermissionModal(true);
      return;
    }
    setShowDevicePicker(true);
  };

  const handleSelectSpeaker = (speaker: PairedSpeaker) => {
    stopNearbyScan();
    setConnectedSpeaker(speaker);
    setShowDevicePicker(false);
    setStatusNotice(`CONNECTED ke ${speaker.name}`);
  };

  const handlePairAndConnect = (nearby: NearbySpeaker) => {
    stopNearbyScan();
    setPairingId(nearby.id);
    setStatusNotice(`Menyandingkan dengan ${nearby.name}...`);

    const timerId = window.setTimeout(() => {
      const newPaired: PairedSpeaker = {
        id: nearby.id,
        name: nearby.name,
        address: nearby.address,
        profile: 'HFP / SCO · Aktif',
        battery: nearby.battery,
      };
      setPairedSpeakers((prev) =>
        prev.some((item) => item.id === newPaired.id) ? prev : [newPaired, ...prev]
      );
      setConnectedSpeaker(newPaired);
      setPairingId(null);
      setShowDevicePicker(false);
      setStatusNotice(`CONNECTED ke ${newPaired.name}`);
    }, 550);
    scanTimersRef.current.push(timerId);
  };

  const handleDisconnect = () => {
    stopTalking();
    setConnectedSpeaker(null);
    setStatusNotice('Koneksi speaker diputus');
  };

  const handleGrantPermissions = () => {
    setPermissionsGranted(true);
    setShowPermissionModal(false);
    setStatusNotice('Semua izin aktif · Siap hubungkan speaker');
  };

  const handleResetPermissions = () => {
    stopNearbyScan();
    stopTalking();
    setConnectedSpeaker(null);
    setPermissionsGranted(false);
    setShowPermissionModal(true);
    setStatusNotice('Menunggu persetujuan izin Android');
  };

  return (
    <div className="flex flex-col items-center">
      {/* Android Device Shell */}
      <div className="relative w-full max-w-[376px] rounded-[42px] bg-[#161922] p-3 border border-zinc-800 shadow-2xl shadow-black/70">
        {/* Screen */}
        <div className="relative flex flex-col justify-between min-h-[690px] rounded-[32px] bg-[#0D0F14] px-5 py-6 overflow-hidden border border-zinc-800/80 select-none">
          {/* Android Status Bar */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 mb-5 px-1">
              <span>19:20</span>
              <div className="w-16 h-4 rounded-full bg-black/80 border border-zinc-800" aria-hidden="true" />
              <div className="flex items-center gap-2">
                {isTalking && (
                  <Mic className="w-3.5 h-3.5 text-red-400" aria-label="Mic aktif" />
                )}
                {connectedSpeaker && (
                  <BluetoothConnected
                    className="w-3.5 h-3.5 text-emerald-400"
                    aria-label="Bluetooth terhubung"
                  />
                )}
                <span>98%</span>
              </div>
            </div>

            {/* App Title */}
            <h2 className="text-center text-lg font-bold tracking-tight text-zinc-100 mb-4">
              Mic ke Speaker Bluetooth
            </h2>

            {/* Connection Status Card */}
            <div
              className={`rounded-2xl p-4 bg-[#161A22] border transition-colors duration-150 ${
                connectedSpeaker ? 'border-emerald-500/70' : 'border-zinc-800'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {connectedSpeaker ? (
                    <BluetoothConnected className="w-6 h-6 text-emerald-400 shrink-0" />
                  ) : (
                    <Bluetooth className="w-6 h-6 text-zinc-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-extrabold tracking-wide ${
                        connectedSpeaker ? 'text-emerald-400' : 'text-zinc-400'
                      }`}
                    >
                      {connectedSpeaker ? 'CONNECTED' : 'DISCONNECTED'}
                    </div>
                    <div className="text-xs text-zinc-400 truncate mt-0.5">
                      {connectedSpeaker ? connectedSpeaker.name : statusNotice}
                    </div>
                  </div>
                </div>

                {connectedSpeaker && (
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    className="px-2.5 py-1.5 text-xs font-semibold text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Putus
                  </button>
                )}
              </div>
            </div>

            {/* Big CONNECT BLUETOOTH Button */}
            <button
              type="button"
              onClick={handleConnectClick}
              className="mt-3 w-full min-h-[50px] rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.98] text-white font-bold text-sm tracking-wide flex items-center justify-center gap-2.5 transition-all duration-150 shadow-lg shadow-blue-950/40 cursor-pointer"
            >
              <Bluetooth className="w-5 h-5" />
              <span className="whitespace-nowrap">
                {permissionsGranted ? 'CONNECT BLUETOOTH' : 'IZINKAN PERMISSION'}
              </span>
            </button>

            {/* SCAN BLUETOOTH TERDEKAT Button */}
            <button
              type="button"
              onClick={startNearbyScan}
              className="mt-2.5 w-full min-h-[42px] rounded-xl bg-[#161A22] hover:bg-[#1E2430] border border-zinc-700/90 active:scale-[0.98] text-zinc-100 font-bold text-xs tracking-wide flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer"
            >
              <BluetoothSearching className="w-4 h-4 text-blue-400" />
              <span className="whitespace-nowrap">SCAN BLUETOOTH TERDEKAT</span>
            </button>
          </div>

          {/* Center: Blinking Red Mic Indicator + Big TAHAN UNTUK BICARA Button */}
          <div className="flex flex-col items-center my-5">
            {/* Mic Indicator */}
            <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#161A22] border border-zinc-800/90 mb-5">
              <span
                className={`w-3.5 h-3.5 rounded-full transition-colors ${
                  isTalking
                    ? 'bg-[#EF4444] animate-mic-blink shadow-[0_0_12px_rgba(239,68,68,0.8)]'
                    : 'bg-zinc-600'
                }`}
                aria-hidden="true"
              />
              <span
                className={`text-xs font-bold tracking-wide ${
                  isTalking ? 'text-red-400' : 'text-zinc-400'
                }`}
              >
                {isTalking ? 'MIC HIDUP · SCO AKTIF' : 'MIC MATI'}
              </span>
            </div>

            {/* Big Push-to-Talk Button */}
            <button
              type="button"
              onMouseDown={() => void startTalking()}
              onMouseUp={stopTalking}
              onMouseLeave={stopTalking}
              onTouchStart={(e) => {
                e.preventDefault();
                void startTalking();
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                stopTalking();
              }}
              onKeyDown={(e) => {
                if (e.code === 'Space' || e.code === 'Enter') {
                  e.preventDefault();
                  void startTalking();
                }
              }}
              onKeyUp={(e) => {
                if (e.code === 'Space' || e.code === 'Enter') {
                  e.preventDefault();
                  stopTalking();
                }
              }}
              aria-pressed={isTalking}
              className={`w-[208px] h-[208px] rounded-full flex flex-col items-center justify-center p-4 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400/60 ${
                !connectedSpeaker
                  ? 'bg-[#1F2530] border-[3px] border-zinc-700 text-zinc-300'
                  : isTalking
                  ? 'bg-[#DC2626] border-[6px] border-red-300 text-white scale-[0.96] shadow-[0_0_40px_rgba(220,38,38,0.45)]'
                  : 'bg-[#1D4ED8] hover:bg-[#2563EB] border-[3px] border-blue-400 text-white shadow-[0_0_30px_rgba(37,99,235,0.3)]'
              }`}
            >
              {isTalking ? (
                <Mic className="w-12 h-12 mb-2.5" />
              ) : (
                <MicOff className="w-12 h-12 mb-2.5 opacity-90" />
              )}
              <span className="text-base font-extrabold leading-tight tracking-wide text-center">
                TAHAN UNTUK
                <br />
                BICARA
              </span>
              <span className="mt-2 text-[11px] font-mono tabular-nums opacity-85">
                {isTalking ? `Level ${micLevel}%` : 'Tekan & tahan'}
              </span>
            </button>

            {/* Audio VU Bar */}
            <div className="w-44 h-1.5 bg-zinc-800 rounded-full overflow-hidden mt-4">
              <div
                className={`h-full transition-[width] duration-75 ${
                  isTalking ? 'bg-red-500' : 'bg-zinc-700'
                }`}
                style={{ width: `${isTalking ? micLevel : 0}%` }}
              />
            </div>
          </div>

          {/* Bottom: Volume Slider Card */}
          <div className="rounded-2xl bg-[#161A22] border border-zinc-800 p-4">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
                <Volume2 className="w-4 h-4 text-blue-400" />
                <span>Volume Output</span>
              </div>
              <span className="text-sm font-bold font-mono tabular-nums text-blue-400">
                {volume}%
              </span>
            </div>

            <input
              type="range"
              min={0}
              max={100}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Volume Output"
              className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-zinc-800 accent-blue-500"
            />
          </div>

          {/* Modal: Android Runtime Permissions */}
          {showPermissionModal && (
            <div className="absolute inset-0 z-20 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
              <div className="w-full rounded-2xl bg-[#161A22] border border-zinc-700 p-5 shadow-2xl">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="w-5 h-5 text-blue-400 shrink-0" />
                    <h3 className="text-sm font-bold text-zinc-100">
                      Izin Aplikasi Diperlukan
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPermissionModal(false)}
                    className="p-1 text-zinc-400 hover:text-zinc-200 rounded-lg"
                    aria-label="Tutup dialog izin"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2.5 mb-4">
                  {REQUIRED_PERMISSIONS.map((perm) => (
                    <div
                      key={perm.name}
                      className="rounded-xl bg-[#0D0F14] border border-zinc-800 px-3 py-2"
                    >
                      <div className="text-[11px] font-mono font-semibold text-blue-400">
                        {perm.name}
                      </div>
                      <div className="text-xs text-zinc-400 mt-0.5">{perm.desc}</div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleGrantPermissions}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold transition-colors cursor-pointer"
                >
                  Izinkan Semua
                </button>
              </div>
            </div>
          )}

          {/* Modal: Paired & Nearby Bluetooth Scan */}
          {showDevicePicker && (
            <div className="absolute inset-0 z-20 bg-black/80 backdrop-blur-xs flex items-end justify-center p-3.5">
              <div className="w-full max-h-[82%] flex flex-col rounded-2xl bg-[#161A22] border border-zinc-700 p-4 shadow-2xl">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-sm font-bold text-zinc-100">Speaker Bluetooth</h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={isScanning ? stopNearbyScan : startNearbyScan}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 text-blue-400 text-xs font-bold transition-colors cursor-pointer"
                    >
                      {isScanning ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Hentikan</span>
                        </>
                      ) : (
                        <>
                          <BluetoothSearching className="w-3.5 h-3.5" />
                          <span>Scan Ulang</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopNearbyScan();
                        setShowDevicePicker(false);
                      }}
                      className="p-1 text-zinc-400 hover:text-zinc-200 rounded-lg cursor-pointer"
                      aria-label="Tutup daftar speaker"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="overflow-y-auto space-y-3 pr-0.5">
                  <div>
                    <div className="text-[11px] font-bold text-zinc-400 mb-1.5">
                      Sudah Di-pair
                    </div>
                    <div className="space-y-1.5">
                      {pairedSpeakers.map((speaker) => {
                        const isSelected = connectedSpeaker?.id === speaker.id;
                        return (
                          <button
                            key={speaker.id}
                            type="button"
                            onClick={() => handleSelectSpeaker(speaker)}
                            className={`w-full text-left rounded-xl p-2.5 border transition-colors flex items-center justify-between cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-500/10 border-emerald-500/60'
                                : 'bg-[#0D0F14] border-zinc-800 hover:border-zinc-600'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-zinc-100 truncate">
                                {speaker.name}
                              </div>
                              <div className="text-[11px] font-mono text-zinc-400 mt-0.5">
                                {speaker.address} · Baterai {speaker.battery}%
                              </div>
                            </div>
                            {isSelected && (
                              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-t border-zinc-800 pt-2.5">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-bold text-blue-400">
                        {isScanning
                          ? 'Memindai Perangkat Terdekat...'
                          : `Perangkat Terdekat (${nearbySpeakers.length})`}
                      </span>
                      {isScanning && (
                        <Loader2 className="w-3.5 h-3.5 text-blue-400 animate-spin" />
                      )}
                    </div>

                    {nearbySpeakers.length === 0 ? (
                      <div className="rounded-xl bg-[#0D0F14] border border-zinc-800/80 p-3 text-xs text-zinc-400">
                        {isScanning
                          ? 'Mencari speaker Bluetooth aktif di sekitar...'
                          : 'Tekan Scan Ulang untuk mencari Bluetooth terdekat.'}
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {nearbySpeakers.map((nearby) => {
                          const isPairingThis = pairingId === nearby.id;
                          return (
                            <button
                              key={nearby.id}
                              type="button"
                              disabled={isPairingThis}
                              onClick={() => handlePairAndConnect(nearby)}
                              className="w-full text-left rounded-xl p-2.5 bg-[#0D0F14] border border-zinc-800 hover:border-blue-500/60 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-zinc-100 truncate">
                                  {nearby.name}
                                </div>
                                <div className="text-[11px] font-mono text-zinc-400 mt-0.5 tabular-nums">
                                  {nearby.address} · {nearby.rssi} dBm
                                </div>
                              </div>
                              <span className="text-[11px] font-bold text-blue-400 whitespace-nowrap shrink-0">
                                {isPairingThis ? 'Pairing...' : 'Pair'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Controls below phone frame */}
      <div className="w-full max-w-[376px] mt-4 space-y-3">
        <div className="rounded-xl bg-[#13161E] border border-zinc-800/90 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={useRealBrowserMic}
                onChange={(e) => setUseRealBrowserMic(e.target.checked)}
                className="w-4 h-4 rounded accent-blue-500"
              />
              <span>Gunakan mikrofon asli browser saat ditahan</span>
            </label>
            <button
              type="button"
              onClick={handleResetPermissions}
              className="flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Ulangi dialog izin Android"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Izin</span>
            </button>
          </div>

          {useRealBrowserMic && (
            <label className="flex items-center gap-2.5 text-xs text-zinc-400 cursor-pointer pt-1 border-t border-zinc-800/70">
              <input
                type="checkbox"
                checked={monitorOutput}
                onChange={(e) => setMonitorOutput(e.target.checked)}
                className="w-4 h-4 rounded accent-blue-500"
              />
              <span>Putar output suara ke speaker browser (pakai headset agar tidak feedback)</span>
            </label>
          )}

          {browserMicError && (
            <p className="text-xs text-amber-400">{browserMicError}</p>
          )}
        </div>

        {/* Live Android Audio Routing State */}
        <div className="rounded-xl bg-[#13161E] border border-zinc-800/90 p-3.5 text-xs">
          <div className="font-semibold text-zinc-300 mb-2">
            Status Pipeline Audio Android
          </div>
          <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 font-mono text-[11px]">
            <span className="text-zinc-400">BluetoothAdapter</span>
            <span className={isScanning ? 'text-blue-400 text-right' : 'text-zinc-300 text-right'}>
              {isScanning ? 'startDiscovery()' : 'IDLE'}
            </span>
            <span className="text-zinc-400">AudioManager.mode</span>
            <span className={isTalking ? 'text-emerald-400 text-right' : 'text-zinc-300 text-right'}>
              {isTalking ? 'MODE_IN_COMMUNICATION' : 'MODE_NORMAL'}
            </span>
            <span className="text-zinc-400">Bluetooth SCO</span>
            <span className={isTalking ? 'text-emerald-400 text-right' : 'text-zinc-300 text-right'}>
              {isTalking ? 'startBluetoothSco()' : 'stopBluetoothSco()'}
            </span>
            <span className="text-zinc-400">AudioRecord</span>
            <span className={isTalking ? 'text-red-400 text-right' : 'text-zinc-300 text-right'}>
              {isTalking ? 'RECORDING (16kHz)' : 'IDLE'}
            </span>
            <span className="text-zinc-400">AudioTrack</span>
            <span className={isTalking ? 'text-blue-400 text-right' : 'text-zinc-300 text-right'}>
              {isTalking ? `STREAM (${volume}%)` : 'STOPPED'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
