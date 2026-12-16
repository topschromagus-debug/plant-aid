import { useState, useEffect, useRef } from 'react';
import {
  MdCheckCircle,
  MdNotificationsActive,
  MdDelete,
} from 'react-icons/md';

import { completeReminder, deleteReminder, formatDate, formatTime, reminderTypeMeta, sunlightLabel } from '../services/PlantDetailService';
import { createCareSchedule } from '../../../service/careSchedule';
import { completeCareGuide } from '../../../service/careGuideAI';
import { needsCareGuide } from '../../../service/careLogic';
import AskPlantAid from './AskPlantAid';

// Care Plan = the care guide (WHAT to do) + the schedule the system
// builds from it (WHEN to do it). Objectives 1.2 + 1.4 in one place.
function CarePlanCard({ masterPlant, plantName, hasAutoTasks, onGenerate, generating, loadingGuide, guideFailed, onRetryGuide }) {
  const water = Number(masterPlant?.wateringFrequency) || null;
  const feed  = Number(masterPlant?.fertilizerFrequency) || null;
  const hasPests = Array.isArray(masterPlant?.pests) && masterPlant.pests.length > 0;
  const rows = [
    { label: 'Sunlight',  guide: masterPlant?.sunlight ? sunlightLabel(masterPlant.sunlight) : '—', schedule: 'Keep it in this light' },
    { label: 'Watering',  guide: water ? `Every ${water} day${water === 1 ? '' : 's'}` : '—', schedule: water ? 'Done for you, repeats' : 'Not in guide' },
    { label: 'Fertilize', guide: feed ? `Every ${feed} day${feed === 1 ? '' : 's'}` : '—',   schedule: feed ? 'Done for you, repeats' : 'Not in guide' },
    { label: 'Pest check', guide: hasPests ? 'Every 14 days' : '—', schedule: hasPests ? 'Done for you, repeats' : 'Not in guide' },
  ];
  return (
    <div className="bg-[#1a1b22] text-[#fbf8ff] rounded-md p-5 space-y-4">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#237157]">Care Plan</p>
        <p className="text-sm font-semibold tracking-tight">
          {plantName}: what it needs and when
        </p>
        <p className="text-xs text-[#fbf8ff]/60 mt-1 leading-relaxed">
          The care guide tells you <em>what</em> your plant needs. PlantAid makes the tasks that tell you <em>when</em>.
          You don't need to add them yourself. If it will rain, watering moves to the next day. When you finish a task, the next one is added for you.
        </p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {rows.map((r) => (
          <div key={r.label} className="rounded-sm bg-white/5 border border-white/10 p-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#fbf8ff]/50">{r.label}</p>
            <p className="text-sm font-bold mt-0.5">{r.guide}</p>
            <p className="text-[10px] text-[#fbf8ff]/50 mt-0.5">{r.schedule}</p>
          </div>
        ))}
      </div>
      {loadingGuide && (
        <p className="text-xs text-[#fbf8ff]/70 flex items-center gap-2">
          <span className="w-3.5 h-3.5 border-2 border-white/70 border-t-transparent rounded-full animate-spin" />
          No care guide yet. PlantAid is asking the AI for one…
        </p>
      )}
      {guideFailed && !loadingGuide && (
        <button
          onClick={onRetryGuide}
          className="w-full py-2.5 rounded-sm bg-white/10 text-white text-xs font-bold uppercase tracking-widest hover:bg-white/20 transition-colors"
        >
          The AI is busy. Tap to try again
        </button>
      )}
      {!hasAutoTasks && (water || feed) && (
        <button
          onClick={onGenerate}
          disabled={generating}
          className="w-full py-2.5 rounded-sm bg-[#1b6b51] text-white text-xs font-bold uppercase tracking-widest hover:bg-[#237157] disabled:opacity-50 transition-colors"
        >
          {generating ? 'Creating schedule…' : 'Make my care tasks'}
        </button>
      )}
    </div>
  );
}

export default function CareRemindersView({ reminders, userId, userPlantId, onRefresh, masterPlant, plantName, archived = false }) {
  const [generating, setGenerating] = useState(false);
  const hasAutoTasks = reminders.some((r) => r.auto);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await createCareSchedule({
        userId,
        userPlantId,
        plantName:           plantName || masterPlant?.name,
        wateringFrequency:   masterPlant?.wateringFrequency,
        fertilizerFrequency: masterPlant?.fertilizerFrequency,
        pests:               masterPlant?.pests,
      });
      onRefresh();
    } finally {
      setGenerating(false);
    }
  };

  // No care guide on this plant (e.g. saved while the AI was busy):
  // get one automatically, then build the schedule from it.
  const [loadingGuide, setLoadingGuide] = useState(false);
  const [guideFailed,  setGuideFailed]  = useState(false);
  const triedRef = useRef(false);

  const fillGuide = async () => {
    if (!masterPlant?.id) return;
    setLoadingGuide(true);
    setGuideFailed(false);
    try {
      const filled = await completeCareGuide(userId, { ...masterPlant, name: masterPlant.name || plantName });
      if (!filled) { setGuideFailed(true); return; }
      if (!hasAutoTasks) {
        const merged = { ...masterPlant, ...filled };
        await createCareSchedule({
          userId,
          userPlantId,
          plantName:           plantName || merged.name,
          wateringFrequency:   merged.wateringFrequency,
          fertilizerFrequency: merged.fertilizerFrequency,
          pests:               merged.pests,
        });
      }
      onRefresh();
    } finally {
      setLoadingGuide(false);
    }
  };

  useEffect(() => {
    if (archived || triedRef.current || !masterPlant?.id || !needsCareGuide(masterPlant)) return; // an archived plant is never scheduled
    triedRef.current = true;
    fillGuide();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [masterPlant?.id]);

  if (archived) {
    return (
      <div className="bg-white border border-[#c8c5ca] rounded-md p-6 text-sm text-[#47464a]">
        <p className="font-semibold text-[#1a1b22]">Care is paused for this plant.</p>
        <p className="mt-1">You stopped caring for it, so PlantAid is not scheduling tasks or reminders. Restore the plant to get a fresh care schedule. Its past care history is kept in the Progress tab.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <CarePlanCard
        masterPlant={masterPlant}
        plantName={plantName || masterPlant?.name || 'Your plant'}
        hasAutoTasks={hasAutoTasks}
        onGenerate={handleGenerate}
        generating={generating}
        loadingGuide={loadingGuide}
        guideFailed={guideFailed}
        onRetryGuide={fillGuide}
      />

      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-semibold text-[#1a1b22] tracking-tight">Upcoming Tasks</h3>
          <p className="text-xs text-[#47464a] mt-0.5">
            {String(reminders.length).padStart(2, '0')} PENDING REMINDER{reminders.length !== 1 ? 'S' : ''}
          </p>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-widest text-[#1b6b51]">Made by PlantAid</span>
      </div>


      {reminders.length === 0 ? (
        <div className="bg-white border border-[#c8c5ca] rounded-md p-10 flex flex-col items-center text-center gap-3">
          <div className="w-14 h-14 rounded-md bg-[#e8f8f1] flex items-center justify-center">
            <MdNotificationsActive className="text-[#237157] text-2xl" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#1a1b22]">No Pending Tasks</p>
            <p className="text-xs text-[#47464a] mt-1">PlantAid creates this plant's care tasks from its care guide.</p>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {reminders.map((r) => {
            const { label, colorClass } = reminderTypeMeta(r.type);
            return (
              <div key={r.id}
                className="bg-white border border-[#c8c5ca] rounded-md px-5 py-4 flex items-center gap-4 hover:border-[#1b6b51] transition-colors duration-150">
                <span className={`px-2.5 py-1 rounded-sm text-[10px] font-bold uppercase tracking-widest border flex-shrink-0 ${colorClass}`}>
                  {label}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#1a1b22] truncate">{r.title}</p>
                  <p className="text-[11px] text-[#47464a] mt-0.5">
                    {formatDate(r.reminderDate)} · {formatTime(r.reminderDate)}
                    {r.auto && <span className="ml-2 text-[#1b6b51] font-semibold">· Made by PlantAid</span>}
                    {r.rainPostponedOn && <span className="ml-2 text-sky-600 font-semibold">· Moved due to rain</span>}
                  </p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={() => completeReminder(r.id).then(onRefresh)}
                    className="w-8 h-8 rounded-sm hover:bg-[#1b6b51]/10 flex items-center justify-center transition-colors"
                    title="Mark complete">
                    <MdCheckCircle className="text-lg text-[#1b6b51]" />
                  </button>
                  <button onClick={() => deleteReminder(r.id).then(onRefresh)}
                    className="w-8 h-8 rounded-sm hover:bg-[#ef4444]/10 flex items-center justify-center transition-colors"
                    title="Delete">
                    <MdDelete className="text-lg text-[#ef4444]" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <AskPlantAid masterPlant={masterPlant} plantName={plantName} />
    </div>
  );
}