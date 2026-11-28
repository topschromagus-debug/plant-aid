import { useState } from 'react';

/** Initials from the name; falls back to the email's first letter, then "U". */
function getInitials(name = '', email = '') {
  const fromName = name.trim().split(/\s+/).filter(Boolean).map((n) => n[0]).join('').slice(0, 2);
  return (fromName || email.trim()[0] || 'U').toUpperCase();
}

// Inner image: remembers which URL failed, so a new photoURL gets a fresh try
// and a broken one never shows the browser's broken-image icon.
function Photo({ src, alt, onFail }) {
  return (
    <img
      src={src}
      alt={alt}
      className="w-full h-full object-cover"
      referrerPolicy="no-referrer"   // Google/GitHub avatar hosts often reject requests with a referrer
      onError={() => onFail(src)}
    />
  );
}

/**
 * Round/square avatar that never shows a broken image.
 * Pass className for the size/shape/background, textClassName for the initials.
 */
export default function SafeAvatar({
  photoURL,
  name = '',
  email = '',
  className = 'w-10 h-10 rounded-full bg-emerald-100',
  textClassName = 'text-sm font-extrabold text-emerald-700',
}) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showPhoto = photoURL && photoURL !== failedSrc;

  return (
    <div className={`${className} flex items-center justify-center overflow-hidden shrink-0`}>
      {showPhoto
        ? <Photo src={photoURL} alt={name || email || 'Avatar'} onFail={setFailedSrc} />
        : <span className={textClassName}>{getInitials(name, email)}</span>}
    </div>
  );
}
