(() => {
  'use strict';

  // The native host only exposes this channel in the isolated Android sandbox.
  const bridge = window.ImpulsoVault;
  if (!bridge || typeof bridge.postMessage !== 'function' || window.ImpulsoAndroid?.isSandbox?.() !== true) return;

  const panel = document.getElementById('vault-rehearsal');
  const status = document.getElementById('vault-rehearsal-status');
  const verifyButton = document.getElementById('vault-rehearsal-verify');
  const stageButton = document.getElementById('vault-rehearsal-stage');
  const journal = window.impulsoRestoreJournal;
  let currentRequest;
  let sequence = 0;
  const prefix = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,"0")).join("");
  let busy = false;

  const messages = {
    REVISION_MISMATCH: 'A cópia mudou em outra operação. Confira novamente.',
    TOO_LARGE: 'Os registros excedem o tamanho aceito pelo cofre.',
    KEY_UNAVAILABLE: 'A chave do Android Keystore está indisponível.',
    CORRUPT: 'A cópia protegida não pôde ser autenticada.',
    BUSY: 'Já existe uma operação em andamento. Tente de novo.',
    RATE_LIMITED: 'Muitas operações seguidas. Aguarde um instante e tente novamente.',
    INVALID_STATE: 'Há registros inválidos ou complexos demais. A cópia anterior foi preservada.',
  };

  function capture() {
    if (window.impulsoStorage.hasFault() || journal.isActive() || localStorage.getItem(journal.key) !== null) {
      throw Error('Resolva a falha de armazenamento ou a restauração pendente antes de criar a cópia.');
    }
    const records = {};
    for (const key of journal.keys) {
      const raw = window.impulsoStorage.read(key);
      if (raw !== null) records[key] = raw;
    }
    return JSON.stringify({ version: 1, records });
  }

  function request(op, fields = {}) {
    return new Promise((resolve, reject) => {
      const id = prefix+"-"+String(++sequence);
      const timeout = window.setTimeout(() => {
        currentRequest = null;
        reject(Error('O Android não confirmou a operação. Confira a cópia antes de tentar novamente.'));
      }, 15000);
      currentRequest = { id, timeout, resolve, reject };
      try {
        bridge.postMessage(JSON.stringify({ id, op, ...fields }));
      } catch {
        window.clearTimeout(timeout);
        currentRequest = null;
        reject(Error('A comunicação com o cofre está indisponível.'));
      }
    });
  }

  bridge.onmessage = (event) => {
    let reply;
    try { reply = JSON.parse(event.data); } catch { return; }
    const pending = currentRequest;
    if (!pending || reply?.id !== pending.id) return;
    window.clearTimeout(pending.timeout);
    currentRequest = null;
    if (reply.ok === true && typeof reply.revision === 'string' && /^\d{1,19}$/.test(reply.revision)) {
      pending.resolve(reply);
    } else {
      pending.reject(Error(messages[reply.error] || 'O cofre não confirmou a operação. Os registros originais foram preservados.'));
    }
  };

  async function execute(stage) {
    if (busy) return;
    busy = true;
    verifyButton.disabled = true;
    stageButton.disabled = true;
    status.textContent = stage ? 'Gravando a cópia de teste…' : 'Conferindo a cópia de teste…';
    try {
      const snapshot = capture();
      if (stage) {
        const before = await request('status');
        if (capture() !== snapshot) throw Error('Os registros mudaram durante a preparação. Tente novamente.');
        await request('stage', { revision: before.revision, snapshot });
      }
      const result = await request('verify', { snapshot });
      if (capture() !== snapshot) {
        status.textContent = 'Os registros mudaram durante a conferência. Confira a cópia novamente.';
      } else if (result.revision === '0') {
        status.textContent = 'Ainda não existe uma cópia protegida nesta edição.';
      } else if (result.matches === true) {
        status.textContent = 'Cópia autenticada e conferida na revisão ' + result.revision + '.';
      } else {
        status.textContent = 'A cópia da revisão ' + result.revision + ' difere dos registros atuais.';
      }
    } catch (error) {
      status.textContent = error.message;
    } finally {
      busy = false;
      verifyButton.disabled = false;
      stageButton.disabled = false;
    }
  }

  verifyButton.addEventListener('click', () => execute(false));
  stageButton.addEventListener('click', () => execute(true));
  panel.hidden = false;
})();
