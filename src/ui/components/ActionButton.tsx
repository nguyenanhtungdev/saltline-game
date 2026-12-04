import type { ButtonHTMLAttributes } from "react";
export function ActionButton({
  primary = false,
  children,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return (
    <button
      {...props}
      className={`action-button ${primary ? "action-primary" : ""} ${className}`}
    >
      {children}
      <span className="action-indicator" aria-hidden="true" />
    </button>
  );
}
