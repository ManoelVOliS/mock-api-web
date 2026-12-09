"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
  dotClassName?: string;
  labelClassName?: string;
}

interface CustomSelectProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  menuClassName?: string;
  triggerClassName?: string;
  size?: "sm" | "md";
}

export default function CustomSelect({
  value,
  options,
  onChange,
  placeholder = "Selecionar",
  className = "",
  menuClassName = "min-w-[160px]",
  triggerClassName = "",
  size = "md",
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const selected = options.find((o) => o.value === value) || null;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const heightClass = size === "sm" ? "h-7 px-2 text-xs" : "h-9 px-2.5 text-xs";

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full inline-flex items-center justify-between gap-2 rounded-md border border-zinc-800 bg-zinc-900/90 hover:border-zinc-700 hover:bg-zinc-900 transition-colors cursor-pointer focus:border-zinc-600 focus:outline-none ${heightClass} ${triggerClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          {selected?.dotClassName && (
            <span
              className={`h-1.5 w-1.5 rounded-full shrink-0 ${selected.dotClassName}`}
            />
          )}
          <span
            className={`truncate ${
              selected?.labelClassName || "text-zinc-100"
            }`}
          >
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-zinc-500 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180 text-zinc-300" : ""
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.13, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute left-0 mt-1.5 z-50 rounded-lg border border-zinc-800 bg-zinc-950/95 backdrop-blur-md shadow-2xl p-1 max-h-64 overflow-y-auto ${menuClassName}`}
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-zinc-800/80 text-zinc-100"
                      : "text-zinc-300 hover:bg-zinc-900 hover:text-zinc-100"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {opt.dotClassName && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full shrink-0 ${opt.dotClassName}`}
                      />
                    )}
                    <span
                      className={`truncate ${opt.labelClassName || ""}`}
                    >
                      {opt.label}
                    </span>
                    {opt.sublabel && (
                      <span className="text-[11px] text-zinc-500 truncate">
                        {opt.sublabel}
                      </span>
                    )}
                  </span>
                  {isSelected && (
                    <Check className="h-3.5 w-3.5 text-zinc-300 shrink-0" />
                  )}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
