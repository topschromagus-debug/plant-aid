export default function VideoSkeleton({ count = 3, compact = false }) {
  return (
    <div
      className={`flex gap-3 overflow-hidden sm:grid ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'}`}
      aria-hidden="true"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="w-[75%] shrink-0 sm:w-auto animate-pulse">
          <div className="aspect-video rounded-2xl bg-[#e8f8f1] dark:bg-zinc-800" />
          <div className="h-3.5 bg-[#e8f8f1] dark:bg-zinc-800 rounded mt-3 w-5/6" />
          <div className="h-3 bg-[#e8f8f1] dark:bg-zinc-800 rounded mt-2 w-1/3" />
        </div>
      ))}
    </div>
  );
}
