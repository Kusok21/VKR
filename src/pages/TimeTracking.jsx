import React, { useState } from "react";
import { getAccessLog } from "../utils/auditLog";

const SCHEDULE_STORAGE_KEY = "workSchedules_v1";
const DEFAULT_SHIFT = { start: "09:00", end: "18:00" };
const MORNING_START_MINUTES = 6 * 60;
const MORNING_END_MINUTES = 10 * 60;
const SLIGHT_LATE_LIMIT_MINUTES = 30;
const EARLY_LEAVE_MARGIN_MINUTES = 30;

function toLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

function formatClock(date) {
  if (!date) {
    return "—";
  }
  return new Intl.DateTimeFormat("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatDuration(start, end) {
  if (!start || !end) {
    return "—";
  }
  const diffMs = end.getTime() - start.getTime();
  if (diffMs <= 0) {
    return "—";
  }
  const totalMinutes = Math.round(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function getMinutesOfDay(date) {
  return date.getHours() * 60 + date.getMinutes();
}

function timeToMinutes(value) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function formatSchedule(schedule) {
  return `${schedule.start}-${schedule.end}`;
}

function getStoredSchedules() {
  return JSON.parse(localStorage.getItem(SCHEDULE_STORAGE_KEY) || "{}");
}

function saveStoredSchedules(schedules) {
  localStorage.setItem(SCHEDULE_STORAGE_KEY, JSON.stringify(schedules));
}

function buildTimeTrackingRows(schedules) {
  const events = getAccessLog()
    .map((row) => ({
      ...row,
      parsedTimestamp: new Date(row.timestamp),
    }))
    .filter((row) => !Number.isNaN(row.parsedTimestamp.getTime()))
    .sort((a, b) => a.parsedTimestamp - b.parsedTimestamp);

  const grouped = new Map();

  events.forEach((event) => {
    const dayKey = toLocalDateKey(event.parsedTimestamp);
    const userKey = event.accountId || event.fullName || "unknown";
    const key = `${userKey}__${dayKey}`;

    if (!grouped.has(key)) {
      grouped.set(key, {
        key,
        dayKey,
        accountId: event.accountId,
        fullName: event.fullName,
        accessLevel: event.accessLevel,
        events: [],
      });
    }

    grouped.get(key).events.push(event);
  });

  return [...grouped.values()]
    .map((group) => {
      const scheduleKey = group.accountId || group.fullName || "unknown";
      const schedule = schedules[scheduleKey] || DEFAULT_SHIFT;
      const shiftStartMinutes = timeToMinutes(schedule.start);
      const shiftEndMinutes = timeToMinutes(schedule.end);
      const slightLateThreshold = shiftStartMinutes + SLIGHT_LATE_LIMIT_MINUTES;
      const earlyLeaveThreshold =
        shiftEndMinutes - EARLY_LEAVE_MARGIN_MINUTES;

      const morningEvents = group.events.filter((event) => {
        const minutes = getMinutesOfDay(event.parsedTimestamp);
        return (
          minutes >= MORNING_START_MINUTES && minutes <= MORNING_END_MINUTES
        );
      });

      const eveningEvents = group.events.filter((event) => {
        const minutes = getMinutesOfDay(event.parsedTimestamp);
        return minutes >= earlyLeaveThreshold;
      });

      const middayEvents = group.events.filter((event) => {
        const minutes = getMinutesOfDay(event.parsedTimestamp);
        return (
          minutes > MORNING_END_MINUTES && minutes < earlyLeaveThreshold
        );
      });

      const checkInEvent = morningEvents[0] || null;
      const checkOutEvent =
        eveningEvents.length > 0 ? eveningEvents[eveningEvents.length - 1] : null;

      let arrivalStatus = "Нет отметки прихода";
      if (checkInEvent) {
        const minutes = getMinutesOfDay(checkInEvent.parsedTimestamp);
        if (minutes < shiftStartMinutes) {
          arrivalStatus = "Вовремя";
        } else if (minutes <= slightLateThreshold) {
          arrivalStatus = "Незначительное опоздание";
        } else {
          arrivalStatus = "Опоздание";
        }
      }

      let departureStatus = "Нет отметки ухода";
      if (checkOutEvent) {
        const minutes = getMinutesOfDay(checkOutEvent.parsedTimestamp);
        if (minutes > shiftEndMinutes) {
          departureStatus = "Переработка";
        } else {
          departureStatus = "Штатное завершение дня";
        }
      } else if (middayEvents.length > 0) {
        departureStatus = "Ушел раньше по личным причинам";
      }

      return {
        key: group.key,
        scheduleKey,
        date: group.dayKey,
        fullName: group.fullName,
        accessLevel: group.accessLevel,
        schedule,
        checkIn: checkInEvent?.parsedTimestamp || null,
        checkOut: checkOutEvent?.parsedTimestamp || null,
        arrivalStatus,
        departureStatus,
        workedTime: formatDuration(
          checkInEvent?.parsedTimestamp || null,
          checkOutEvent?.parsedTimestamp || null
        ),
        scansCount: group.events.length,
      };
    })
    .sort((a, b) => {
      if (a.date === b.date) {
        return a.fullName.localeCompare(b.fullName, "ru");
      }
      return b.date.localeCompare(a.date);
    });
}

function getBadgeClass(status) {
  if (status === "Вовремя" || status === "Штатное завершение дня") {
    return "bg-emerald-100/80 text-emerald-700";
  }
  if (status === "Незначительное опоздание") {
    return "bg-amber-100/80 text-amber-700";
  }
  if (
    status === "Опоздание" ||
    status === "Переработка" ||
    status === "Ушел раньше по личным причинам" ||
    status === "Нет отметки прихода" ||
    status === "Нет отметки ухода"
  ) {
    return "bg-rose-100/80 text-rose-700";
  }
  return "bg-slate-100/80 text-slate-700";
}

function TimeTracking() {
  const [schedules, setSchedules] = useState(() => getStoredSchedules());
  const [editingRow, setEditingRow] = useState(null);
  const [draftSchedule, setDraftSchedule] = useState(DEFAULT_SHIFT);
  const rows = buildTimeTrackingRows(schedules);

  const openScheduleEditor = (row) => {
    const schedule = schedules[row.scheduleKey] || DEFAULT_SHIFT;
    setEditingRow(row);
    setDraftSchedule(schedule);
  };

  const saveSchedule = () => {
    if (!editingRow) {
      return;
    }
    const nextSchedules = {
      ...schedules,
      [editingRow.scheduleKey]: draftSchedule,
    };
    setSchedules(nextSchedules);
    saveStoredSchedules(nextSchedules);
    setEditingRow(null);
  };

  return (
    <div className="mx-auto flex h-full max-w-6xl flex-col justify-center">
      <div className="glass-card rounded-3xl px-6 py-10 md:px-10">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Учет рабочего времени
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Табель строится по первой утренней и последней вечерней отметке за день.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-500">
            Смена по умолчанию 09:00-18:00
          </span>
        </div>
        {editingRow && (
          <div className="mb-6 rounded-2xl border border-white/40 bg-white/45 p-4 backdrop-blur">
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  График: {editingRow.fullName}
                </h3>
                <p className="text-xs text-slate-500">
                  Новый график применится ко всем расчетам этого сотрудника.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="dock-item flex h-10 w-10 items-center justify-center rounded-2xl"
                title="Закрыть"
              >
                <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                  <path
                    d="M7 7l10 10M17 7L7 17"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-xs font-semibold text-slate-500">
                Начало
                <select
                  value={draftSchedule.start}
                  onChange={(event) =>
                    setDraftSchedule((current) => ({
                      ...current,
                      start: event.target.value,
                    }))
                  }
                  className="mt-1 block rounded-xl border border-white/50 bg-white/70 px-3 py-2 text-sm text-slate-900 outline-none"
                >
                  <option value="08:00">08:00</option>
                  <option value="08:30">08:30</option>
                  <option value="09:00">09:00</option>
                  <option value="09:30">09:30</option>
                  <option value="10:00">10:00</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-500">
                Конец
                <select
                  value={draftSchedule.end}
                  onChange={(event) =>
                    setDraftSchedule((current) => ({
                      ...current,
                      end: event.target.value,
                    }))
                  }
                  className="mt-1 block rounded-xl border border-white/50 bg-white/70 px-3 py-2 text-sm text-slate-900 outline-none"
                >
                  <option value="16:00">16:00</option>
                  <option value="17:00">17:00</option>
                  <option value="17:30">17:30</option>
                  <option value="18:00">18:00</option>
                  <option value="19:00">19:00</option>
                </select>
              </label>
              <button
                type="button"
                onClick={saveSchedule}
                className="dock-action flex h-12 w-12 items-center justify-center rounded-2xl"
                title="Сохранить график"
              >
                <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                  <path
                    d="M5 12l4 4L19 6"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr className="border-b border-white/40">
                <th className="py-3 pr-4">Дата</th>
                <th className="py-3 pr-4">Сотрудник</th>
                <th className="py-3 pr-4">Уровень</th>
                <th className="py-3 pr-4">График</th>
                <th className="py-3 pr-4">Приход</th>
                <th className="py-3 pr-4">Статус прихода</th>
                <th className="py-3 pr-4">Уход</th>
                <th className="py-3 pr-4">Статус ухода</th>
                <th className="py-3 pr-4">Отработано</th>
                <th className="py-3">Сканирований</th>
                <th className="py-3">График</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-b border-white/20">
                  <td className="py-3 pr-4 font-medium text-slate-900">
                    {formatDate(row.date)}
                  </td>
                  <td className="py-3 pr-4">{row.fullName}</td>
                  <td className="py-3 pr-4">{row.accessLevel}</td>
                  <td className="py-3 pr-4">{formatSchedule(row.schedule)}</td>
                  <td className="py-3 pr-4">{formatClock(row.checkIn)}</td>
                  <td className="py-3 pr-4">
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getBadgeClass(
                        row.arrivalStatus
                      )}`}
                    >
                      {row.arrivalStatus}
                    </span>
                  </td>
                  <td className="py-3 pr-4">{formatClock(row.checkOut)}</td>
                  <td className="py-3 pr-4">
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getBadgeClass(
                        row.departureStatus
                      )}`}
                    >
                      {row.departureStatus}
                    </span>
                  </td>
                  <td className="py-3 pr-4 font-semibold text-slate-900">
                    {row.workedTime}
                  </td>
                  <td className="py-3">{row.scansCount}</td>
                  <td className="py-3">
                    <button
                      type="button"
                      onClick={() => openScheduleEditor(row)}
                      className="dock-item flex h-10 w-10 items-center justify-center rounded-2xl"
                      title="Изменить график"
                    >
                      <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                        <path
                          d="M12 6v6l3 2"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                        <circle
                          cx="12"
                          cy="12"
                          r="7"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                        <path
                          d="M18 18l2 2"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={11} className="py-6 text-center text-slate-500">
                    Пока нет данных для расчета рабочего времени
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default TimeTracking;
