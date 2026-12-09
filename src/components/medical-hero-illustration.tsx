'use client'

import React from 'react'
import Image from 'next/image'

/**
 * 3D floating Hakim logo for the landing page hero section.
 */
export function MedicalHeroIllustration() {
  return (
    <div className="relative w-full max-w-sm sm:max-w-md mx-auto select-none pt-1 pb-1 lg:py-2">
      {/* Ambient emerald glow behind the floating logo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 rounded-full bg-emerald-500/15 dark:bg-emerald-400/10 blur-3xl"
      />

      {/* 3D perspective stage */}
      <div className="hakim-3d-stage relative flex flex-col items-center justify-center">
        <div className="hakim-3d-float relative w-64 sm:w-80 lg:w-96 aspect-square transition-transform duration-300 ease-out hover:scale-[1.03]">
          {/* Subtle back-extrusion layer for 3D depth */}
          <Image
            src="/hakim-hero-logo.png"
            alt=""
            width={1024}
            height={1024}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full object-contain [transform:translateZ(-10px)] opacity-35 brightness-75 saturate-150"
          />

          {/* Main transparent PNG logo */}
          <Image
            src="/hakim-hero-logo.png"
            alt="لوگوی حکیم"
            width={1024}
            height={1024}
            priority
            className="relative w-full h-full object-contain [transform:translateZ(10px)] drop-shadow-[0_20px_28px_rgba(16,185,129,0.22)] dark:drop-shadow-[0_20px_32px_rgba(34,197,94,0.25)]"
          />
        </div>

        {/* Synchronized floating ground shadow */}
        <div
          aria-hidden="true"
          className="hakim-3d-shadow -mt-4 sm:-mt-5 lg:-mt-4 h-4 w-44 sm:w-56 lg:w-64 rounded-full bg-emerald-950/15 dark:bg-emerald-400/15 blur-lg"
        />
      </div>
    </div>
  )
}
