// preview.js — wires the wheel + name-and-save flow for the static
// preview. Each .style-block[data-palette] gets its own independent
// palette state. In the live extension, the saved colors will persist
// to chrome.storage.local; here they live only in the page.

(function () {
  document.querySelectorAll('.style-block[data-palette]').forEach(setupPalette);

  function setupPalette(block) {
    const wheelInput = block.querySelector('.wheel input[type="color"]');
    const naming = block.querySelector('.naming');
    const namingSwatch = naming.querySelector('.naming-swatch');
    const namingInput = naming.querySelector('.naming-input');
    const namingSave = naming.querySelector('.naming-save');
    const namingCancel = naming.querySelector('.naming-cancel');
    const savedList = block.querySelector('.saved-colors');

    let pendingHex = null;

    // Wire existing saved colors so clicking selects them.
    savedList.querySelectorAll('.saved').forEach(wireSavedColor);

    // When the user picks a color from the native picker, surface the
    // naming input prefilled with nothing.
    wheelInput.addEventListener('change', (e) => {
      pendingHex = e.target.value;
      namingSwatch.style.background = pendingHex;
      namingInput.value = '';
      naming.hidden = false;
      // Wait a tick so the field is visible before focusing.
      setTimeout(() => namingInput.focus(), 0);
    });

    function commit() {
      if (!pendingHex) return cancel();
      const name = namingInput.value.trim() || 'unnamed';
      addSavedColor(pendingHex, name, /* selected */ true);
      cancel();
    }

    function cancel() {
      naming.hidden = true;
      pendingHex = null;
      namingInput.value = '';
    }

    namingInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); commit(); }
      else if (e.key === 'Escape') { cancel(); }
    });
    namingSave.addEventListener('click', commit);
    namingCancel.addEventListener('click', cancel);

    function addSavedColor(hex, name, selectIt) {
      const li = document.createElement('li');
      li.className = 'saved';
      li.style.setProperty('--c', hex);

      const swatch = document.createElement('span');
      swatch.className = 'saved-swatch';

      const label = document.createElement('span');
      label.className = 'saved-name';
      label.textContent = name;

      li.appendChild(swatch);
      li.appendChild(label);
      wireSavedColor(li);
      savedList.appendChild(li);

      if (selectIt) selectSavedColor(li);
    }

    // Attaches click + remove behavior to any saved color, whether it
    // came from static HTML or was just created by addSavedColor.
    function wireSavedColor(li) {
      if (!li.querySelector('.saved-remove')) {
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'saved-remove';
        remove.setAttribute('aria-label', 'remove');
        remove.textContent = '×';
        remove.addEventListener('click', (e) => {
          e.stopPropagation();
          const wasSelected = li.classList.contains('is-selected');
          li.remove();
          if (wasSelected) {
            const first = savedList.querySelector('.saved');
            if (first) first.classList.add('is-selected');
          }
        });
        li.appendChild(remove);
      }
      li.addEventListener('click', () => selectSavedColor(li));
    }

    function selectSavedColor(li) {
      savedList.querySelectorAll('.saved.is-selected').forEach((el) => el.classList.remove('is-selected'));
      li.classList.add('is-selected');
    }
  }
})();
