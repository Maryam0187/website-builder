"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";

export default function PasswordField({
  className = "",
  wrapperClassName = "",
  defaultVisible = false,
  id,
  style,
  disabled,
  ...props
}) {
  const [visible, setVisible] = useState(defaultVisible);
  const autoId = useId();
  const inputId = id || autoId;
  const rootRef = useRef(null);
  const inputRef = useRef(null);

  useLayoutEffect(() => {
    const input = inputRef.current;
    const root = rootRef.current;
    if (!input || !root) return;
    const background = getComputedStyle(input).backgroundColor;
    if (background && background !== "transparent" && background !== "rgba(0, 0, 0, 0)") {
      root.style.setProperty("--password-bg", background);
    }
  }, [className]);

  return (
    <div ref={rootRef} className={`password-field relative ${wrapperClassName}`.trim()}>
      <input
        {...props}
        ref={inputRef}
        id={inputId}
        disabled={disabled}
        type={visible ? "text" : "password"}
        className={className}
        style={{ ...style, paddingRight: "2.75rem" }}
      />
      <button
        type="button"
        disabled={disabled}
        className="absolute inset-y-0 right-0 z-10 flex w-11 items-center justify-center rounded-r-xl text-blue-200/80 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/50 disabled:pointer-events-none disabled:opacity-40"
        style={{ backgroundColor: "var(--password-bg, #07122a)" }}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        aria-controls={inputId}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? <EyeOffIcon /> : <EyeIcon />}
      </button>
    </div>
  );
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="2.6" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M3 3.5 21 20.5" strokeLinecap="round" />
      <path d="M10.5 10.7a2.6 2.6 0 0 0 3.6 3.6" strokeLinecap="round" />
      <path d="M9.6 5.8A11 11 0 0 1 12 5.5c6.4 0 10 6.5 10 6.5a18 18 0 0 1-3.4 4.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.2 6.7C3.7 8.4 2 12 2 12s3.6 6.5 10 6.5c1.5 0 2.9-.3 4.1-.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
