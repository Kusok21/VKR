import React, { useMemo } from "react";
import { getAccessLog } from "../utils/auditLog";
import { getPositionById } from "../data/employees";

function formatTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(date);
}

function buildAnomalyMap(rows) {
  const byUser = new Map();
  rows.forEach((row) => {
    const key = row.accountId || row.fullName || "unknown";
    if (!byUser.has(key)) {
      byUser.set(key, []);
    }
    byUser.get(key).push(row);
  });

  const anomalyIds = new Set();
  byUser.forEach((items) => {
    const sorted = [...items].sort(
      (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
    );
    for (let i = 1; i < sorted.length; i += 1) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      const diffMs =
        new Date(curr.timestamp).getTime() -
        new Date(prev.timestamp).getTime();
      if (diffMs <= 2 * 60 * 1000) {
        anomalyIds.add(prev.id);
        anomalyIds.add(curr.id);
      }
    }
  });

  return anomalyIds;
}

function Journal() {
  const rows = useMemo(() => {
    const raw = getAccessLog();
    return raw.sort(
      (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
    );
  }, []);

  const anomalyIds = useMemo(() => buildAnomalyMap(rows), [rows]);

  return (
    <div className="mx-auto flex h-full max-w-5xl flex-col justify-center">
      <div className="glass-card rounded-3xl px-6 py-10 md:px-10">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Журнал доступа
          </h2>
          <span className="text-xs font-semibold text-slate-500">
            Последние события
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr className="border-b border-white/40">
                <th className="py-3 pr-4">Время</th>
                <th className="py-3 pr-4">Имя</th>
                <th className="py-3 pr-4">Должность</th>
                <th className="py-3 pr-4">Тип</th>
                <th className="py-3 pr-4">Результат</th>
                <th className="py-3 pr-4">Точка</th>
                <th className="py-3 pr-4">Уровень</th>
                <th className="py-3 pr-4">Устройство</th>
                <th className="py-3">Аномалия</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isAnomaly = anomalyIds.has(row.id);
                return (
                  <tr
                    key={row.id}
                    className={`border-b border-white/20 ${
                      isAnomaly ? "bg-rose-100/70 text-rose-700" : ""
                    }`}
                  >
                    <td className="py-3 pr-4">{formatTime(row.timestamp)}</td>
                    <td className="py-3 pr-4">{row.fullName}</td>
                    <td className="py-3 pr-4">
                      {row.position || getPositionById(row.accountId)}
                    </td>
                    <td className="py-3 pr-4">{row.method}</td>
                    <td className="py-3 pr-4">{row.result}</td>
                    <td className="py-3 pr-4">{row.accessPoint}</td>
                    <td className="py-3 pr-4">{row.accessLevel}</td>
                    <td className="py-3 pr-4">{row.device}</td>
                    <td className="py-3">
                      {isAnomaly ? "Повтор < 2 мин" : "—"}
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={9}
                    className="py-6 text-center text-slate-500"
                  >
                    Пока нет событий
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

export default Journal;
