import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { exportAccessLogCsv } from "../utils/auditLog";

function Home() {
  const dockRef = useRef(null);
  const itemRefs = useRef([]);
  const [mouseX, setMouseX] = useState(null);

  const dockItems = [
    {
      id: "face",
      label: "Вход по лицу",
      type: "link",
      to: "/user-select",
      primary: true,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
          <path
            d="M7 4H5a1 1 0 0 0-1 1v2M17 4h2a1 1 0 0 1 1 1v2M7 20H5a1 1 0 0 1-1-1v-2M17 20h2a1 1 0 0 0 1-1v-2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M8.5 10.5a1.5 1.5 0 1 0 0-3M15.5 10.5a1.5 1.5 0 1 0 0-3M9 14c1 .8 2 .8 3 .8s2 0 3-.8"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      ),
    },
    {
      id: "nfc",
      label: "Вход по NFC",
      type: "link",
      to: "/nfc",
      primary: true,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
          <rect
            x="5"
            y="4"
            width="10"
            height="16"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M15 8c2 2 2 6 0 8M18 6c3 3 3 9 0 12"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      ),
    },
    {
      id: "analytics",
      label: "Журнал",
      type: "link",
      to: "/journal",
      primary: true,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
          <path
            d="M4 6h16M4 12h16M4 18h10"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="18" cy="18" r="2" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      ),
    },
    {
      id: "context",
      label: "Аналитика",
      type: "link",
      to: "/analytics",
      primary: true,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
          <path
            d="M12 3v6M12 15v6M3 12h6M15 12h6"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="12" cy="12" r="3.5" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      ),
    },
    {
      id: "time-tracking",
      label: "Рабочее время",
      type: "link",
      to: "/time-tracking",
      primary: true,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
          <circle
            cx="12"
            cy="12"
            r="7.5"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M12 8v4l2.5 2.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8 3.5h8"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      ),
    },
    {
      id: "export",
      label: "Выгрузка",
      type: "button",
      onClick: () => exportAccessLogCsv(),
      primary: true,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
          <rect
            x="5"
            y="4"
            width="14"
            height="16"
            rx="3"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M8 8h8M8 12h6M8 16h5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      ),
    },
  ];

  const getScale = (index) => {
    if (mouseX == null) {
      return 1;
    }
    const el = itemRefs.current[index];
    if (!el) {
      return 1;
    }
    const rect = el.getBoundingClientRect();
    const isHover =
      mouseX >= rect.left && mouseX <= rect.right && rect.width > 0;
    return isHover ? 1.7 : 1;
  };

  return (
    <div className="py-16 md:py-24">
      <div className="mx-auto max-w-5xl">
        <div className="glass-card relative rounded-3xl px-6 py-12 text-center md:px-12">
          <Link
            to="/employees"
            className="dock-item absolute right-5 top-5 flex h-12 w-12 items-center justify-center rounded-2xl"
            title="Сотрудники"
          >
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
              <path
                d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM16 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM3.5 19c.7-3 2.4-5 4.5-5s3.8 2 4.5 5M13.5 19c.4-2.1 1.5-3.5 2.9-3.5 1.5 0 2.7 1.4 3.1 3.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </Link>
          <h1 className="block text-4xl tracking-tight font-extrabold text-gray-900 sm:text-5xl md:text-6xl">
             Фролов Д. В.
          </h1>
          <h1 className="block text-4xl tracking-tight font-extrabold text-gray-900 sm:text-5xl md:text-6xl">
            Выпускная квалификационная работа на тему:
          </h1>
          <p className="mt-6 text-md text-slate-600 max-w-3xl mx-4 md:mx-16 lg:mx-auto">
            Разработка мультимодальной системы контроля доступа, учета рабочей силы и аналитики на строительных объектах с использованием распределенной edge-архитектуры
          </p>
          <div className="mt-12 flex justify-center">
            <div
              ref={dockRef}
              onMouseMove={(event) => setMouseX(event.clientX)}
              onMouseLeave={() => setMouseX(null)}
              className="glass-card inline-flex items-end gap-8 rounded-3xl px-8 py-7"
            >
              {dockItems.map((item, index) => {
                const scale = getScale(index);
                const lift = (scale - 1) * 10;
                const commonClass =
                  "dock-item flex h-16 w-16 flex-col items-center justify-center gap-2 rounded-2xl text-[11px] font-semibold tracking-tight transition-transform duration-150 ease-out";
                const className = item.primary
                  ? `${commonClass} dock-item-primary`
                  : commonClass;

                const style = {
                  transform: `translateY(-${lift}px) scale(${scale})`,
                };

                if (item.type === "link") {
                  return (
                    <div
                      key={item.id}
                      className="dock-slot flex w-16 items-end justify-center"
                    >
                      <Link
                        to={item.to}
                        ref={(el) => (itemRefs.current[index] = el)}
                        className={className}
                        style={style}
                      >
                        {item.icon}
                      </Link>
                    </div>
                  );
                }

                return (
                  <div
                    key={item.id}
                    className="dock-slot flex w-16 items-end justify-center"
                  >
                    <button
                      ref={(el) => (itemRefs.current[index] = el)}
                      type="button"
                      onClick={item.onClick}
                      className={className}
                      style={style}
                    >
                      {item.icon}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-8 text-xs font-semibold text-slate-500">
            {dockItems.map((item) => (
              <span key={`${item.id}-label`} className="w-16 text-center">
                {item.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Home;
