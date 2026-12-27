import { SectionCard } from './section-controls';
import { supportTopics } from './support-api';
import { type SupportRequestsProps, useSupportRequests } from './use-support-requests';

const formatMessageDate = (stamp: string) =>
  new Date(stamp).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function SupportRequests(props: SupportRequestsProps) {
  const { draft } = props;
  const {
    page,
    loading,
    loadError,
    topic,
    setTopic,
    subject,
    setSubject,
    editedBody,
    setBody,
    body,
    expanded,
    setExpanded,
    replies,
    setReplies,
    sending,
    error,
    notice,
    busy,
    refresh,
    submit,
  } = useSupportRequests(props);
  return (
    <>
      <div id="contact-support" tabIndex={-1}>
        <SectionCard title="Contact support">
          <p>Send a private message. Replies appear in My requests.</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void submit('create');
            }}
          >
            <label>
              Topic
              <select
                required
                value={topic}
                disabled={sending}
                onChange={(event) => setTopic(event.target.value as keyof typeof supportTopics)}
              >
                <option value="">Choose a topic</option>
                {Object.entries(supportTopics).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Subject
              <input
                required
                minLength={3}
                maxLength={100}
                placeholder="Briefly describe the issue"
                value={subject}
                disabled={sending}
                onChange={(event) => setSubject(event.target.value)}
              />
            </label>
            {draft && editedBody === undefined && (
              <small>Unsent draft from this browser. Review it before sending.</small>
            )}
            <label>
              What happened?
              <textarea
                rows={4}
                value={body}
                required
                maxLength={2000}
                disabled={sending}
                placeholder="What did you try? Include any error message."
                onChange={(event) => setBody(event.target.value)}
              />
            </label>
            <small>
              Don’t include passwords, card details, sign-in codes or eSIM activation codes.
            </small>
            {error?.id === '' && <p role="alert">{error.message}</p>}
            <button
              className="help-primary"
              disabled={
                busy || !topic || subject.trim().length < 3 || !body.trim() || body.length > 2000
              }
            >
              Send request
            </button>
          </form>
          {notice && <p role="status">{notice}</p>}
        </SectionCard>
      </div>
      <SectionCard
        title="My requests"
        action={
          <button className="help-link" disabled={busy} onClick={() => refresh()}>
            Refresh
          </button>
        }
      >
        {loading ? (
          <p role="status">Loading requests…</p>
        ) : loadError ? (
          <p role="alert">
            {loadError}{' '}
            <button className="help-link" disabled={busy} onClick={() => refresh()}>
              Try again
            </button>
          </p>
        ) : (
          !page.requests.length && <p>No requests yet. Your conversations will appear here.</p>
        )}
        {page.requests.map((ticket) => {
          const { id, status } = ticket;
          const reply = replies[id] ?? '';
          return (
            <div className="help-ticket" key={id}>
              <button
                aria-expanded={expanded === id}
                disabled={sending}
                onClick={() => setExpanded(expanded === id ? '' : id)}
              >
                <strong>{ticket.subject}</strong>
                <span>{status}</span>
                <small>
                  {supportTopics[ticket.topic]} · {formatMessageDate(ticket.updated_at)}
                </small>
              </button>
              {expanded === id && (
                <>
                  <small>Request #{id.slice(0, 8).toUpperCase()}</small>
                  {ticket.messages.map((item) => (
                    <div key={item.id} className="help-message">
                      <strong>{item.author === 'support' ? 'TravelWise support' : 'You'}</strong>
                      <small>{formatMessageDate(item.sent_at)}</small>
                      <p>{item.body}</p>
                    </div>
                  ))}
                  {status !== 'resolved' && (
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        void submit('reply', id);
                      }}
                    >
                      <label>
                        Add a reply
                        <textarea
                          required
                          rows={3}
                          maxLength={2000}
                          value={reply}
                          disabled={sending}
                          onChange={(event) => setReplies({ ...replies, [id]: event.target.value })}
                        />
                      </label>
                      {error?.id === id && <p role="alert">{error.message}</p>}
                      <div className="tw-between">
                        <button className="account-control" disabled={busy || !reply.trim()}>
                          Send reply
                        </button>
                        <button
                          type="button"
                          className="help-link"
                          disabled={busy || !!reply.trim()}
                          onClick={() => void submit('resolve', id)}
                        >
                          Mark resolved
                        </button>
                      </div>
                    </form>
                  )}
                </>
              )}
            </div>
          );
        })}
        {page.next && (
          <button className="help-link" disabled={busy} onClick={() => refresh(page.next!)}>
            Load older requests
          </button>
        )}
      </SectionCard>
    </>
  );
}
