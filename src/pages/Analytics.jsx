import React, { useState } from "react";
import { getAccessLog } from "../utils/auditLog";
import { getPositionById } from "../data/employees";

const SCHEDULE_STORAGE_KEY = "workSchedules_v2";
const DEFAULT_SHIFT = { start: "09:00", end: "18:00" };
const MORNING_START_MINUTES = 6 * 60;
const MORNING_END_MINUTES = 10 * 60;
const SLIGHT_LATE_LIMIT_MINUTES = 30;
const EARLY_LEAVE_MARGIN_MINUTES = 30;
const CHART_COLORS = ["#2563eb", "#0ea5e9", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6"];

function getStoredSchedules() {
  return JSON.parse(localStorage.getItem(SCHEDULE_STORAGE_KEY) || "{}");
}

function getMinutesOfDay(date) {
  return date.getHours() * 60 + date.getMinutes();
}

function timeToMinutes(value) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function toLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDateShort(dateKey) {
  const [, month, day] = dateKey.split("-");
  return `${day}.${month}`;
}

function minutesToClock(minutes) {
  if (!Number.isFinite(minutes)) {
    return "—";
  }
  const normalized = Math.round(minutes);
  const hours = Math.floor(normalized / 60);
  const mins = normalized % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

function minutesToDuration(minutes) {
  if (!Number.isFinite(minutes)) {
    return "—";
  }
  const normalized = Math.round(minutes);
  const hours = Math.floor(normalized / 60);
  const mins = normalized % 60;
  return `${hours} ч ${mins} мин`;
}

function average(values) {
  const numeric = values.filter((value) => Number.isFinite(value));
  if (numeric.length === 0) {
    return null;
  }
  return numeric.reduce((sum, value) => sum + value, 0) / numeric.length;
}

function countBy(items, keyGetter) {
  return items.reduce((acc, item) => {
    const key = keyGetter(item) || "Не указано";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}

function toChartItems(counts) {
  return Object.entries(counts)
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

function buildAttendanceRows(events, schedules) {
  const grouped = new Map();

  events.forEach((event) => {
    const dayKey = toLocalDateKey(event.parsedTimestamp);
    const userKey = event.accountId || event.fullName || "unknown";
    const key = `${userKey}__${dayKey}`;

    if (!grouped.has(key)) {
      grouped.set(key, {
        key,
        dayKey,
        userKey,
        fullName: event.fullName,
        events: [],
      });
    }

    grouped.get(key).events.push(event);
  });

  return [...grouped.values()]
    .map((group) => {
      const schedule = schedules[group.userKey] || DEFAULT_SHIFT;
      const shiftStart = timeToMinutes(schedule.start);
      const shiftEnd = timeToMinutes(schedule.end);
      const slightLateThreshold = shiftStart + SLIGHT_LATE_LIMIT_MINUTES;
      const earlyLeaveThreshold = shiftEnd - EARLY_LEAVE_MARGIN_MINUTES;

      const morningEvents = group.events.filter((event) => {
        const minutes = getMinutesOfDay(event.parsedTimestamp);
        return minutes >= MORNING_START_MINUTES && minutes <= MORNING_END_MINUTES;
      });

      const eveningEvents = group.events.filter((event) => {
        const minutes = getMinutesOfDay(event.parsedTimestamp);
        return minutes >= earlyLeaveThreshold;
      });

      const checkIn = morningEvents[0]?.parsedTimestamp || null;
      const checkOut =
        eveningEvents.length > 0
          ? eveningEvents[eveningEvents.length - 1].parsedTimestamp
          : null;

      const checkInMinutes = checkIn ? getMinutesOfDay(checkIn) : null;
      const checkOutMinutes = checkOut ? getMinutesOfDay(checkOut) : null;
      const workedMinutes =
        checkIn && checkOut
          ? Math.max(0, Math.round((checkOut - checkIn) / 60000))
          : null;

      let arrivalStatus = "Нет прихода";
      if (checkInMinutes != null) {
        if (checkInMinutes < shiftStart) {
          arrivalStatus = "Вовремя";
        } else if (checkInMinutes <= slightLateThreshold) {
          arrivalStatus = "Незначительное опоздание";
        } else {
          arrivalStatus = "Опоздание";
        }
      }

      let departureStatus = "Нет ухода";
      if (checkOutMinutes != null) {
        if (checkOutMinutes < shiftEnd) {
          departureStatus = "Ранний уход";
        } else if (checkOutMinutes > shiftEnd) {
          departureStatus = "Переработка";
        } else {
          departureStatus = "Штатный уход";
        }
      }

      return {
        ...group,
        schedule,
        shiftStart,
        shiftEnd,
        earlyLeaveThreshold,
        checkInMinutes,
        checkOutMinutes,
        workedMinutes,
        arrivalStatus,
        departureStatus,
      };
    })
    .sort((a, b) => a.dayKey.localeCompare(b.dayKey));
}

function groupAverage(items, keyGetter, valueGetter) {
  const grouped = {};
  items.forEach((item) => {
    const key = keyGetter(item);
    if (!grouped[key]) {
      grouped[key] = [];
    }
    grouped[key].push(valueGetter(item));
  });
  return Object.entries(grouped)
    .map(([label, values]) => ({ label, value: average(values) || 0 }))
    .sort((a, b) => b.value - a.value);
}

function countEventsByDay(events) {
  const counts = countBy(events, (event) => toLocalDateKey(event.parsedTimestamp));
  return Object.entries(counts)
    .map(([dayKey, value]) => ({
      dayKey,
      label: formatDateShort(dayKey),
      value,
    }))
    .sort((a, b) => a.dayKey.localeCompare(b.dayKey));
}

function averageWorkByDay(rows) {
  const grouped = {};
  rows.forEach((row) => {
    if (!Number.isFinite(row.workedMinutes)) {
      return;
    }

    if (!grouped[row.dayKey]) {
      grouped[row.dayKey] = [];
    }

    grouped[row.dayKey].push(row.workedMinutes);
  });

  return Object.entries(grouped)
    .map(([dayKey, values]) => ({
      dayKey,
      label: formatDateShort(dayKey),
      value: average(values) || 0,
    }))
    .sort((a, b) => a.dayKey.localeCompare(b.dayKey));
}

function getScheduleComplianceStats(rows) {
  if (rows.length === 0) {
    return {
      score: 0,
      onTimePercent: 0,
      checkoutPercent: 0,
      fullDayPercent: 0,
      noEarlyLeavePercent: 0,
    };
  }

  const onTimeRows = rows.filter((row) => {
    if (!Number.isFinite(row.checkInMinutes)) {
      return false;
    }

    return row.checkInMinutes <= row.shiftStart + SLIGHT_LATE_LIMIT_MINUTES;
  });
  const checkoutRows = rows.filter((row) => Number.isFinite(row.checkOutMinutes));
  const fullDayRows = rows.filter((row) => {
    if (!Number.isFinite(row.workedMinutes)) {
      return false;
    }

    const plannedMinutes = row.shiftEnd - row.shiftStart;
    return row.workedMinutes >= plannedMinutes - EARLY_LEAVE_MARGIN_MINUTES;
  });
  const noEarlyLeaveRows = rows.filter((row) => {
    if (!Number.isFinite(row.checkOutMinutes)) {
      return false;
    }

    return row.checkOutMinutes >= row.earlyLeaveThreshold;
  });

  const toPercent = (count) => Math.round((count / rows.length) * 100);
  const onTimePercent = toPercent(onTimeRows.length);
  const checkoutPercent = toPercent(checkoutRows.length);
  const fullDayPercent = toPercent(fullDayRows.length);
  const noEarlyLeavePercent = toPercent(noEarlyLeaveRows.length);
  const score = Math.round(
    onTimePercent * 0.35 +
      checkoutPercent * 0.25 +
      fullDayPercent * 0.25 +
      noEarlyLeavePercent * 0.15
  );

  return {
    score,
    onTimePercent,
    checkoutPercent,
    fullDayPercent,
    noEarlyLeavePercent,
  };
}

function KpiCard({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-300/70 bg-white/45 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
      <div className="text-xs font-semibold text-slate-500">{label}</div>
      <div className="mt-2 text-xl font-extrabold text-slate-900">{value}</div>
    </div>
  );
}

function ChartPanel({ title, children, note }) {
  return (
    <section className="rounded-2xl border border-slate-300/70 bg-white/35 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        {note && <span className="text-xs font-semibold text-slate-500">{note}</span>}
      </div>
      {children}
    </section>
  );
}

function BarList({ items, maxValue, valueFormatter = (value) => value }) {
  if (items.length === 0) {
    return <div className="py-8 text-center text-sm text-slate-500">Нет данных</div>;
  }

  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <div key={item.label}>
          <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{item.label}</span>
            <span>{valueFormatter(item.value)}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-white/50">
            <div
              className="h-full rounded-full"
              style={{
                width: `${maxValue > 0 ? (item.value / maxValue) * 100 : 0}%`,
                background: `linear-gradient(90deg, ${CHART_COLORS[index % CHART_COLORS.length]}, ${
                  CHART_COLORS[(index + 1) % CHART_COLORS.length]
                })`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function VerticalBars({ items, maxValue }) {
  if (items.length === 0) {
    return <div className="py-8 text-center text-sm text-slate-500">Нет данных</div>;
  }

  return (
    <div className="flex h-48 items-end gap-3">
      {items.map((item, index) => (
        <div key={item.label} className="flex flex-1 flex-col items-center gap-2">
          <div className="flex h-36 w-full items-end rounded-2xl bg-white/45 p-1">
            <div
              className="w-full rounded-xl"
              style={{
                height: `${Math.max(8, (item.value / maxValue) * 100)}%`,
                background: `linear-gradient(180deg, ${CHART_COLORS[index % CHART_COLORS.length]}, ${
                  CHART_COLORS[(index + 2) % CHART_COLORS.length]
                })`,
              }}
              title={String(item.value)}
            />
          </div>
          <span className="text-[11px] font-semibold text-slate-500">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

function DonutChart({ title, items }) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  let cursor = 0;
  const gradient =
    total === 0
      ? "#e2e8f0 0deg 360deg"
      : items
          .map((item, index) => {
            const start = cursor;
            const angle = (item.value / total) * 360;
            cursor += angle;
            return `${CHART_COLORS[index % CHART_COLORS.length]} ${start}deg ${cursor}deg`;
          })
          .join(", ");

  return (
    <div className="grid gap-4 md:grid-cols-[150px_1fr]">
      <div className="relative mx-auto h-36 w-36 rounded-full border border-slate-300/70" style={{ background: `conic-gradient(${gradient})` }}>
        <div className="absolute inset-5 flex items-center justify-center rounded-full border border-slate-300/60 bg-white/75 text-center backdrop-blur">
          <div>
            <div className="text-2xl font-extrabold text-slate-900">{total}</div>
            <div className="text-[11px] font-semibold text-slate-500">{title}</div>
          </div>
        </div>
      </div>
      <div className="space-y-2 self-center">
        {items.length === 0 ? (
          <div className="text-sm text-slate-500">Нет данных</div>
        ) : (
          items.map((item, index) => (
            <div key={item.label} className="flex items-center justify-between gap-3 text-xs font-semibold text-slate-600">
              <span className="flex items-center gap-2">
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
                />
                {item.label}
              </span>
              <span>{item.value}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function LineChart({ items }) {
  const values = items.map((item) => item.value).filter((value) => Number.isFinite(value));
  const maxValue = Math.max(1, ...values);
  const minValue = Math.min(...values, 0);
  const width = 520;
  const height = 180;
  const padding = 20;

  if (items.length === 0) {
    return <div className="py-8 text-center text-sm text-slate-500">Нет данных</div>;
  }

  const points = items.map((item, index) => {
    const x =
      padding +
      (items.length === 1
        ? (width - padding * 2) / 2
        : (index / (items.length - 1)) * (width - padding * 2));
    const ratio = (item.value - minValue) / Math.max(1, maxValue - minValue);
    const y = height - padding - ratio * (height - padding * 2);
    return { x, y, ...item };
  });

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-48 w-full">
        <path
          d={`M ${points.map((point) => `${point.x},${point.y}`).join(" L ")}`}
          fill="none"
          stroke="#2563eb"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {points.map((point) => (
          <circle key={point.label} cx={point.x} cy={point.y} r="5" fill="#0ea5e9" />
        ))}
      </svg>
      <div className="flex justify-between text-[11px] font-semibold text-slate-500">
        {items.map((item) => (
          <span key={item.label}>{item.label}</span>
        ))}
      </div>
    </div>
  );
}

function ScheduleCompliance({ stats }) {
  const factors = [
    { label: "Приход без существенного опоздания", value: stats.onTimePercent, color: "#2563eb" },
    { label: "Есть отметка ухода", value: stats.checkoutPercent, color: "#0ea5e9" },
    { label: "Отработана полная смена", value: stats.fullDayPercent, color: "#22c55e" },
    { label: "Нет раннего ухода", value: stats.noEarlyLeavePercent, color: "#f59e0b" },
  ];

  const scoreColor =
    stats.score >= 85 ? "text-emerald-600" : stats.score >= 65 ? "text-amber-500" : "text-red-500";

  return (
    <div className="grid gap-5 md:grid-cols-[180px_1fr]">
      <div className="flex flex-col justify-center rounded-3xl border border-slate-300/70 bg-white/35 p-5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
        <div className={`text-5xl font-black tracking-tight ${scoreColor}`}>{stats.score}%</div>
        <div className="mt-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
          соблюдение графика
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/60">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-600 via-sky-400 to-emerald-400"
            style={{ width: `${stats.score}%` }}
          />
        </div>
      </div>
      <div className="space-y-3 self-center">
        {factors.map((factor) => (
          <div key={factor.label}>
            <div className="mb-1 flex items-center justify-between gap-3 text-xs font-semibold text-slate-600">
              <span>{factor.label}</span>
              <span>{factor.value}%</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-white/55">
              <div
                className="h-full rounded-full"
                style={{ width: `${factor.value}%`, backgroundColor: factor.color }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Heatmap({ events }) {
  const hours = Array.from({ length: 16 }, (_, index) => index + 6);
  const counts = countBy(events, (event) => String(event.parsedTimestamp.getHours()));
  const maxCount = Math.max(1, ...Object.values(counts));

  return (
    <div className="grid grid-cols-8 gap-2 md:grid-cols-16">
      {hours.map((hour) => {
        const value = counts[String(hour)] || 0;
        const opacity = value === 0 ? 0.18 : 0.25 + (value / maxCount) * 0.75;
        return (
          <div key={hour} className="text-center">
            <div
              className="h-10 rounded-xl border border-slate-300/60"
              style={{ backgroundColor: `rgba(37, 99, 235, ${opacity})` }}
              title={`${hour}:00 - ${value}`}
            />
            <div className="mt-1 text-[10px] font-semibold text-slate-500">{hour}</div>
          </div>
        );
      })}
    </div>
  );
}

function Timeline({ events }) {
  const latest = [...events]
    .sort((a, b) => b.parsedTimestamp - a.parsedTimestamp)
    .slice(0, 8);

  if (latest.length === 0) {
    return <div className="py-8 text-center text-sm text-slate-500">Нет данных</div>;
  }

  return (
    <div className="max-h-80 space-y-3 overflow-y-auto rounded-2xl border border-slate-300/70 bg-white/20 p-3 pr-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
      {latest.map((event) => (
        <div key={event.id} className="flex items-center gap-3 rounded-2xl border border-slate-300/60 bg-white/35 p-3">
          <div className="h-3 w-3 rounded-full bg-blue-500" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold text-slate-900">{event.fullName}</div>
            <div className="text-xs font-semibold text-slate-500">
              {minutesToClock(getMinutesOfDay(event.parsedTimestamp))} · {event.method} · {event.accessPoint}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function WorkHoursChart({ rows }) {
  const chartRows = rows.filter((row) => row.workedMinutes != null).slice(-8);
  const maxMinutes = Math.max(1, ...chartRows.map((row) => row.workedMinutes || 0));

  if (chartRows.length === 0) {
    return <div className="py-8 text-center text-sm text-slate-500">Нет данных</div>;
  }

  return (
    <div className="flex h-44 items-end gap-3">
      {chartRows.map((row, index) => (
        <div key={row.key} className="flex flex-1 flex-col items-center gap-2">
          <div className="flex h-32 w-full items-end rounded-2xl bg-white/45 p-1">
            <div
              className="w-full rounded-xl"
              style={{
                height: `${Math.max(8, (row.workedMinutes / maxMinutes) * 100)}%`,
                background: `linear-gradient(180deg, ${CHART_COLORS[index % CHART_COLORS.length]}, ${
                  CHART_COLORS[(index + 2) % CHART_COLORS.length]
                })`,
              }}
              title={minutesToDuration(row.workedMinutes)}
            />
          </div>
          <span className="text-[11px] font-semibold text-slate-500">{formatDateShort(row.dayKey)}</span>
        </div>
      ))}
    </div>
  );
}

function Analytics() {
  const [mode, setMode] = useState("employee");
  const [selectedUser, setSelectedUser] = useState("");
  const schedules = getStoredSchedules();
  const events = getAccessLog()
    .map((row) => ({ ...row, parsedTimestamp: new Date(row.timestamp) }))
    .filter((row) => !Number.isNaN(row.parsedTimestamp.getTime()));

  const users = [
    ...new Map(
      events.map((event) => [
        event.accountId || event.fullName || "unknown",
        {
          key: event.accountId || event.fullName || "unknown",
          fullName: event.fullName,
          position: event.position || getPositionById(event.accountId),
        },
      ])
    ).values(),
  ].sort((a, b) => a.fullName.localeCompare(b.fullName, "ru"));

  const activeUser = selectedUser || users[0]?.key || "";
  const userEvents = events.filter(
    (event) => (event.accountId || event.fullName || "unknown") === activeUser
  );
  const userAttendanceRows = buildAttendanceRows(userEvents, schedules);
  const objectAttendanceRows = buildAttendanceRows(events, schedules);

  const avgArrival = average(userAttendanceRows.map((row) => row.checkInMinutes));
  const avgDeparture = average(userAttendanceRows.map((row) => row.checkOutMinutes));
  const avgWorked = average(userAttendanceRows.map((row) => row.workedMinutes));
  const lateCount = userAttendanceRows.filter((row) => row.arrivalStatus.includes("опоздание")).length;
  const overtimeCount = userAttendanceRows.filter((row) => row.departureStatus === "Переработка").length;
  const missedCheckoutCount = userAttendanceRows.filter((row) => row.departureStatus === "Нет ухода").length;

  const userMethodItems = toChartItems(countBy(userEvents, (event) => event.method));
  const userAccessPointItems = toChartItems(countBy(userEvents, (event) => event.accessPoint));
  const userStatusItems = toChartItems(countBy(userAttendanceRows, (row) => row.arrivalStatus));

  const objectAvgArrival = average(objectAttendanceRows.map((row) => row.checkInMinutes));
  const objectAvgWorked = average(objectAttendanceRows.map((row) => row.workedMinutes));
  const objectLateCount = objectAttendanceRows.filter((row) => row.arrivalStatus.includes("опоздание")).length;
  const objectOvertimeCount = objectAttendanceRows.filter((row) => row.departureStatus === "Переработка").length;
  const scheduleComplianceStats = getScheduleComplianceStats(objectAttendanceRows);

  const methodItems = toChartItems(countBy(events, (event) => event.method));
  const accessPointItems = toChartItems(countBy(events, (event) => event.accessPoint));
  const arrivalItems = toChartItems(countBy(objectAttendanceRows, (row) => row.arrivalStatus));
  const departureItems = toChartItems(countBy(objectAttendanceRows, (row) => row.departureStatus));
  const eventDayItems = countEventsByDay(events);
  const employeeActivityItems = toChartItems(
    countBy(events, (event) => `${event.fullName} · ${event.position || getPositionById(event.accountId)}`)
  ).slice(0, 8);
  const lateByEmployeeItems = toChartItems(
    countBy(
      objectAttendanceRows.filter((row) => row.arrivalStatus.includes("опоздание")),
      (row) => `${row.fullName} · ${getPositionById(row.userKey)}`
    )
  ).slice(0, 8);
  const avgWorkedByEmployeeItems = groupAverage(
    objectAttendanceRows,
    (row) => `${row.fullName} · ${getPositionById(row.userKey)}`,
    (row) => row.workedMinutes
  ).slice(0, 8);
  const avgWorkedByDayItems = averageWorkByDay(objectAttendanceRows).slice(-8);

  return (
    <div className="mx-auto flex h-full max-w-7xl flex-col justify-center py-6">
      <div className="glass-card rounded-3xl border border-slate-300/70 px-6 py-10 md:px-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Аналитика</h2>
            <p className="mt-1 text-sm text-slate-500">
              Дашборд по сотрудникам и объекту на основе локального журнала.
            </p>
            {mode === "employee" && users.length > 0 && (
              <p className="mt-2 text-xs font-semibold text-slate-500">
                {users.find((user) => user.key === activeUser)?.position}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="rounded-2xl border border-slate-300/70 bg-white/45 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
              {[
                ["employee", "Сотрудник"],
                ["object", "Объект"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setMode(value)}
                  className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                    mode === value
                      ? "bg-blue-500 text-white shadow-lg shadow-blue-500/25"
                      : "text-slate-500"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {mode === "employee" && (
              <label className="text-xs font-semibold text-slate-500">
                Сотрудник
                <select
                  value={activeUser}
                  onChange={(event) => setSelectedUser(event.target.value)}
                  className="mt-1 block min-w-[220px] rounded-xl border border-slate-300/70 bg-white/70 px-3 py-2 text-sm text-slate-900 outline-none"
                >
                  {users.map((user) => (
                    <option key={user.key} value={user.key}>
                      {user.fullName}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </div>

        {users.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">Пока нет данных для аналитики</div>
        ) : mode === "employee" ? (
          <>
            <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
              <KpiCard label="Средний приход" value={minutesToClock(avgArrival)} />
              <KpiCard label="Средний уход" value={minutesToClock(avgDeparture)} />
              <KpiCard label="Средняя отработка" value={minutesToDuration(avgWorked)} />
              <KpiCard label="Смен" value={userAttendanceRows.length} />
              <KpiCard label="Опозданий" value={lateCount} />
              <KpiCard label="Нет ухода" value={missedCheckoutCount} />
            </div>
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <ChartPanel title="Отработанные часы по дням" note="последние 8 смен">
                <WorkHoursChart rows={userAttendanceRows} />
              </ChartPanel>
              <ChartPanel title="Статусы прихода">
                <BarList
                  items={userStatusItems}
                  maxValue={Math.max(1, ...userStatusItems.map((item) => item.value))}
                />
              </ChartPanel>
              <ChartPanel title="Способы входа">
                <BarList
                  items={userMethodItems}
                  maxValue={Math.max(1, ...userMethodItems.map((item) => item.value))}
                />
              </ChartPanel>
              <ChartPanel title="Активность по КПП">
                <BarList
                  items={userAccessPointItems}
                  maxValue={Math.max(1, ...userAccessPointItems.map((item) => item.value))}
                />
              </ChartPanel>
            </div>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <KpiCard label="Переработки" value={overtimeCount} />
              <KpiCard label="Всего событий доступа" value={userEvents.length} />
            </div>
          </>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
              <KpiCard label="Всего событий" value={events.length} />
              <KpiCard label="Сотрудников" value={users.length} />
              <KpiCard label="Средний приход" value={minutesToClock(objectAvgArrival)} />
              <KpiCard label="Средняя отработка" value={minutesToDuration(objectAvgWorked)} />
              <KpiCard label="Опозданий" value={objectLateCount} />
              <KpiCard label="Переработок" value={objectOvertimeCount} />
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <ChartPanel title="Способы входа">
                <DonutChart title="событий" items={methodItems} />
              </ChartPanel>
              <ChartPanel title="Распределение по КПП">
                <DonutChart title="проходов" items={accessPointItems} />
              </ChartPanel>
              <ChartPanel title="Статусы прихода">
                <DonutChart title="смен" items={arrivalItems} />
              </ChartPanel>
              <ChartPanel title="Статусы ухода">
                <DonutChart title="смен" items={departureItems} />
              </ChartPanel>
              <ChartPanel title="События по дням">
                <VerticalBars
                  items={eventDayItems.slice(-8)}
                  maxValue={Math.max(1, ...eventDayItems.slice(-8).map((item) => item.value))}
                />
              </ChartPanel>
              <ChartPanel title="Средняя отработка по дням">
                <LineChart
                  items={avgWorkedByDayItems.map((item) => ({
                    ...item,
                    value: item.value / 60,
                  }))}
                />
              </ChartPanel>
              <ChartPanel title="Активность сотрудников">
                <BarList
                  items={employeeActivityItems}
                  maxValue={Math.max(1, ...employeeActivityItems.map((item) => item.value))}
                />
              </ChartPanel>
              <ChartPanel title="Опоздания сотрудников">
                <BarList
                  items={lateByEmployeeItems}
                  maxValue={Math.max(1, ...lateByEmployeeItems.map((item) => item.value))}
                />
              </ChartPanel>
              <ChartPanel title="Средняя отработка сотрудников">
                <BarList
                  items={avgWorkedByEmployeeItems}
                  maxValue={Math.max(1, ...avgWorkedByEmployeeItems.map((item) => item.value))}
                  valueFormatter={minutesToDuration}
                />
              </ChartPanel>
              <ChartPanel title="Индекс соблюдения графика">
                <ScheduleCompliance stats={scheduleComplianceStats} />
              </ChartPanel>
              <ChartPanel title="Активность по часам">
                <Heatmap events={events} />
              </ChartPanel>
              <ChartPanel title="Последние события">
                <Timeline events={events} />
              </ChartPanel>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default Analytics;
