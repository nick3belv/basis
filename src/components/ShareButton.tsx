import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

export function ShareButton({ getLink }: { getLink: () => string }) {
  const [message, setMessage] = useState('');
  const [manual, setManual] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const timer = useRef<number>(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  function notify(text: string) {
    window.clearTimeout(timer.current);
    setMessage(text);
    timer.current = window.setTimeout(() => setMessage(''), 3000);
  }
  async function copy() {
    let url: string;
    try {
      url = getLink();
    } catch {
      notify('Check your inputs before sharing.');
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      notify('Link copied');
    } catch {
      setManual(url);
      dialog.current?.showModal();
    }
  }
  return (
    <div className="share">
      <button
        type="button"
        className="guide-button"
        aria-label="Share"
        title="Copy workspace link"
        onClick={copy}
      >
        <Icon name="share" size={17} />
        <span>Share</span>
      </button>
      <div role="status" className="share-feedback">
        {message}
      </div>
      <dialog ref={dialog} aria-label="Share workspace">
        <div className="section-title">
          <h2>Copy workspace link</h2>
          <button aria-label="Close share dialog" onClick={() => dialog.current?.close()}>
            <Icon name="close" />
          </button>
        </div>
        <input
          aria-label="Workspace link"
          readOnly
          value={manual}
          onFocus={(e) => e.target.select()}
          onClick={(e) => e.currentTarget.select()}
        />
      </dialog>
    </div>
  );
}
