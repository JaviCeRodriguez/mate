import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export function ComposerPopover({
  id,
  label,
  open,
  onToggle,
  onClose,
  trigger,
  children,
  className = "",
  disabled = false,
  placement = "above",
}: {
  id: string;
  label: string;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  trigger: ReactNode;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  placement?: "above" | "below";
}) {
  const root = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const trigger = triggerRef.current?.getBoundingClientRect();
      const panel = panelRef.current?.getBoundingClientRect();
      if (!trigger || !panel) return;
      const roomBelow = window.innerHeight - trigger.bottom - 12;
      const roomAbove = trigger.top - 12;
      const below =
        placement === "below"
          ? roomBelow >= panel.height || roomBelow > roomAbove
          : roomAbove < panel.height && roomBelow > roomAbove;
      const top = Math.max(
        8,
        Math.min(
          window.innerHeight - panel.height - 8,
          below ? trigger.bottom + 7 : trigger.top - panel.height - 7,
        ),
      );
      const left = Math.max(
        8,
        Math.min(window.innerWidth - panel.width - 8, trigger.left),
      );
      setPosition((old) =>
        old.top === top && old.left === left ? old : { top, left },
      );
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  });
  useEffect(() => {
    if (!open) return;
    const pointer = (event: PointerEvent) => {
      if (
        !root.current?.contains(event.target as Node) &&
        !panelRef.current?.contains(event.target as Node)
      )
        onClose();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", pointer);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", pointer);
      document.removeEventListener("keydown", key, true);
    };
  }, [open, onClose]);
  return (
    <div className={`composer-popover ${className}`} ref={root}>
      <button
        ref={triggerRef}
        type="button"
        className="composer-trigger"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={onToggle}
      >
        {trigger}
      </button>
      {open &&
        createPortal(
          <div
            ref={panelRef}
            className={`composer-popover-panel ${className}`}
            id={id}
            role="dialog"
            aria-label={label}
            style={position}
          >
            {children}
          </div>,
          document.body,
        )}
    </div>
  );
}
