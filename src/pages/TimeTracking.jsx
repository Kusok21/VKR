import React from "react";
import { getAccessLog } from "../utils/auditLog";

const MORNING_START_MINUTES = 6 * 60;
const MORNING_END_MINUTES = 10 * 60;
const LATE_THRESHOLD_MINUTES = 9 * 60;
const SLIGHT_LATE_THRESHOLD_MINUTES = 9 * 60 + 30;
const EARLY_LEAVE_THRESHOLD_MINUTES = 17 * 60 + 30;
const OVERTIME_THRESHOLD_MINUTES = 18 * 60;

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

function buildTimeTrackingRows() {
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
      const morningEvents = group.events.filter((event) => {
        const minutes = getMinutesOfDay(event.parsedTimestamp);
        return (
          minutes >= MORNING_START_MINUTES && minutes <= MORNING_END_MINUTES
        );
      });

      const eveningEvents = group.events.filter((event) => {
        const minutes = getMinutesOfDay(event.parsedTimestamp);
        return minutes >= EARLY_LEAVE_THRESHOLD_MINUTES;
      });

      const middayEvents = group.events.filter((event) => {
        const minutes = getMinutesOfDay(event.parsedTimestamp);
        return (
          minutes > MORNING_END_MINUTES && minutes < EARLY_LEAVE_THRESHOLD_MINUTES
        );
      });

      const checkInEvent = morningEvents[0] || null;
      const checkOutEvent =
        eveningEvents.length > 0 ? eveningEvents[eveningEvents.length - 1] : null;

      let arrivalStatus = "Нет отметки прихода";
      if (checkInEvent) {
        const minutes = getMinutesOfDay(checkInEvent.parsedTimestamp);
        if (minutes < LATE_THRESHOLD_MINUTES) {
          arrivalStatus = "Вовремя";
        } else if (minutes <= SLIGHT_LATE_THRESHOLD_MINUTES) {
          arrivalStatus = "Незначительное опоздание";
        } else {
          arrivalStatus = "Опоздание";
        }
      }

      let departureStatus = "Нет отметки ухода";
      if (checkOutEvent) {
        const minutes = getMinutesOfDay(checkOutEvent.parsedTimestamp);
        if (minutes > OVERTIME_THRESHOLD_MINUTES) {
          departureStatus = "Переработка";
        } else {
          departureStatus = "Штатное завершение дня";
        }
      } else if (middayEvents.length > 0) {
        departureStatus = "Ушел раньше по личным причинам";
      }

      return {
        key: group.key,
        date: group.dayKey,
        fullName: group.fullName,
        accessLevel: group.accessLevel,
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
  const rows = buildTimeTrackingRows();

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
            Смена 09:00-18:00
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr className="border-b border-white/40">
                <th className="py-3 pr-4">Дата</th>
                <th className="py-3 pr-4">Сотрудник</th>
                <th className="py-3 pr-4">Уровень</th>
                <th className="py-3 pr-4">Приход</th>
                <th className="py-3 pr-4">Статус прихода</th>
                <th className="py-3 pr-4">Уход</th>
                <th className="py-3 pr-4">Статус ухода</th>
                <th className="py-3 pr-4">Отработано</th>
                <th className="py-3">Сканирований</th>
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
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-slate-500">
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
