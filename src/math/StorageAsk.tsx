import { useEffect, useState } from 'react';

/** Asks the browser to keep this app's notes, and says plainly when it cannot promise that. */
type Step = 'checking' | 'ask' | 'kept' | 'warn' | 'hidden';

export default function StorageAsk() {
  const [step, setStep] = useState<Step>('checking');
  useEffect(() => {
    const store = typeof navigator !== 'undefined' ? navigator.storage : undefined;
    if (!store?.persisted || !store.persist) { setStep('warn'); return; }
    store.persisted().then(ok => setStep(ok ? 'kept' : 'ask'), () => setStep('warn'));
  }, []);
  const allow = async () => {
    // The browser decides. Some browsers say yes right away, others never show a prompt.
    const ok = await navigator.storage.persist().catch(() => false);
    setStep(ok ? 'kept' : 'warn');
  };
  if (step === 'checking' || step === 'kept' || step === 'hidden') return null;
  return (
    <section className="mw-storage" role="dialog" aria-modal="false" aria-labelledby="mw-storage-title">
      {step === 'ask' ? <>
        <b id="mw-storage-title">Keep your notes on this phone</b>
        <p>Your notes live only in this browser. Allow storage so the browser does not clear them when space runs low.</p>
        <div>
          <button type="button" className="main" onClick={allow}>Allow storage</button>
          <button type="button" onClick={() => setStep('warn')}>Not now</button>
        </div>
      </> : <>
        <b id="mw-storage-title">Storage is not guaranteed</b>
        <p>The browser may clear these notes when space runs low. Save a backup (.juantools) from the Files panel from time to time.</p>
        <div><button type="button" onClick={() => setStep('hidden')}>OK</button></div>
      </>}
    </section>
  );
}
