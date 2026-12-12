import { MdEco, MdVerifiedUser, MdLibraryAdd, MdClose, MdArrowForward, MdCheckCircle } from 'react-icons/md';
import { IoLeaf } from 'react-icons/io5';
import {getStatusConfig} from '../utils/getStatusConfig'
// Dynamic badge coloring based on health status string —
// mirrors the design language used in getHealthConfig() elsewhere in the app.

// Pop-up shown right after a scan.
// children     = "Problems & tips" for this plant, shown under the health
//                status (the tips appear as soon as the plant is scanned)
// savedText    = message after "Save to My Garden" worked. The pop-up stays
//                open so the user can keep reading the tips and set a reminder.
// saveError    = message when saving failed
// onOpenGarden = button to open My Collection after saving
export default function ScanSuccessModal({
  isOpen, onClose, onSave, onViewDetails, plantData, saving, analysisLoading,
  children, savedText, saveError, onOpenGarden,
}) {
  if (!isOpen) return null;

  const hasTips = Boolean(children);

  const plantInfo = {
    name: plantData?.commonName || 'Unknown Plant',
    scientificName: plantData?.scientificName || '',
    imageSrc: plantData?.imageSrc || '',
    confidence: Math.min(100, Math.max(0, plantData?.confidence || 0)),
    healthStatus: plantData?.healthStatus || 'Unknown',
    anomalies: plantData?.anomalies || 'None',
  };

  const statusCfg = getStatusConfig(plantInfo.healthStatus);

  // Smaller ring when the tips are shown, so the tips are reached sooner.
  const size   = hasTips ? 128 : 176;
  const radius = hasTips ? 54 : 76;
  const stroke = hasTips ? 9 : 10;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (plantInfo.confidence / 100) * circumference;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 antialiased"

    >
      <div className="absolute inset-0" onClick={onClose} />

      <div
        className={`relative w-full ${hasTips ? 'max-w-2xl' : 'max-w-md'} max-h-[92dvh] overflow-y-auto bg-white dark:bg-zinc-900 rounded-3xl px-6 pt-6 md:px-7 md:pt-7 border border-[#c8c5ca]/40 dark:border-zinc-700/50 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.15)] z-10 animate-in fade-in zoom-in-95 duration-200`}
        style={{ overscrollBehavior: 'contain' }}
      >

        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:text-black hover:bg-zinc-100 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors"
          aria-label="Close"
        >
          <MdClose className="text-lg" />
        </button>

        {/* Plant header */}
        <section className="flex flex-col items-center text-center gap-3 mb-5 mt-2">
          <div className={`${hasTips ? 'w-16 h-16' : 'w-20 h-20'} flex-shrink-0 rounded-2xl overflow-hidden border border-[#c8c5ca]/40 bg-zinc-100`}>
            {plantInfo.imageSrc ? (
              <img className="w-full h-full object-cover" src={plantInfo.imageSrc} alt={plantInfo.name} />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <IoLeaf className="text-3xl text-zinc-300" />
              </div>
            )}
          </div>

          <div className="flex flex-col items-center">
            <p className="text-[10px] font-bold text-[#1b6b51] uppercase tracking-widest mb-1">Identified</p>
            <h2
              className="text-xl font-extrabold text-black dark:text-white leading-tight"

            >
              {plantInfo.name}
            </h2>
            {plantInfo.scientificName && (
              <p className="text-sm italic text-[#47464a] dark:text-zinc-400 mt-0.5">{plantInfo.scientificName}</p>
            )}
          </div>
        </section>

        {/* Confidence ring */}
        <section className="flex flex-col items-center justify-center mb-6">
          <div className="relative flex items-center justify-center">
            <svg className="-rotate-90" width={size} height={size}>
              <defs>
                <linearGradient id="confidenceGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#1b6b51" />
                  <stop offset="100%" stopColor="#2dd4a7" />
                </linearGradient>
              </defs>
              <circle
                className="text-zinc-100 dark:text-zinc-800"
                cx={center}
                cy={center}
                fill="transparent"
                r={radius}
                stroke="currentColor"
                strokeWidth={stroke}
              />
              <circle
                cx={center}
                cy={center}
                fill="transparent"
                r={radius}
                stroke="url(#confidenceGradient)"
                strokeLinecap="round"
                strokeWidth={stroke}
                style={{ strokeDasharray: circumference, strokeDashoffset, transition: 'stroke-dashoffset 1.2s ease-out' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className={`${hasTips ? 'text-xl' : 'text-2xl'} font-extrabold text-[#1b6b51]`}>{plantInfo.confidence}%</span>
              <span className="text-[10px] text-[#47464a] uppercase tracking-widest font-bold mt-0.5">Confidence</span>
            </div>
          </div>
        </section>

        {/* Health metrics */}
        <section className={`grid gap-2.5 mb-6 ${hasTips ? 'sm:grid-cols-2' : ''}`}>
          <div className={`flex items-center p-3 rounded-2xl border border-transparent ${statusCfg.bg}`}>
            <div className={`w-9 h-9 rounded-xl ${statusCfg.iconBg} flex items-center justify-center mr-3 flex-shrink-0`}>
              <MdEco className={`text-lg ${statusCfg.iconColor}`} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-[#47464a] uppercase tracking-wide">Health Status</p>
              <p className={`text-sm font-bold ${statusCfg.text} truncate`}>{plantInfo.healthStatus}</p>
            </div>
          </div>

          <div className="flex items-center p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-transparent">
            <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-700 flex items-center justify-center mr-3 flex-shrink-0">
              <MdVerifiedUser className="text-lg text-zinc-500 dark:text-zinc-300" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-[#47464a] uppercase tracking-wide">Detected Anomalies</p>
              <p className={`text-sm font-bold text-black dark:text-white ${hasTips ? 'line-clamp-2' : 'truncate'}`}>{plantInfo.anomalies}</p>
            </div>
          </div>
        </section>

        {/* Problems & tips for this plant */}
        {hasTips && (
          <section className="mb-4 border-t border-[#c8c5ca]/40 pt-5">
            {children}
          </section>
        )}

        {/* Actions — stay visible at the bottom while scrolling the tips */}
        <footer className={`space-y-2.5 pb-6 md:pb-7 ${hasTips ? 'sticky bottom-0 -mx-6 md:-mx-7 px-6 md:px-7 pt-3 bg-white dark:bg-zinc-900 border-t border-[#c8c5ca]/40' : ''}`}>
          {saveError && (
            <p className="rounded-xl bg-red-50 border border-red-100 px-3 py-2 text-xs font-medium text-red-600">{saveError}</p>
          )}

          {savedText ? (
            <>
              <p className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-100 px-3 py-2.5 text-sm font-semibold text-emerald-800">
                <MdCheckCircle className="text-lg flex-shrink-0" />
                <span>{savedText}</span>
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {onOpenGarden && (
                  <button
                    onClick={onOpenGarden}
                    className="w-full bg-black text-white font-bold text-sm py-3 rounded-2xl flex items-center justify-center gap-2 hover:opacity-90 active:scale-95 transition-all"
                  >
                    <span className="truncate">Open My Collection</span>
                  </button>
                )}
                <button
                  onClick={onClose}
                  className={`w-full border border-[#c8c5ca] text-black dark:text-white font-bold text-sm py-3 rounded-2xl hover:bg-zinc-50 dark:hover:bg-zinc-800 active:scale-95 transition-all ${onOpenGarden ? '' : 'col-span-2'}`}
                >
                  Done
                </button>
              </div>
            </>
          ) : (
            <div className={hasTips ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : 'space-y-2.5'}>
              {onViewDetails && (
                <button
                  onClick={onViewDetails}
                  className="w-full border border-[#1b6b51]/30 dark:border-[#a6f2d1]/30 bg-transparent text-[#1b6b51] dark:text-[#a6f2d1] font-bold text-sm py-3.5 rounded-2xl flex items-center justify-center gap-2 hover:bg-[#a6f2d1]/15 active:scale-95 transition-all duration-200"
                >
                  <span className="truncate">View more details</span>
                  <MdArrowForward className="text-lg" />
                </button>
              )}

              <button
                onClick={onSave}
                disabled={analysisLoading || saving}
                className="w-full bg-black text-white font-bold text-sm py-3.5 rounded-2xl flex items-center justify-center gap-2 hover:opacity-90 active:scale-95 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"

              >
                <MdLibraryAdd className="text-lg" />
                <span className="truncate">
                  {analysisLoading ? 'Analyzing plant…' : saving ? 'Saving…' : 'Save to My Garden'}
                </span>
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}
