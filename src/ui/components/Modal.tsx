import { useEffect, useRef, type ReactNode } from "react";
export function Modal({
  title,
  onClose,
  children,
  className = "",
  footerLabel = "THIẾT LẬP TÁC CHIẾN",
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  footerLabel?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const dialog = ref.current!;
    dialog.querySelector<HTMLElement>("button,input,select")?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.code === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
      if (event.code === "Tab") {
        const elements = [
          ...dialog.querySelectorAll<HTMLElement>(
            'button,input,select,[tabindex="0"]',
          ),
        ].filter((el) => !el.hasAttribute("disabled"));
        const first = elements[0],
          last = elements.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("keydown", key, true);
      previous?.focus();
    };
  }, [onClose]);
  return (
    <div
      className="modal-scrim"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`settings-panel ${className}`}
      >
        <header className="interface-panel-header">
          <div>
            <span className="interface-overline">
              SALTLINE / TRUNG TÂM TÁC CHIẾN
            </span>
            <h2>{title}</h2>
          </div>
          <button
            className="close-button"
            aria-label="Đóng cửa sổ"
            onClick={onClose}
          >
            ×
          </button>
        </header>
        {children}
        <footer className="interface-panel-footer">
          <span>{footerLabel}</span>
          <button onClick={onClose}>
            <kbd>ESC</kbd> Đóng
          </button>
        </footer>
      </div>
    </div>
  );
}
