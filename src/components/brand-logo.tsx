import React from 'react'
import Image from 'next/image'
import { cn } from '@/lib/utils'

type BrandLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

interface BrandLogoProps {
  size?: BrandLogoSize
  className?: string
  alt?: string
}

const SIZE_CLASSES: Record<BrandLogoSize, { className: string; width: number; height: number }> = {
  xs: { className: 'h-7 w-auto', width: 45, height: 28 },
  sm: { className: 'h-9 w-auto', width: 58, height: 36 },
  md: { className: 'h-11 w-auto', width: 71, height: 44 },
  lg: { className: 'h-12 w-auto', width: 77, height: 48 },
  xl: { className: 'h-16 w-auto', width: 103, height: 64 },
}

/**
 * Hakim brand logo rendered directly from /logo.png (596x370 tightly cropped).
 */
export function BrandLogo({
  size = 'md',
  className,
  alt = 'لوگوی حکیم',
}: BrandLogoProps) {
  const { className: sizeClass, width, height } = SIZE_CLASSES[size]

  return (
    <Image
      src="/logo.png"
      alt={alt}
      width={width}
      height={height}
      className={cn('object-contain shrink-0', sizeClass, className)}
      priority={size === 'md' || size === 'lg'}
    />
  )
}
