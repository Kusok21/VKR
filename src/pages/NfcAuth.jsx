import React, { useEffect, useMemo } from "react";
import AuthNfc from "../assets/images/auth-nfc.svg";
import { useNavigate } from "react-router-dom";
import { appendAccessLog, getAccessLevelById } from "../utils/auditLog";
import { employees, getPositionById } from "../data/employees";

const accounts = employees;

const keyMap = [
  { key: "y", label: "Y", index: 0 },
  { key: "u", label: "U", index: 1 },
  { key: "i", label: "I", index: 2 },
  { key: "o", label: "O", index: 3 },
  { key: "p", label: "P", index: 4 },
];

function NfcAuth() {
  const navigate = useNavigate();
  const keyToAccount = useMemo(() => {
    return keyMap.reduce((acc, item) => {
      acc[item.key] = accounts[item.index];
      return acc;
    }, {});
  }, []);

  const grantAccess = (account) => {
    localStorage.setItem(
      "faceAuth",
      JSON.stringify({ status: true, account })
    );
    appendAccessLog({
      accountId: account?.id || "unknown",
      method: "NFC",
      fullName: account?.fullName || "Unknown",
      position: getPositionById(account?.id),
      result: "SUCCESS",
      accessPoint: Math.random() > 0.5 ? "КПП-1" : "КПП-2",
      accessLevel: getAccessLevelById(account?.id),
      device: "NFC ACR122U",
    });
    navigate("/protected", { replace: true });
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      const key = event.key.toLowerCase();
      if (!keyToAccount[key]) {
        return;
      }
      const account = keyToAccount[key];
      grantAccess(account);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [keyToAccount, navigate]);

  return (
    <div className="mx-auto flex h-full max-w-[820px] flex-col items-center justify-center">
      <div className="glass-card w-full rounded-3xl px-6 py-10 text-center md:px-12">
        <h2 className="text-center text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl">
          Поднесите NFC‑карту к считывателю
        </h2>
        <img
          alt="nfc-auth"
          src={AuthNfc}
          className="mx-auto mt-6 object-cover h-[240px] w-auto"
        />
        <div className="glass-card mx-auto mt-6 w-full max-w-md rounded-2xl p-5 text-center text-sm text-slate-500">
          Ожидание карты...
        </div>
      </div>
    </div>
  );
}

export default NfcAuth;
