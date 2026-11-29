'use strict';
const paths = {
  flip: ['Fix & Flip', 'Discuss renovation scope, acquisition costs, completed value and exit plan.'],
  bridge: ['Bridge', 'Review completion status, marketing or leasing plans and repayment strategy.'],
  build: ['Ground-Up Construction', 'Review land, construction budget, development experience and planned exit.'],
  dscr: ['DSCR Rental', 'Review rental income, operating costs, property details and financing needs.'],
  portfolio: ['Rental Portfolio', 'Review leased properties, rental income and portfolio structure.'],
  multi: ['Multifamily Bridge', 'Review apartment location, market eligibility, unit count, sponsor experience, renovation and stabilization plan.']
};
const el = id => document.getElementById(id);
const money = n => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
const amount = id => el(id).value.trim() !== '' && el(id).validity.valid && Number.isFinite(Number(el(id).value)) ? Number(el(id).value) : null;
function review() {
  const selected = paths[el('program').value];
  el('result-title').textContent = selected ? selected[0] : 'Choose a project type';
  el('result-copy').textContent = selected ? selected[1] + ' A professional review is required to confirm availability and eligibility.' : 'Select a project type to explore a potential financing direction.';
  const purchase = amount('purchase'), budget = amount('budget'), loan = amount('loan');
  el('cost').textContent = purchase !== null && budget !== null && Number.isFinite(purchase + budget) ? money(purchase + budget) : '—';
  el('requested').textContent = loan !== null ? money(loan) : '—';
}
document.querySelectorAll('.program-choice').forEach(button => button.addEventListener('click', () => {
  el('program').value = button.dataset.program;
  review();
  el('strategy').scrollIntoView();
  el('program').focus({preventScroll:true});
}));
el('explore').addEventListener('click', review);
el('reset').addEventListener('click', () => {
  document.querySelectorAll('#strategy input, #strategy select').forEach(input => { input.value = ''; });
  review();
});

const linkedProgram = new URLSearchParams(window.location.search).get('program');
if (Object.prototype.hasOwnProperty.call(paths, linkedProgram)) {
  el('program').value = linkedProgram;
  review();
}
