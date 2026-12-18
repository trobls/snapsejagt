// Velkomst med sikkerhedsbesked, der vises, indtil brugeren har trykket "Forstået – skål!".

const NOEGLE = 'snapsejagt.velkommen';

export function harSetVelkomst() {
  try {
    return localStorage.getItem(NOEGLE) === '1';
  } catch {
    return false;
  }
}

export function markerVelkomst() {
  try {
    localStorage.setItem(NOEGLE, '1');
  } catch {
    // Uden localStorage (fx privat browsing) vises velkomsten igen næste gang. Det er i orden.
  }
}

export function renderFirstRun() {
  return `
    <div class="velkomst" role="dialog" aria-modal="true" aria-labelledby="velkomst-titel">
      <div class="velkomst-kort">
        <p class="velkomst-maerke">Snapsejagt</p>
        <h2 id="velkomst-titel" class="velkomst-titel">Før du går på jagt</h2>
        <p class="velkomst-tekst">Pluk kun det, du er 100 % sikker på. Appen er en guide, ikke en garanti.</p>
        <button type="button" class="knap knap--fyldt" data-action="velkomst-ok">Forstået – skål!</button>
      </div>
    </div>`;
}
