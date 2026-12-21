let pending = Promise.resolve();

function openDialog(message, options = {}) {
  const task = pending.then(() => new Promise((resolve) => {
    const english = document.documentElement.dataset.lang === 'en';
    const dialog = document.createElement('dialog');
    dialog.className = 'dp-account dp-message-dialog';
    dialog.setAttribute('aria-label', message);
    const text = document.createElement('p');
    text.className = 'dp-message-dialog__text';
    text.textContent = message;
    const form = document.createElement('form');
    form.method = 'dialog';
    form.className = 'dp-account__row';

    if (options.confirm) {
      const cancel = document.createElement('button');
      cancel.className = 'dp-btn dp-btn--sm dp-btn--ghost';
      cancel.value = 'cancel';
      cancel.textContent = english ? 'Cancel' : 'إلغاء';
      cancel.autofocus = true;
      form.appendChild(cancel);
    }

    const accept = document.createElement('button');
    accept.className = 'dp-btn dp-btn--sm dp-btn--primary';
    accept.value = 'accept';
    accept.textContent = options.acceptLabel || (english ? 'OK' : 'حسنًا');
    form.appendChild(accept);
    dialog.append(text, form);
    document.body.appendChild(dialog);
    dialog.addEventListener('close', () => {
      const accepted = dialog.returnValue === 'accept';
      dialog.remove();
      resolve(accepted);
    }, { once: true });
    dialog.showModal();
  }));
  pending = task.catch(() => {});
  return task;
}

export function confirmAction(message, acceptLabel) {
  return openDialog(message, { confirm: true, acceptLabel });
}

export function showMessage(message) {
  return openDialog(message);
}

window.dpDialog = { confirm: confirmAction, alert: showMessage };
