import { useState } from 'react';
import { MdPhotoCamera, MdVideocamOff, MdLock, MdUploadFile, MdRefresh, MdFlipCameraAndroid, MdHelpOutline } from 'react-icons/md';

/**
 * Camera unavailable / permission error. Fills the camera stage and centres a
 * compact card, so on a desktop there is no narrow portrait strip with empty
 * space around it. Every message and action depends on the real failure.
 */
export default function CameraError({ error, canSwitch, onRetry, onSwitch, onUpload }) {
  const [help, setHelp] = useState(error.kind === 'permission_denied');
  const Icon = error.kind === 'insecure_context' ? MdLock : error.kind === 'no_camera' ? MdVideocamOff : MdPhotoCamera;

  return (
    <div role="alert" className="absolute inset-0 z-10 flex items-center justify-center overflow-y-auto bg-zinc-950 p-4">
      <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-zinc-900 p-5 text-center shadow-2xl sm:p-8">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10">
          <Icon className="text-3xl text-white/80" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-bold text-white sm:text-xl">{error.title}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-white/80">{error.message}</p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {error.canRetry && (
            <button type="button" onClick={onRetry} className="flex min-h-[44px] items-center gap-1.5 rounded-full bg-white/15 px-5 text-sm font-semibold text-white hover:bg-white/25">
              <MdRefresh aria-hidden="true" /> Try again
            </button>
          )}
          {canSwitch && (
            <button type="button" onClick={onSwitch} className="flex min-h-[44px] items-center gap-1.5 rounded-full bg-white/15 px-5 text-sm font-semibold text-white hover:bg-white/25">
              <MdFlipCameraAndroid aria-hidden="true" /> Switch camera
            </button>
          )}
          <button type="button" onClick={onUpload} className="flex min-h-[44px] items-center gap-1.5 rounded-full bg-emerald-500 px-5 text-sm font-bold text-black hover:bg-emerald-400">
            <MdUploadFile aria-hidden="true" /> Upload a photo
          </button>
        </div>

        {error.help?.length > 0 && (
          <div className="mt-4 text-left">
            <button type="button" onClick={() => setHelp((v) => !v)} aria-expanded={help} className="mx-auto flex items-center gap-1 text-xs font-semibold text-white/70 hover:text-white">
              <MdHelpOutline aria-hidden="true" /> {help ? 'Hide' : 'Show'} what to do
            </button>
            {help && (
              <ol className="mt-2 list-decimal space-y-1 rounded-2xl bg-white/5 p-3 pl-7 text-xs text-white/80">
                {error.help.map((h) => <li key={h}>{h}</li>)}
              </ol>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
