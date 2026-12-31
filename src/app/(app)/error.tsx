'use client';
export default function ErrorScreen({ reset }: { reset: () => void }) {
  return (
    <div className="card mx-auto max-w-md text-center">
      <p className="mb-3">Something went wrong. / មានបញ្ហាកើតឡើង</p>
      <button className="btn" onClick={reset}>Try again</button>
    </div>
  );
}
