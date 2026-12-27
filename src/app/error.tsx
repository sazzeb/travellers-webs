'use client';

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="container section empty-state">
      <h1>A little detour.</h1>
      <p className="muted my-6">
        Something interrupted this page. Your saved plans are still in your browser.
      </p>
      <button className="button" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
