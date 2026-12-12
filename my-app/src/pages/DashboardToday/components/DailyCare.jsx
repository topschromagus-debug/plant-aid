
import { useState } from 'react';
import {ReminderIcon,formatTime,} from '../utils/reminderUtils.jsx'
import SeeMoreToggle from './SeeMoreToggle';
import { isReminderDone } from '../../../service/careLogic';

import { IoLeaf } from 'react-icons/io5';


const PREVIEW_COUNT = 4; // tasks shown before "See more"

export default function DailyCare({ todayReminders = [], onComplete }) {
  const [expanded, setExpanded] = useState(false);
  const doneCount = todayReminders.filter(isReminderDone).length;
  // Presentation only: tasks still to do come first, finished ones after (stable within each group).
  const ordered = [...todayReminders.filter((t) => !isReminderDone(t)), ...todayReminders.filter(isReminderDone)];
  const visible = expanded ? ordered : ordered.slice(0, PREVIEW_COUNT);
  const hiddenCount = ordered.length - PREVIEW_COUNT;

  return (
    <section className="col-span-12 md:col-span-4 bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-700 p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-zinc-100 dark:hover:shadow-zinc-900/30">
      <div className="flex justify-between items-center mb-4">
        <div>
          <h3 className="text-lg font-bold text-zinc-900">Daily Care</h3>
          <p className="text-[11px] text-zinc-400">Tap a task when you finish it.</p>
        </div>
        <span className="bg-emerald-100 text-emerald-800 text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider">
          {doneCount}/{todayReminders.length} Done
        </span>
      </div>

      {todayReminders.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-32 text-center space-y-2">
          <IoLeaf className="text-3xl text-emerald-200" />
          <p className="text-sm text-zinc-400">All clear! No tasks for today.</p>
          <p className="text-[11px] text-zinc-400">PlantAid adds tasks for you from each plant's care guide.</p>
        </div>
      ) : (
        <div id="daily-care-list" className="space-y-3">
          {visible.map((task) => {
            const isChecked = isReminderDone(task);
            return (
              <label
                key={task.id}
                className={`flex items-center gap-4 p-4 rounded-2xl border transition-all cursor-pointer group ${
                  isChecked ? 'bg-zinc-50 border-transparent' : 'border-zinc-200 hover:border-emerald-400'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => !isChecked && onComplete(task.id)}
                  className="w-5 h-5 rounded-full border-zinc-300 text-emerald-600 focus:ring-emerald-500 transition-all cursor-pointer"
                />
                <div className="flex-1 min-w-0">
                  <span className={`block text-sm font-medium leading-snug break-words transition-all ${
                    isChecked ? 'line-through text-zinc-400' : 'text-zinc-700'
                  }`}>
                    {task.title}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-400">
                    <span className="whitespace-nowrap">{formatTime(task.reminderDate)}</span>
                    {task.auto && (
                      <span className="whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        Made by PlantAid
                      </span>
                    )}
                  </span>
                  {task.note && !isChecked && (
                    <span className="block text-[11px] leading-snug text-zinc-500 mt-0.5">{task.note}</span>
                  )}
                  {isChecked && task.recurrenceDays && (
                    <span className="block text-[11px] text-emerald-700 mt-0.5">Done! Next one is scheduled in {task.recurrenceDays} days.</span>
                  )}
                </div>
                <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                  <ReminderIcon type={task.type} className="text-lg" />
                </div>
              </label>
            );
          })}
        </div>
      )}
      <SeeMoreToggle expanded={expanded} hiddenCount={hiddenCount} onToggle={() => setExpanded((v) => !v)} controlsId="daily-care-list" noun="more tasks" />
    </section>
  );
}
