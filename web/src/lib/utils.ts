/**
 * shadcn/ui가 쓰는 클래스 합치기 도구.
 * clsx: 조건부 클래스(cn('a', ok && 'b'))를 글자로 합친다.
 * twMerge: 'px-2'와 'px-4'처럼 겹치는 Tailwind 클래스는 뒤의 것만 남긴다.
 */
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Tailwind 클래스 합치기 (뒤에 온 클래스가 이긴다) */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
