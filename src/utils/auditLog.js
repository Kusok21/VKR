import { getAccessLevelByEmployeeId } from "../data/employees";

const STORAGE_KEY = "accessLog_v3";

export function getAccessLevelById(accountId) {
  return getAccessLevelByEmployeeId(accountId);
}

export function appendAccessLog(entry) {
  const payload = {
    id: crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()),
    timestamp: new Date().toISOString(),
    ...entry,
  };

  const current = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  current.push(payload);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
}

export function getAccessLog() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
}

function escapeCsvValue(value) {
  const text = String(value ?? "");
  if (text.includes('"') || text.includes(",") || text.includes("\n")) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function exportAccessLogCsv(filename = "access-log.csv") {
  const rows = getAccessLog();
  const header = [
    "Время входа",
    "Тип входа",
    "Имя",
    "Должность",
    "Результат",
    "Точка доступа",
    "Уровень доступа",
    "Устройство",
  ];
  const lines = [header.join(",")];

  rows.forEach((row) => {
    lines.push(
      [
        escapeCsvValue(row.timestamp),
        escapeCsvValue(row.method),
        escapeCsvValue(row.fullName),
        escapeCsvValue(row.position),
        escapeCsvValue(row.result),
        escapeCsvValue(row.accessPoint),
        escapeCsvValue(row.accessLevel),
        escapeCsvValue(row.device),
      ].join(",")
    );
  });

  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
