import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Camera, History, Image as ImageIcon, LoaderCircle, X, Zap, ZapOff } from 'lucide-react';
import { attachStreamToVideo, listCameras, requestCardCameraStream } from '../lib/camera-stream';
import { Button, IconButton, MobileHeader, useIsMobile } from './ui';

export type CameraProblem = 'blocked' | 'missing' | 'busy';

type Props = {
  back?: boolean;
  /** Offers a file instead, for when the camera was opened mid-flow. */
  allowFile?: boolean;
  onCapture: (file: File) => void;
  onChooseFile: () => void;
  onProblem: (problem: CameraProblem) => void;
  onClose: () => void;
  onHistory?: () => void;
};

function problemFor(err: unknown): CameraProblem {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'blocked';
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') return 'busy';
  return 'missing';
}

/** Maps the on-screen frame to video pixels (object-cover), with a margin so card edges survive. */
function framedArea(video: HTMLVideoElement, frame: HTMLElement) {
  const v = video.getBoundingClientRect();
  const f = frame.getBoundingClientRect();
  const scale = Math.max(v.width / video.videoWidth, v.height / video.videoHeight);
  const left = (v.width - video.videoWidth * scale) / 2;
  const top = (v.height - video.videoHeight * scale) / 2;
  const pad = 0.06;
  const x = Math.max(0, (f.left - v.left - left - f.width * pad) / scale);
  const y = Math.max(0, (f.top - v.top - top - f.height * pad) / scale);
  return {
    x, y,
    width: Math.min(video.videoWidth - x, (f.width * (1 + pad * 2)) / scale),
    height: Math.min(video.videoHeight - y, (f.height * (1 + pad * 2)) / scale),
  };
}

const corners = [
  'top-0 left-0 rounded-tl-xl border-t-4 border-l-4',
  'top-0 right-0 rounded-tr-xl border-t-4 border-r-4',
  'bottom-0 left-0 rounded-bl-xl border-b-4 border-l-4',
  'right-0 bottom-0 rounded-br-xl border-r-4 border-b-4',
];
const roundButton = 'grid size-12 place-items-center rounded-full text-white focus-visible:outline-white';

export function CardCameraCapture({ back, allowFile, onCapture, onChooseFile, onProblem, onClose, onHistory }: Props) {
  const mobile = useIsMobile();
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const [deviceId, setDeviceId] = useState('');
  const [activeId, setActiveId] = useState('');
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [ready, setReady] = useState(false);
  const [torch, setTorch] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  const problem = useRef(onProblem);
  problem.current = onProblem;

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [mobile]);

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | undefined;
    setReady(false);
    setTorch(null);
    void (async () => {
      try {
        stream = await requestCardCameraStream(deviceId || undefined);
        if (cancelled || !videoRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        await attachStreamToVideo(stream, videoRef.current);
        if (cancelled) return;
        const track = stream.getVideoTracks()[0];
        const caps = track?.getCapabilities?.() as (MediaTrackCapabilities & { torch?: boolean }) | undefined;
        trackRef.current = track ?? null;
        setActiveId(track?.getSettings().deviceId ?? '');
        setTorch(caps?.torch ? false : null);
        setReady(true);
        const found = await listCameras().catch(() => []);
        if (!cancelled) setCameras(found);
      } catch (err) {
        if (!cancelled) problem.current(problemFor(err));
      }
    })();
    return () => {
      cancelled = true;
      trackRef.current = null;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [deviceId, mobile]);

  async function toggleTorch() {
    const next = !torch;
    try {
      await trackRef.current?.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setTorch(next);
    } catch {
      setTorch(null);
    }
  }

  function capture() {
    const video = videoRef.current;
    if (!video?.videoWidth || !frameRef.current) return;
    const area = framedArea(video, frameRef.current);
    const scale = Math.min(2, Math.max(1, 1600 / area.width));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(area.width * scale);
    canvas.height = Math.round(area.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(video, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);
    setFailed(false);
    canvas.toBlob((blob) => {
      if (blob) onCapture(new File([blob], `card-${Date.now()}.jpg`, { type: 'image/jpeg' }));
      else setFailed(true);
    }, 'image/jpeg', 0.95);
  }

  const video = <video ref={videoRef} playsInline muted aria-label="Camera view" className="absolute inset-0 size-full object-cover" />;
  const spinner = !ready && (
    <span role="status" className="absolute inset-0 grid place-items-center text-white">
      <LoaderCircle size={28} className="motion-safe:animate-spin" aria-hidden />
      <span className="sr-only">Starting camera</span>
    </span>
  );
  const error = failed && <p role="alert" className="rounded-lg bg-red-50 px-3 py-1 text-sm text-red-700">Couldn’t take the photo. Try again.</p>;

  if (mobile) {
    return (
      <>
        <MobileHeader close title={back ? 'Scan the back' : 'Scan a card'} onBack={onClose}
          actions={onHistory && <IconButton variant="ghost" aria-label="Recent scans" onClick={onHistory}><History aria-hidden /></IconButton>} />
        <div data-hide-nav
          className="relative -mx-4 -mt-3 -mb-[calc(16px+var(--mobile-nav-height))] flex min-h-[calc(100dvh-56px-env(safe-area-inset-top))] flex-col items-center justify-center gap-7 overflow-hidden bg-ink p-6">
          {video}
          <div aria-hidden className="absolute inset-0 bg-ink/40" />
          <p className="relative text-center text-base text-white">
            {back ? 'Fit the back of the card inside the frame' : 'Fit the business card inside the frame'}
          </p>
          <div ref={frameRef} className="relative aspect-[326/196] w-full max-w-[326px]">
            {corners.map((c) => <span key={c} aria-hidden className={`absolute size-8 border-white ${c}`} />)}
            {spinner}
          </div>
          <div className="relative grid grid-cols-[48px_78px_48px] items-center gap-10">
            <button type="button" aria-label="Choose from gallery" onClick={onChooseFile} className={`${roundButton} bg-white/15`}>
              <ImageIcon size={22} aria-hidden />
            </button>
            <button type="button" aria-label="Take photo" disabled={!ready} onClick={capture}
              className="size-[78px] rounded-full border-[3px] border-white p-1 focus-visible:outline-white disabled:opacity-60">
              <span className="block size-full rounded-full bg-white" />
            </button>
            {torch !== null && (
              <button type="button" aria-label={torch ? 'Turn off flash' : 'Turn on flash'} aria-pressed={torch} onClick={() => void toggleTorch()}
                className={`${roundButton} ${torch ? 'bg-white/35' : 'bg-white/15'}`}>
                {torch ? <ZapOff size={22} aria-hidden /> : <Zap size={22} aria-hidden />}
              </button>
            )}
          </div>
          {error && <div className="relative">{error}</div>}
        </div>
      </>
    );
  }

  return (
    <dialog ref={dialogRef} aria-labelledby="scan-camera-title" aria-describedby="scan-camera-hint"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="m-auto w-[min(680px,calc(100vw-32px))] max-w-none overflow-hidden rounded-xl bg-white p-0 text-ink shadow-(--shadow-menu-and-sheet) backdrop:bg-ink/45">
      <div className="flex items-center gap-3 py-3.5 pr-3 pl-6">
        <div className="min-w-0 flex-1">
          <h2 id="scan-camera-title" className="text-[17px]/[25px] font-semibold">{back ? 'Scan the back side' : 'Scan with camera'}</h2>
          <p id="scan-camera-hint" className="text-[13px]/[19px] text-muted">Hold the card flat and fill the frame</p>
        </div>
        <IconButton variant="ghost" aria-label="Close" onClick={onClose}><X aria-hidden /></IconButton>
      </div>
      <div className="relative grid h-[min(400px,60dvh)] place-items-center overflow-hidden bg-ink">
        {video}
        <div ref={frameRef} className="relative aspect-[480/274] w-[min(480px,80%)] rounded-xl border-[3px] border-white">{spinner}</div>
        {error && <div className="absolute bottom-3">{error}</div>}
      </div>
      <div className="flex items-center gap-3 px-6 py-3.5">
        {cameras.length > 0 && (
          <select aria-label="Camera" className="field max-w-[200px]" value={deviceId || activeId} onChange={(e) => setDeviceId(e.target.value)}>
            {cameras.map((c, i) => <option key={c.deviceId} value={c.deviceId}>{c.label || `Camera ${i + 1}`}</option>)}
          </select>
        )}
        <span className="flex-1" />
        {allowFile && <Button variant="ghost" onClick={onChooseFile}><ImageIcon aria-hidden />Choose photo</Button>}
        <Button className="md:min-h-10!" disabled={!ready} onClick={capture}><Camera aria-hidden />Take photo</Button>
      </div>
    </dialog>
  );
}
