"use client";

type SparkMarkProps = { size?: number; variant?: "dark" | "light"; className?: string };

export default function SparkMark({ size = 34, variant = "dark", className }: SparkMarkProps) {
  const ink = variant === "light" ? "#E8C477" : "#21180D";
  const core = variant === "light" ? "#F4DDAA" : "#35220B";
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path d="M32 4.5 39.2 24.8 59.5 32 39.2 39.2 32 59.5 24.8 39.2 4.5 32 24.8 24.8 32 4.5Z" stroke={ink} strokeWidth="2.7" strokeLinejoin="round" />
      <path d="M32 18.5 36.6 27.4 45.5 32 36.6 36.6 32 45.5 27.4 36.6 18.5 32 27.4 27.4 32 18.5Z" fill={core} />
      <circle cx="51.5" cy="12.5" r="3.5" fill="#A78BFA" />
    </svg>
  );
}
