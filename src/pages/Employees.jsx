import React from "react";
import { employees } from "../data/employees";

function getEmployeePicture(picture) {
  return picture.startsWith("/") ? `/temp-accounts${picture}` : `/temp-accounts/${picture}`;
}

function Employees() {
  return (
    <div className="mx-auto flex h-full max-w-5xl flex-col justify-center py-6">
      <div className="glass-card rounded-3xl border border-slate-300/70 px-6 py-10 md:px-10">
        <div className="mb-8">
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Сотрудники
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Список сотрудников, должностей и уровней доступа.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {employees.map((employee) => (
            <div
              key={employee.id}
              className="flex items-center gap-4 rounded-2xl border border-slate-300/70 bg-white/40 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]"
            >
              <img
                className="h-14 w-14 rounded-2xl object-cover"
                src={getEmployeePicture(employee.picture)}
                alt={employee.fullName}
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-base font-extrabold text-slate-900">
                  {employee.fullName}
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-500">
                  {employee.position}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-300/70 bg-white/60 px-3 py-2 text-center">
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Уровень
                </div>
                <div className="text-lg font-extrabold text-slate-900">
                  {employee.accessLevel}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default Employees;
