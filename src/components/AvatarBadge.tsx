import React, { useState } from 'react';

interface AvatarBadgeProps {
  name?: string | null;
  src?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
};

function getInitials(name?: string | null): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'HC';
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export const AvatarBadge: React.FC<AvatarBadgeProps> = ({
  name,
  src,
  size = 'sm',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(src) && !imgFailed;

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full overflow-hidden shrink-0 border border-[var(--color-paper-border)] bg-[var(--color-olive-soft)] text-[var(--color-olive-dark)] font-semibold select-none ${SIZE_CLASSES[size]} ${className}`}
      title={name || 'Profile photo'}
    >
      {showImage ? (
        <img
          src={src as string}
          alt={name ? `${name}'s photo` : 'Profile photo'}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{getInitials(name)}</span>
      )}
    </span>
  );
};
