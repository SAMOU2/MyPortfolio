import React, { useState } from 'react';
import { OSProvider } from './os/os.jsx';
import registry from './apps/index.jsx';
import Boot from './components/Boot.jsx';
import Login from './components/Login.jsx';
import Desktop from './components/Desktop.jsx';
import Greeting from './components/Greeting.jsx';
import Skeleton from './components/Skeleton.jsx';
import { getUserName } from './os/session.js';
import { OffScreen, SleepScreen } from './components/PowerScreen.jsx';
import { restoreFiles } from './os/files.js';

/* Les fichiers modifiés dans l'éditeur sont restaurés avant le premier rendu. */
restoreFiles();

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const [stage, setStage] = useState(() => (params.get('boot') === '0' ? 'login' : 'boot'));
  const [name, setName] = useState(() => getUserName());
  const [locked, setLocked] = useState(false);
  const [power, setPower] = useState(null);

  const restart = () => {
    try {
      sessionStorage.removeItem('samuel-os:booted');
      sessionStorage.removeItem('samuel-os:welcome');
    } catch {
      /* stockage indisponible */
    }
    window.location.reload();
  };

  return (
    <OSProvider
      registry={registry}
      onLock={() => setLocked(true)}
      onPowerOff={() => setPower('off')}
      onRestart={restart}
      onSleep={() => setPower('sleep')}
    >
      {stage === 'boot' && <Boot onDone={() => setStage('login')} />}
      {stage === 'login' && (
        <Login
          onPowerOff={() => setPower('off')}
          onLogin={(who) => {
            if (who) setName(who);
            setStage(who ? 'greet' : 'desktop');
          }}
        />
      )}
      {stage === 'greet' && <Greeting name={name} onDone={() => setStage('skeleton')} />}
      {/* le squelette du bureau précède l'interface, le temps qu'elle se monte */}
      {stage === 'skeleton' && <Skeleton onDone={() => setStage('desktop')} />}
      {stage === 'desktop' && <Desktop />}

      {locked && stage === 'desktop' && (
        <div className="overlay-layer">
          <Login locked onLogin={() => setLocked(false)} />
        </div>
      )}

      {power === 'off' && (
        <div className="overlay-layer">
          <OffScreen />
        </div>
      )}

      {power === 'sleep' && (
        <div className="overlay-layer">
          <SleepScreen onWake={() => setPower(null)} />
        </div>
      )}
    </OSProvider>
  );
}
