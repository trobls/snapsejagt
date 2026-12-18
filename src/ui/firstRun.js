// Velkomst med sikkerhedsbesked. Den vises ved hver opstart, indtil brugeren sætter flueben i
// "Vis ikke igen" og trykker "Forstået – skål!".

// Fast tekst (ingen data), så den kan sættes direkte ind i HTML.
export const ANSVARSFRASKRIVELSE = 'Snapsejagt er lavet for sjov, til venner, og er ikke en officiel bestemmelsesnøgle. Pluk og spis kun planter, du er 100 % sikker på – flere af de vilde planter har giftige forvekslingsmuligheder. Oplysninger om planter, sæson, voksesteder og fund kan være upræcise eller forældede, og fund fra iNaturalist er andres registreringer uden garanti for, at planten stadig står der. Læs altid »Pas på«, og spørg en læge, hvis du er gravid, ammer eller tager medicin. Respektér naturen og adgangsreglerne, og pluk kun til eget brug. Nyd snapsen med måde, og kør aldrig efter at have drukket. Brug af appen sker på eget ansvar.';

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
        <p class="velkomst-ansvar">${ANSVARSFRASKRIVELSE}</p>
        <label class="velkomst-vis-ikke"><input type="checkbox" id="velkomst-vis-ikke"> Vis ikke igen</label>
        <button type="button" class="knap knap--fyldt" data-action="velkomst-ok">Forstået – skål!</button>
      </div>
    </div>`;
}
