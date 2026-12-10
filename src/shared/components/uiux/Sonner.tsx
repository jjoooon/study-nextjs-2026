/*
 * COPYRIGHT (c) 2026 All rights reserved by HANWHA General Insurance.
 */
'use client';

import { AlertCircle, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { Toaster as Sonner, toast } from 'sonner';
import { cn } from '@/shared/lib/shadcn/utils';
import { InfoToastIcon, CloseIcon } from '@icons';

type ToasterProps = React.ComponentProps<typeof Sonner>;

const LIGHT_TYPE_CLASSES = [
  '[&>li]:bg-white! [&>li]:border-[var(--color-gray-30)]! [&>li]:text-[var(--color-gray-100)]! [&>li_[data-close-button]]:text-[var(--color-gray-60)]!',
  "[&>li[data-type='info']]:bg-[var(--color-information-5)]! [&>li[data-type='info']]:border-[var(--color-information-50)]! [&>li[data-type='info']_[data-close-button]]:text-[var(--color-information-60)]!",
  "[&>li[data-type='loading']]:bg-[var(--color-information-5)]! [&>li[data-type='loading']]:border-[var(--color-information-50)]! [&>li[data-type='loading']_[data-close-button]]:text-[var(--color-information-60)]!",
  "[&>li[data-type='success']]:bg-[var(--color-success-5)]! [&>li[data-type='success']]:border-[var(--color-success-50)]! [&>li[data-type='success']_[data-close-button]]:text-[var(--color-success-60)]!",
  "[&>li[data-type='warning']]:bg-[var(--color-warning-5)]! [&>li[data-type='warning']]:border-[var(--color-warning-50)]! [&>li[data-type='warning']_[data-close-button]]:text-[var(--color-warning-60)]!",
  "[&>li[data-type='error']]:bg-[var(--color-danger-5)]! [&>li[data-type='error']]:border-[var(--color-danger-50)]! [&>li[data-type='error']_[data-close-button]]:text-[var(--color-danger-60)]!",
].join(' ');

const DARK_TYPE_CLASSES = [
  '[&>li]:bg-[var(--color-gray-90)]! [&>li]:border-[var(--color-gray-90)]! [&>li]:text-white! [&>li_[data-description]]:text-white/90! [&>li_[data-close-button]]:text-white!',
  "[&>li[data-type='info']]:bg-[var(--color-information-60)]! [&>li[data-type='info']]:border-[var(--color-information-60)]!",
  "[&>li[data-type='loading']]:bg-[var(--color-information-60)]! [&>li[data-type='loading']]:border-[var(--color-information-60)]!",
  "[&>li[data-type='success']]:bg-[var(--color-success-60)]! [&>li[data-type='success']]:border-[var(--color-success-60)]!",
  "[&>li[data-type='warning']]:bg-[var(--color-warning-60)]! [&>li[data-type='warning']]:border-[var(--color-warning-60)]!",
  "[&>li[data-type='error']]:bg-[var(--color-danger-60)]! [&>li[data-type='error']]:border-[var(--color-danger-60)]!",
].join(' ');

const Toaster = ({ theme = 'light', className, toastOptions, icons, duration = 3000, ...props }: ToasterProps) => {
  const isDark = theme === 'dark';

  return (
    <Sonner
      theme={theme}
      className={cn(
        'cp-sonner toaster group pointer-events-auto gap-1 [&>li]:!min-w-[32.6rem] [&>li]:!w-full [&>li]:!max-2-[50rem] [&>li]:tracking-[-0.05rem] [&>li]:border! [&>li]:shadow-lg! [&>li]:text-[1.4rem]! [&>li]:py-2! [&>li]:px-2.5! [&_[data-sonner-toast]]:relative [&_[data-close-button]]:!absolute [&_[data-close-button]]:!right-[0] [&_[data-close-button]]:!left-auto [&_[data-close-button]]:!top-[2.5rem] [&_[data-close-button]]:bg-transparent! [&_[data-close-button]]:border-0! [&>li]:flex [&>li]:items-start! [&_[data-icon]]:!ml-0 [&_[data-icon]]:!mt-[0.5rem]! [&>li]:pr-[3rem]!',
        isDark ? DARK_TYPE_CLASSES : LIGHT_TYPE_CLASSES,
        className
      )}
      closeButton={true}
      duration={duration}
      toastOptions={{
        duration,
        ...toastOptions,
        classNames: {
          toast:
            'border group toast shadow-lg [&[data-visible=true]]:[animation:sonner-toast-in_220ms_ease-out] [&[data-removed=true]]:[animation:sonner-toast-out_180ms_ease-in_forwards]',
          description: '',
          actionButton: 'group-[.toast]:bg-primary ',
          cancelButton: 'group-[.toast]:bg-muted',
          icon: 'translate-y-[0.2rem] w-[2rem] h-[2rem]',
          closeButton:
            'absolute top-1/2 right-2 -translate-y-1/2 border-none bg-transparent shadow-none p-0 m-0 w-auto h-auto flex items-center justify-center transition focus:outline-none',
          ...toastOptions?.classNames,
        },
      }}
      icons={{
        info: (
          <InfoToastIcon
            color={isDark ? '#ffffff' : 'var(--color-information-60)'}
            color2={!isDark ? '#ffffff' : 'var(--color-information-60)'}
          />
        ),
        success: (
          <CheckCircle2 className="w-[1.8rem] h-[1.8rem]" color={isDark ? '#ffffff' : 'var(--color-success-60)'} />
        ),
        warning: (
          <AlertTriangle className="w-[1.8rem] h-[1.8rem]" color={isDark ? '#ffffff' : 'var(--color-warning-60)'} />
        ),
        error: <AlertCircle className="w-[1.8rem] h-[1.8rem]" color={isDark ? '#ffffff' : 'var(--color-danger-60)'} />,
        loading: (
          <Loader2
            className="w-[1.8rem] h-[1.8rem] animate-spin"
            color={isDark ? '#ffffff' : 'var(--color-information-60)'}
          />
        ),
        close: <CloseIcon className="w-[1.2rem] h-[1.2rem] transition" color="currentColor" />,
        ...icons,
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
