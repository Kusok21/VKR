import { RadioGroup } from "@headlessui/react";

function User({ user, type }) {
  return (
    <RadioGroup.Option
      key={user.id}
      value={user}
      className={({ checked }) =>
        `${
          checked
            ? "glass-card ring-2 ring-sky-300 text-slate-900"
            : "glass-card text-slate-700"
        } relative flex cursor-pointer rounded-2xl px-5 py-4 focus:outline-none`
      }
    >
      {({ checked }) => (
        <div className="flex w-full items-center justify-between">
          <div className="flex items-center">
            <div className="text-sm">
              <RadioGroup.Label
                as="div"
                className={`flex items-center gap-x-6 font-medium ${
                  checked ? "text-slate-900" : "text-slate-900"
                }`}
              >
                <img
                  className="object-cover h-10 w-10 rounded-full"
                  src={
                    type === "CUSTOM"
                      ? user.picture
                      : // : import.meta.env.DEV
                        // ? `/temp-accounts/${user.picture}`
                        // : `/react-face-auth/temp-accounts/${user.picture}`
                        `/temp-accounts/${user.picture}`
                  }
                  alt={user.fullName}
                />
                <span className="flex flex-col text-left">
                  <span>{user.fullName}</span>
                  {user.position && (
                    <span className="text-xs font-semibold text-slate-500">
                      {user.position}
                    </span>
                  )}
                </span>
              </RadioGroup.Label>
            </div>
          </div>
          {checked && (
            <div className="shrink-0 text-white">
              <CheckIcon className="h-6 w-6" />
            </div>
          )}
        </div>
      )}
    </RadioGroup.Option>
  );
}

function CheckIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <circle cx={12} cy={12} r={12} fill="#fff" opacity="0.2" />
      <path
        d="M7 13l3 3 7-7"
        stroke="#fff"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default User;
