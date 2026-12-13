"use client";

import { Lottie } from "lottie-react";

export function LottieAuthPanel({
  animationPath,
  title,
  subtitle,
}: {
  animationPath: "/animations/Login.json" | "/animations/Signup.json";
  title: string;
  subtitle: string;
}) {
  return (
    <div className="relative hidden flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-blue-800 via-blue-600 to-cyan-500 p-8 text-center text-white dark:from-slate-900 dark:via-blue-950 dark:to-cyan-900 lg:flex">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.2),transparent_55%)]" />
      <div className="relative w-full max-w-xs">
        <Lottie src={animationPath} autoplay loop className="h-64 w-full drop-shadow-xl" />
      </div>
      <div className="relative mt-4 max-w-sm space-y-2">
        <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
        <p className="text-sm leading-6 text-blue-100">{subtitle}</p>
      </div>
    </div>
  );
}
