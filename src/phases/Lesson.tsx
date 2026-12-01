import type { Dispatch } from 'react';
import type { Action } from '../state/session';

/** The lesson video, the same for every group. Swap the id to use another YouTube video. */
const VIDEO = {
  id: 'lG4VkPoG3ko',
  title: "The medical test paradox, and redesigning Bayes' rule",
  channel: '3Blue1Brown',
  minutes: 21,
};

/** Daksh slide 8, step 3: the same short recorded video for every group. */
export function Lesson({ dispatch }: { dispatch: Dispatch<Action> }) {
  return (
    <section className="sheet narrow stack">
      <div className="stack-sm">
        <p className="eyebrow">Lesson</p>
        <h1>Reading a test result</h1>
        <p className="lead">Watch the whole video before you continue. Everyone in the study sees the same one.</p>
      </div>

      <div className="video embed">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${VIDEO.id}?rel=0`}
          title={`Lesson video: ${VIDEO.title}`}
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
      <p className="help">
        {VIDEO.title}, by {VIDEO.channel}, {VIDEO.minutes} minutes. If it doesn't play,{' '}
        <a href={`https://www.youtube.com/watch?v=${VIDEO.id}`} target="_blank" rel="noreferrer">
          open it on YouTube
        </a>
        .
      </p>

      <div className="stack-sm">
        <h2 style={{ fontSize: 'var(--t-lg)' }}>In this lesson</h2>
        <ul className="covers">
          <li>Why a test that is 90% accurate can still be wrong most of the time it says yes</li>
          <li>Turning percentages into counts out of 1,000 or 10,000</li>
          <li>Finding what share of all the yes results are real</li>
        </ul>
      </div>

      <div className="row">
        <button className="btn" onClick={() => dispatch({ type: 'lesson_done', now: Date.now() })}>
          I've watched the lesson
        </button>
      </div>
    </section>
  );
}
