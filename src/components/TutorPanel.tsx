import { type Dispatch, type FormEvent, useEffect, useRef, useState } from 'react';
import type { HelpLevel } from '../engine/bkt';
import { MAX_HELP_REQUESTS } from '../engine/config';
import { OFFER } from '../labels';
import type { Action, ChatMsg } from '../state/session';

interface Props {
  help: HelpLevel;
  chat: ChatMsg[];
  typing: boolean;
  solved: boolean;
  outOfTries: boolean;
  requests: number;
  dispatch: Dispatch<Action>;
}

/**
 * The AI tutor. It looks the same in all three groups; only what it says changes.
 * Replies are scripted in the prototype and come from an LLM in the real app.
 */
export function TutorPanel({ help, chat, typing, solved, outOfTries, requests, dispatch }: Props) {
  const [text, setText] = useState('');
  const log = useRef<HTMLDivElement>(null);
  const off = help === 'none';
  const finished = solved || outOfTries;
  const usedUp = requests >= MAX_HELP_REQUESTS;
  // Students can still ask after answering (to check the method) and at "no help", where
  // the tutor replies that it is off. Every request is logged; two per problem at most.
  const canAsk = !typing && !usedUp;
  const placeholder = usedUp
    ? `You've asked ${MAX_HELP_REQUESTS} times on this problem`
    : finished
      ? 'Ask about the method…'
      : 'Ask about this problem…';

  // Scroll the chat box only, never the page: on phones the tutor sits below the problem.
  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat.length, typing]);

  function ask(t: string) {
    if (!canAsk || !t.trim()) return;
    dispatch({ type: 'ask', text: t.trim(), now: Date.now() });
    setText('');
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    ask(text);
  }

  const offer = OFFER[help];
  const hasTalk = chat.some((m) => m.from !== 'notice');

  return (
    <aside className="tutor-panel" aria-label="AI tutor">
      <div className="tutor-head">
        <div className="tutor-name">
          <span className="tutor-mark" aria-hidden="true">
            AI
          </span>
          AI tutor
        </div>
        <span className={`offer ${off ? 'off' : ''}`}>{offer.chip}</span>
      </div>

      <div className="chat" aria-live="polite" ref={log}>
        {chat.map((m, i) =>
          m.from === 'notice' ? (
            <p key={i} className="notice">
              <span>{m.text}</span>
            </p>
          ) : (
            <p key={i} className={`bubble from-${m.from}`}>
              {m.text}
            </p>
          ),
        )}
        {!hasTalk && !typing && !(off && chat.length > 0) && <p className="chat-empty">{offer.empty}</p>}
        {typing && (
          <p className="bubble from-tutor" aria-label="The tutor is typing">
            <span className="dots">
              <i />
              <i />
              <i />
            </span>
          </p>
        )}
      </div>

      <form className="tutor-foot" onSubmit={submit}>
        <div className="ask-row">
          <label htmlFor="ask" className="sr-only">
            Ask the tutor
          </label>
          <input
            id="ask"
            className="input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={placeholder}
            disabled={!canAsk}
            autoComplete="off"
          />
          <button className="btn small" type="submit" disabled={!canAsk || !text.trim()}>
            Send
          </button>
        </div>
        <div className="row">
          <button type="button" className="btn quiet small" disabled={!canAsk} onClick={() => ask("I'm stuck. Can you help?")}>
            I'm stuck
          </button>
        </div>
      </form>
    </aside>
  );
}
