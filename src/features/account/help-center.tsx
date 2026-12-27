'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { SectionCard, SectionColumns } from './section-controls';
import { findGuides, topics, type Topic } from './help-guides';
import { SupportRequests } from './support-requests';

import './help-center.scss';

export function HelpCenter({
  owner,
  draft,
  clearDraft,
}: {
  owner?: string;
  draft?: string;
  clearDraft?: () => void;
}) {
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState<Topic | 'all'>('all');
  const [showAll, setShowAll] = useState(false);
  const results = findGuides(query, topic);
  const browsing = topic === 'all' && !query.trim();
  const popular = browsing && !showAll;
  const visible = popular ? results.slice(0, 6) : results;

  const library = (
    <>
      <SectionCard
        title="How can we help?"
        action={
          owner && (
            <a className="help-link" href="#contact-support">
              Contact support
            </a>
          )
        }
      >
        <div className="help-search">
          <Icon name="search" />
          <input
            aria-label="Search help"
            placeholder="Search trips, payments, eSIM…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && (
            <button aria-label="Clear search" onClick={() => setQuery('')}>
              <Icon name="close" />
            </button>
          )}
        </div>
        <div className="help-topics" role="group" aria-label="Filter by topic">
          {(['all', ...Object.keys(topics)] as const).map((key) => (
            <button
              className="account-control"
              key={key}
              aria-pressed={topic === key}
              onClick={() => {
                setTopic(key as Topic | 'all');
                setShowAll(false);
              }}
            >
              {key === 'all' ? 'All topics' : topics[key as Topic]}
            </button>
          ))}
        </div>
      </SectionCard>
      <SectionCard
        title={popular ? 'Popular questions' : browsing ? 'All guides' : 'Search results'}
        action={
          <small role="status">
            {visible.length} {visible.length === 1 ? 'guide' : 'guides'}
          </small>
        }
      >
        {visible.map(({ question, answer, link }) => (
          <details key={question} className="help-guide">
            <summary>
              {question}
              <Icon name="chevron" />
            </summary>
            <p>{answer}</p>
            <Link className="help-link" href={owner ? link[1] : '/auth'}>
              {owner ? link[0] : 'Sign in for account help'} <Icon name="arrow" />
            </Link>
          </details>
        ))}
        {!visible.length && (
          <>
            <p>No matching guides. Try a shorter search or choose another topic.</p>
            <button
              className="help-link"
              onClick={() => {
                setTopic('all');
                setQuery('');
              }}
            >
              Clear filters
            </button>
          </>
        )}
        {browsing && (
          <button className="help-link" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Show popular questions' : 'Show all ' + results.length + ' guides'}
          </button>
        )}
      </SectionCard>
    </>
  );

  return (
    <div className="help-center">
      <SectionColumns
        left={library}
        right={
          <>
            {owner ? (
              <SupportRequests key={owner} owner={owner} draft={draft} clearDraft={clearDraft} />
            ) : (
              <SectionCard title="Need more help?">
                <p>
                  Sign in to send a private request, check its status and read replies from support.
                </p>
                <Link className="help-primary" href="/auth">
                  Sign in to contact support <Icon name="arrow" />
                </Link>
              </SectionCard>
            )}
            <SectionCard title="Need urgent help?">
              <p>
                For a same-day booking issue, contact the provider using your confirmation details.
              </p>
              <p>
                If you’re in immediate danger, call local emergency services. Support requests are
                not monitored for emergencies.
              </p>
            </SectionCard>
          </>
        }
      />
    </div>
  );
}
