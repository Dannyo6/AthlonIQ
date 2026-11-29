import React, { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  glow?: "lime" | "emerald" | "none";
  hoverEffect?: boolean;
  spotlight?: boolean;
}

export const Card: React.FC<CardProps> = ({
  className,
  glow = "none",
  hoverEffect = false,
  spotlight = false,
  onMouseMove,
  children,
  ...props
}) => {
  const prefersReduced = usePrefersReducedMotion();
  const rafRef = useRef<number | null>(null);
  const pendingSpotRef = useRef<{ target: HTMLDivElement; clientX: number; clientY: number } | null>(
    null
  );
  const glowStyles = {
    none: "",
    lime: "shadow-glow-lime border-athloniq-lime/40",
    emerald: "shadow-glow-emerald border-athloniq-emerald/40",
  }[glow];

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      pendingSpotRef.current = null;
    };
  }, []);

  const applySpot = (target: HTMLDivElement, clientX: number, clientY: number) => {
    const rect = target.getBoundingClientRect();
    target.style.setProperty("--card-spot-x", `${clientX - rect.left}px`);
    target.style.setProperty("--card-spot-y", `${clientY - rect.top}px`);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (spotlight && !prefersReduced) {
      const target = e.currentTarget;
      const clientX = e.clientX;
      const clientY = e.clientY;
      if (rafRef.current === null) {
        applySpot(target, clientX, clientY);
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = null;
          if (pendingSpotRef.current) {
            const { target: t, clientX: x, clientY: y } = pendingSpotRef.current;
            pendingSpotRef.current = null;
            applySpot(t, x, y);
          }
        });
      } else {
        pendingSpotRef.current = { target, clientX, clientY };
      }
    }
    onMouseMove?.(e);
  };

  return (
    <div
      onMouseMove={spotlight || onMouseMove ? handleMouseMove : undefined}
      className={cn(
        "surface-card rounded-2xl p-6 transition-[transform,opacity,border-color] duration-150 text-slate-100",
        hoverEffect && "surface-hover",
        spotlight && "card-spotlight",
        glowStyles,
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};
