export type ProfileFeedback = { error?: string; success?: string };

export function FeedbackMessage({ error, success }: ProfileFeedback) {
  if (error) return <p role="alert">{error}</p>;
  return success ? <output>{success}</output> : null;
}
