/**
 * Launching a patrol requires an explicit order from the briefing.
 * @param {HTMLDialogElement} dialog
 * @param {() => void} beginPatrol
 * @param {() => void} afterDismiss
 */
export function bindBriefingNavigation(dialog,beginPatrol,afterDismiss) {
  const button=id=>dialog.querySelector('#'+id);

  function dismiss() {
    dialog.close();
    afterDismiss();
  }

  button('start').addEventListener('click',beginPatrol);
  button('close-briefing').addEventListener('click',dismiss);
  dialog.addEventListener('cancel',event=>{
    event.preventDefault();
    dismiss();
  });
}
