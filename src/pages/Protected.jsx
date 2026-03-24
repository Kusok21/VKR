import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

function Protected() {
  const [account, setAccount] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!localStorage.getItem("faceAuth")) {
      navigate("/login");
    }

    const { account } = JSON.parse(localStorage.getItem("faceAuth"));
    setAccount(account);
  }, []);

  if (!account) {
    return null;
  }

  return (
    <div className="py-16 md:py-24">
      <div className="mx-auto max-w-4xl">
        <div className="glass-card rounded-3xl px-6 py-12 text-center md:px-12">
          <h2 className="text-center text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl mb-8">
            Вы успешно зарегестрировались!
          </h2>
          <img
            className="mx-auto mb-8 object-cover h-48 w-48 rounded-full"
            src={
              account?.type === "CUSTOM"
                ? account.picture
                : // : import.meta.env.DEV
                  // ? `/temp-accounts/${account.picture}`
                  // : `/react-face-auth/temp-accounts/${account.picture}`
                  `/temp-accounts/${account.picture}`
            }
            alt={account.fullName}
          />
          <h1
            className="block text-4xl tracking-tight font-extrabold text-gray-900 sm:text-5xl md:text-6xl"
            style={{
              lineHeight: "1.5",
            }}
          >
            {account?.fullName}
          </h1>
          <div
            onClick={() => {
              localStorage.removeItem("faceAuth");
              navigate("/");
            }}
            className="dock-action flex h-20 w-20 flex-col items-center justify-center rounded-2xl text-[11px] font-semibold tracking-tight mt-10 mx-auto cursor-pointer z-10"
          >
            <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
              <path
                d="M15 12H8M12 6l-4 6 4 6M16 5h3a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-3"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Выход
          </div>
        </div>
      </div>
    </div>
  );
}

export default Protected;
