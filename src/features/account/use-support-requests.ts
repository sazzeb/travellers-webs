import { useRequestGuard } from './use-request-guard';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type TicketPage,
  supportTopics,
  requestSupport,
  supportErrorMessage,
  type SupportTicket,
} from './support-api';

export type SupportRequestsProps = {
  owner: string;
  draft?: string;
  clearDraft?: () => void;
};

export function useSupportRequests({ owner, draft, clearDraft }: SupportRequestsProps) {
  const [page, setPage] = useState<TicketPage>({ requests: [], next: null });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [topic, setTopic] = useState<keyof typeof supportTopics | ''>('');
  const [subject, setSubject] = useState('');
  const [editedBody, setBody] = useState<string>();
  const body = editedBody ?? draft ?? '';
  const [expanded, setExpanded] = useState('');
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ id: string; message: string }>();
  const [notice, setNotice] = useState('');
  const attempts = useRef(new Map<string, { key: string; id: string }>());
  const { startRequest, invalidateRequests } = useRequestGuard();

  const load = useCallback(
    (before?: string) => {
      const isCurrent = startRequest();
      return requestSupport<TicketPage>(
        owner,
        before ? '?before=' + encodeURIComponent(before) : '',
      )
        .then((result) => {
          if (!isCurrent()) return;
          setPage((prev) =>
            before
              ? { requests: [...prev.requests, ...result.requests], next: result.next }
              : result,
          );
          setLoadError('');
        })
        .catch((error) => {
          if (isCurrent()) setLoadError(supportErrorMessage(error));
        })
        .finally(() => {
          if (isCurrent()) setLoading(false);
        });
    },
    [owner, startRequest],
  );

  useEffect(() => {
    void load();
    return invalidateRequests;
  }, [load, invalidateRequests]);

  const busy = loading || sending;
  function refresh(before?: string) {
    setLoading(true);
    setNotice('');
    void load(before);
  }

  async function submit(action: 'create' | 'reply' | 'resolve', id = '') {
    if (busy) return;
    const message = (id ? (replies[id] ?? '') : body).trim();
    if (action !== 'resolve' && (!message || (!id && (!topic || subject.trim().length < 3))))
      return;
    setError(undefined);
    setNotice('');
    setSending(true);
    try {
      const payload = id ? { request_id: id } : { topic, subject: subject.trim() };
      if (action !== 'resolve') {
        // Reuse the same ID after a timeout, even if the first write reached the server.
        const key = JSON.stringify([payload, message]);
        let attempt = attempts.current.get(id);
        if (attempt?.key !== key) {
          attempt = { key, id: crypto.randomUUID() };
          attempts.current.set(id, attempt);
        }
        Object.assign(payload, { body: message, message_id: attempt.id });
      }
      const updated = await requestSupport<SupportTicket>(
        owner,
        action === 'create' ? '' : '/' + action,
        payload,
      );
      if (!updated?.messages?.length) throw new Error();
      attempts.current.delete(id);
      setPage((prev) => ({
        ...prev,
        requests: id
          ? prev.requests.map((item) => (item.id === id ? updated : item))
          : [updated, ...prev.requests.filter((item) => item.id !== updated.id)],
      }));
      setExpanded(updated.id);
      if (!id) {
        setSubject('');
        setBody('');
        setTopic('');
        if (draft) clearDraft?.();
      } else {
        setReplies((prev) => ({ ...prev, [id]: '' }));
      }
      setNotice(
        action === 'resolve'
          ? 'Request resolved.'
          : id
            ? 'Reply sent.'
            : 'Request sent. Follow the conversation in My requests.',
      );
    } catch (error) {
      setError({ id, message: supportErrorMessage(error) });
    } finally {
      setSending(false);
    }
  }

  return {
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
  };
}
