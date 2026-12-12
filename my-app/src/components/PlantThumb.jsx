import { useState } from 'react';
import { IoLeaf } from 'react-icons/io5';

// Plant photo with a local icon placeholder, used when there is no image URL or the image fails to load.
// No external placeholder host, and no broken-image alt text (the plant name is always shown beside it).
export default function PlantThumb({ src, className = 'h-14 w-14 rounded-xl', iconClassName = 'text-2xl' }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = !!src && failedSrc !== src;
  return (
    <div className={`flex-shrink-0 overflow-hidden bg-emerald-50 flex items-center justify-center ${className}`}>
      {showImage ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover"
        />
      ) : (
        <IoLeaf className={`text-emerald-600 ${iconClassName}`} aria-hidden="true" />
      )}
    </div>
  );
}
